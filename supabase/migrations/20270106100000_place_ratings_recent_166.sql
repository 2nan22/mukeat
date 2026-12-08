-- 가게 화면 평가 (166) — 최근순 + 거르기 + 새 계정(가입 7일 미만 또는 평가 5곳 미만)은 그 사람 팔로워에게만
-- 새 계정 조건은 place_ratings · place_covers · my_rater_standing 세 곳 같은 글(can_view_rating 은 그대로) — 바꿀 때 셋 다

-- 평가 5곳 세기 — 사람마다 앞 5줄만 읽게(가져온 평가 전 · 가고 싶은 곳이 수천 줄이어도)
create index user_places_user_rated_tier_idx on public.user_places (user_id)
  where tier in ('three', 'two', 'one', 'not_recommended');

-- 나와 여러 사람의 취향 일치 — taste_with 와 같은 계산을 한 번에 (가게 화면 평가자 목록)
create function public.taste_with_many(p_others uuid[])
returns table (user_id uuid, overlap int, both_three int, similarity numeric)
language sql stable security definer set search_path = '' as $$
  select theirs.user_id,
         count(*)::int,
         count(*) filter (where mine.tier = 'three' and theirs.tier = 'three')::int,
         round(avg(1 - abs(public.tier_score(mine.tier) - public.tier_score(theirs.tier)) / 3.0), 3)
  from public.user_places mine
  join public.user_places theirs on theirs.place_id = mine.place_id
  where mine.user_id = (select auth.uid())
    and theirs.user_id = any (p_others)
    and theirs.user_id <> (select auth.uid())
    and mine.tier in ('three', 'two', 'one', 'not_recommended') and not mine.sponsored
    and theirs.tier in ('three', 'two', 'one', 'not_recommended') and not theirs.sponsored
    and public.can_view_rating(theirs.user_id, theirs.place_id)
  group by theirs.user_id
$$;

revoke all on function public.taste_with_many(uuid[]) from public, anon;
grant execute on function public.taste_with_many(uuid[]) to authenticated;

-- p_filter: 조건 묶음(모두 맞아야 함, null · 빈 배열은 전체) — following 팔로잉 · taste 취향 일치(같이 평가한 곳 1곳 이상) · media 사진 · 영상 (170)
-- total 은 거르기 전 볼 수 있는 사람 수(평가 N) — 거른 결과가 없으면 줄이 없어 앱이 거르기 없이 다시 묻는다
-- counts 는 조건 묶음마다 결과 수 — 키는 비트 합(1 팔로잉 · 2 취향 일치 · 4 사진), 필터 시트의 '평가 N개 보기'
drop function public.place_ratings(uuid);
create function public.place_ratings(p_place uuid, p_filter text[] default null)
returns table(user_id uuid, nickname text, followed boolean, tier public.tier, review text, visited_on date, sponsored boolean, media jsonb, rated_count integer, three_ratio integer, updated_at timestamp with time zone, companions jsonb, menus text[], note text, note_source text, alias text, rated_at timestamp with time zone, taste_overlap integer, taste_similarity numeric, total integer, counts jsonb)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if p_filter is not null and not p_filter <@ array['following', 'taste', 'media'] then
    raise exception 'place_ratings: 모르는 거르기 %', p_filter using errcode = '22023';
  end if;
  return query
  with visible as materialized (
    select up, pr.nickname, pr.created_at as joined_at,
           exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followee_id = up.user_id) as followed
    from public.user_places up
    join public.profiles pr on pr.id = up.user_id
    where up.place_id = p_place
      and up.user_id <> coalesce((select auth.uid()), '00000000-0000-0000-0000-000000000000')
      and up.tier in ('three', 'two', 'one', 'not_recommended')
      and public.can_view_rating(up.user_id, up.place_id)
  ),
  -- 새 계정 조건 — 팔로워가 아니면 가입 7일 · 평가 5곳을 넘긴 사람만
  shown as materialized (
    select v.* from visible v
    where v.followed
       or (v.joined_at <= now() - interval '7 days'
           and (select count(*) from (select 1 from public.user_places x
                                      where x.user_id = (v.up).user_id and x.tier in ('three', 'two', 'one', 'not_recommended')
                                      limit 5) k) = 5)
  ),
  taste as materialized (
    select * from public.taste_with_many(array(select (s.up).user_id from shown s))
  ),
  flagged as materialized (
    select s.up, s.nickname, s.followed, t.overlap, t.similarity,
           coalesce(t.overlap, 0) > 0 as tasted,
           exists (select 1 from public.rating_media m where m.user_id = (s.up).user_id and m.place_id = p_place) as has_media
    from shown s
    left join taste t on t.user_id = (s.up).user_id
  ),
  combo as (
    select jsonb_object_agg(c, (select count(*) from flagged f
                                where (c & 1 = 0 or f.followed) and (c & 2 = 0 or f.tasted) and (c & 4 = 0 or f.has_media))) as counts
    from generate_series(0, 7) c
  ),
  picked as (
    select f.up, f.nickname, f.followed, f.overlap, f.similarity
    from flagged f
    where (not 'following' = any(coalesce(p_filter, '{}')) or f.followed)
      and (not 'taste' = any(coalesce(p_filter, '{}')) or f.tasted)
      and (not 'media' = any(coalesce(p_filter, '{}')) or f.has_media)
    order by (f.up).rated_at desc, (f.up).user_id
    limit 50
  )
  select (t.up).user_id, t.nickname, t.followed,
         (t.up).tier, (t.up).review, (t.up).visited_on, (t.up).sponsored,
         coalesce((select jsonb_agg(jsonb_build_object('path', m.path, 'kind', m.kind) order by m.created_at)
                   from public.rating_media m where m.user_id = (t.up).user_id and m.place_id = (t.up).place_id), '[]'::jsonb),
         s.three + s.two + s.one + s.not_recommended + s.sponsored,
         coalesce(round(100.0 * s.three / nullif(s.three + s.two + s.one + s.not_recommended, 0))::int, 0),
         (t.up).updated_at,
         public.visit_companions((t.up).user_id, (t.up).place_id, false),
         (t.up).menus,
         case when public.can_see_note((t.up).user_id, (t.up).note_visibility) then (t.up).note else '' end,
         case when public.can_see_note((t.up).user_id, (t.up).note_visibility) then public.note_source(t.up) end,
         case when public.can_see_note((t.up).user_id, (t.up).note_visibility) then public.place_alias(t.up) else '' end,
         (t.up).rated_at,
         t.overlap,
         t.similarity,
         (select count(*)::int from shown),
         (select counts from combo)
  from picked t
  cross join lateral public.profile_stats((t.up).user_id) s
  order by (t.up).rated_at desc, (t.up).user_id;
