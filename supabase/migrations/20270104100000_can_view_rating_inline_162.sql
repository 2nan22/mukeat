-- 평가 많을 때 속도 (162, 97 QA R31) — can_view_rating 이 줄마다 private.is_blocked · public.is_rating_hidden 을
-- 불러 느렸다. PG17 의 SQL 함수는 부를 때마다 안쪽 실행을 새로 시작해, 안에서 부른 SQL 함수의 몸을 줄마다 다시 준비한다
-- (평가 5.9만 줄: 줄당 약 75µs, 두 함수 따로는 2.5 · 5µs). 두 함수의 조건을 그대로 옮겨 적어 한 쿼리로 — 규칙은 같다
--   · 차단: 보는 사람(auth.uid())과 주인 사이 blocks 한 줄이라도 — auth.uid() 가 없으면(비회원 · 서비스 키) 차단 아님, is_blocked 와 같음
--   · 신고 숨김: 서로 다른 3명이 평가(댓글 아님)를 신고 — is_rating_hidden 과 같음 (그 함수도 그대로 둔다, 바꿀 때 둘 다)
create or replace function public.can_view_rating(p_owner uuid, p_place uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_places up
    where up.user_id = p_owner and up.place_id = p_place
      and (
        up.user_id = (select auth.uid())
        or (
          not exists (
            select 1 from public.blocks b
            where (b.blocker_id = (select auth.uid()) and b.blocked_id = p_owner)
               or (b.blocker_id = p_owner and b.blocked_id = (select auth.uid())))
          and (select count(distinct r.reporter_id) from public.reports r
               where r.target_user = p_owner and r.target_place = p_place and r.target_comment is null) < 3
          and (
            up.visibility = 'public'
            or (up.visibility = 'followers' and exists (
              select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followee_id = p_owner))
          )
        )
      )
  )
$$;

-- 여기서 뭐 먹지 (162) — sims 를 한 번만 계산. 한 번만 쓰이는 CTE 라 Postgres 가 가게마다 도는 raters 하위 쿼리 안으로
-- 접어 넣어, 내 평가 × 남의 평가 비교를 결과 줄마다 다시 했다 (내 평가 500곳 · 반경 1km 16곳 0.5초, 3km 2분 넘음)
create or replace function public.eat_candidates(p_lat double precision, p_lng double precision, p_radius_m double precision default 1000)
returns table(place_id uuid, name text, lat double precision, lng double precision, address text, cuisine text, category_name text, my_tier public.tier, raters jsonb)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id),
  near as (
    select pl.* from public.places pl
    where pl.available
      and pl.lat between p_lat - least(p_radius_m, 10000) / 111000 and p_lat + least(p_radius_m, 10000) / 111000
      and pl.lng between p_lng - least(p_radius_m, 10000) / 88000 and p_lng + least(p_radius_m, 10000) / 88000
  ),
  others as (
    select up.place_id, up.user_id, up.tier
    from public.user_places up join near on near.id = up.place_id
    where up.user_id <> (select id from me)
      and up.tier in ('three', 'two') and not up.sponsored
      and public.can_view_rating(up.user_id, up.place_id)
  ),
  sims as materialized (
    select theirs.user_id,
           count(*)::int as overlap,
           avg(1 - abs(public.tier_score(mine.tier) - public.tier_score(theirs.tier)) / 3.0) as similarity
    from public.user_places mine
    join public.user_places theirs on theirs.place_id = mine.place_id
    where mine.user_id = (select id from me)
      and theirs.user_id in (select distinct user_id from others)
      and mine.tier in ('three', 'two', 'one', 'not_recommended') and not mine.sponsored
      and theirs.tier in ('three', 'two', 'one', 'not_recommended') and not theirs.sponsored
      and public.can_view_rating(theirs.user_id, theirs.place_id)
    group by theirs.user_id
  )
  select near.id, near.name, near.lat, near.lng, near.address, near.cuisine, near.category_name,
         mine.tier,
         coalesce((
           select jsonb_agg(jsonb_build_object(
             'userId', o.user_id, 'nickname', pr.nickname, 'tier', o.tier,
             'followed', exists (select 1 from public.follows f where f.follower_id = (select id from me) and f.followee_id = o.user_id),
             'overlap', coalesce(s.overlap, 0), 'similarity', s.similarity))
           from others o join public.profiles pr on pr.id = o.user_id left join sims s on s.user_id = o.user_id
           where o.place_id = near.id
         ), '[]'::jsonb)
  from near
  left join public.user_places mine on mine.place_id = near.id and mine.user_id = (select id from me)
  where (mine.tier is null or mine.tier not in ('not_recommended', 'one'))
    and (mine.tier in ('want_to_go', 'three', 'two') or exists (select 1 from others o where o.place_id = near.id))
  limit 400
$$;

-- 가게 평가 (162) — 평가한 사람의 숫자(profile_stats, 그 사람 평가 전부를 can_view_rating 으로 셈)를 보여 줄 50줄에만.
-- 정렬은 그 숫자와 상관없어 결과는 같다 (평가 2,000명 가게: 줄마다 계산하던 것)
create or replace function public.place_ratings(p_place uuid)
returns table(user_id uuid, nickname text, followed boolean, tier public.tier, review text, visited_on date, sponsored boolean, media jsonb, rated_count integer, three_ratio integer, updated_at timestamp with time zone, companions jsonb, menus text[], note text, note_source text, alias text)
language sql stable security definer set search_path = '' as $$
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
         case when public.can_see_note((t.up).user_id, (t.up).note_visibility) then public.place_alias(t.up) else '' end
  from (
    select up, pr.nickname,
           exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followee_id = up.user_id) as followed
    from public.user_places up
    join public.profiles pr on pr.id = up.user_id
    where up.place_id = p_place
      and up.user_id <> coalesce((select auth.uid()), '00000000-0000-0000-0000-000000000000')
      and up.tier in ('three', 'two', 'one', 'not_recommended')
      and public.can_view_rating(up.user_id, up.place_id)
    order by 3 desc, public.tier_score(up.tier) desc, up.updated_at desc
    limit 50
  ) t
  cross join lateral public.profile_stats((t.up).user_id) s
  order by t.followed desc, public.tier_score((t.up).tier) desc, (t.up).updated_at desc
$$;