end;
$$;

revoke execute on function public.place_ratings(uuid, text[]) from public;
grant execute on function public.place_ratings(uuid, text[]) to anon, authenticated;

-- 대표 사진 — 모르는 사람(rank 2) 사진은 새 계정이 아닐 때만. 나머지는 그대로
create or replace function public.place_covers(p_places uuid[])
returns table (place_id uuid, path text, owner_id uuid, owner_nickname text, mine boolean)
language sql stable security definer set search_path = '' as $$
  with c as (
    select m.place_id, m.path, m.user_id, pr.nickname, m.created_at, pr.created_at as joined_at,
           max(m.created_at) over (partition by m.user_id, m.place_id) as rating_latest,
           case
             when m.user_id = (select auth.uid()) then 0
             when exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followee_id = m.user_id) then 1
             else 2
           end as rank
    from public.rating_media m
    join public.profiles pr on pr.id = m.user_id
    join public.user_places up on up.user_id = m.user_id and up.place_id = m.place_id
    where m.place_id = any (p_places[1:300])
      and m.kind = 'image'
      and (not up.sponsored or m.user_id = (select auth.uid()))
      and public.can_view_rating(m.user_id, m.place_id)
  ),
  -- 새 계정 조건 (place_ratings 와 같은 글) — 사람마다 한 번
  settled as materialized (
    select u.user_id from (select distinct c.user_id, c.joined_at from c where c.rank = 2) u
    where u.joined_at <= now() - interval '7 days'
      and (select count(*) from (select 1 from public.user_places x
                                 where x.user_id = u.user_id and x.tier in ('three', 'two', 'one', 'not_recommended')
                                 limit 5) k) = 5
  )
  select distinct on (c.place_id) c.place_id, c.path, c.user_id, c.nickname, c.rank = 0
  from c
  where c.rank < 2
     or (c.user_id in (select s.user_id from settled s)
         and not exists (select 1 from public.reports r
                         where r.target_user = c.user_id and r.target_place = c.place_id and r.target_comment is null))
  order by c.place_id, c.rank,
           case when c.rank = 2 then (select count(*) from public.rating_likes l where l.owner_id = c.user_id and l.place_id = c.place_id) else 0 end desc,
           c.rating_latest desc, c.created_at asc
$$;

-- 내 평가가 가게 화면에 아직 팔로워에게만 보이는지 (본인 안내) — 조건은 place_ratings 와 같은 글
create function public.my_rater_standing()
returns table (rated int, is_new boolean)
language sql stable security definer set search_path = '' as $$
  select k.n::int, pr.created_at > now() - interval '7 days' or k.n < 5
  from public.profiles pr
  cross join lateral (select count(*) as n from public.user_places x
                      where x.user_id = pr.id and x.tier in ('three', 'two', 'one', 'not_recommended')) k
  where pr.id = (select auth.uid())
$$;

revoke all on function public.my_rater_standing() from public, anon;
grant execute on function public.my_rater_standing() to authenticated;
