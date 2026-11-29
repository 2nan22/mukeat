-- 보안 · 공개 범위 (98, 전체 QA 97 의 R02 · R03 · R09 · R11 · R13 · R14 · R15)

-- R02 공유 리스트 함수가 공개 범위 · 신고 숨김 · 협찬을 보지 않고 등급을 돌려주던 것
create or replace function public.public_list(p_list_id uuid)
returns table (
  list_name text,
  description text,
  visibility public.list_visibility,
  owner_nickname text,
  place_id uuid,
  name text,
  lat double precision,
  lng double precision,
  address text,
  cuisine text,
  category_name text,
  tier public.tier,
  added_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select l.name, l.description, l.visibility, pr.nickname,
         pl.id, pl.name, pl.lat, pl.lng, pl.address, pl.cuisine, pl.category_name,
         case when up.tier in ('three', 'two', 'one', 'not_recommended') and not up.sponsored and public.can_view_rating(up.user_id, up.place_id) then up.tier end,
         li.added_at
  from public.lists l
  join public.profiles pr on pr.id = l.owner_id
  left join public.list_items li on li.list_id = l.id
  left join public.places pl on pl.id = li.place_id
  left join public.user_places up on up.user_id = l.owner_id and up.place_id = li.place_id
  where l.id = p_list_id and l.visibility in ('link', 'public')
    and not public.is_blocked((select auth.uid()), l.owner_id)
  order by li.added_at desc nulls last
$$;

-- R03 리스트 표는 주인만 직접 읽는다 — 남의 리스트는 칸을 고른 security definer 함수(public_list · profile_lists ·
-- list_meta · popular_public_lists · my_saved_lists)로만. 원본 공유 id(source_list_id)가 새지 않게
drop policy "리스트 읽기" on public.lists;
create policy "리스트 읽기" on public.lists for select using ((select auth.uid()) = owner_id);

-- R09 닉네임 글자 규칙을 DB 에서도 (앱과 같은 규칙) — 예전 줄은 검사하지 않음
alter table public.profiles add constraint profiles_nickname_chars
  check (nickname is null or nickname ~ '^[가-힣a-zA-Z0-9_]+$') not valid;

-- R11 볼 수 있는 평가만 신고 — 계정 몇 개로 나만 보기 평가 · 없는 조합을 숨기지 못하게
drop policy "신고는 내가 함" on public.reports;
create policy "신고는 내가 함" on public.reports for insert to authenticated with check (
  reporter_id = (select auth.uid())
  and (target_place is null or public.is_viewable_rating(target_user, target_place))
);

-- R13 평가 사진 경로는 내 폴더 <나>/<장소>/ 만
drop policy "본인 미디어 추가" on public.rating_media;
create policy "본인 미디어 추가" on public.rating_media for insert to authenticated with check (
  (select auth.uid()) = user_id and path like user_id::text || '/' || place_id::text || '/%'
);

-- R14 근처 추천 반경 상한 10km — 비로그인도 부르는 함수라 전국을 훑지 못하게
create or replace function public.eat_candidates(p_lat double precision, p_lng double precision, p_radius_m double precision default 1000)
returns table (
  place_id uuid, name text, lat double precision, lng double precision, address text, cuisine text, category_name text,
  my_tier public.tier, raters jsonb
)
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
  sims as (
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

-- R15 약속 초대 토큰은 만든 사람만(meetup_status) — 표를 직접 읽을 때는 토큰 칸 빼고
revoke select on public.meetups from anon, authenticated;
grant select (id, host_id, purpose, status, created_at, expires_at, starts_at, ends_at, max_members, meet_label, meet_lat, meet_lng, meet_area, title)
  on public.meetups to authenticated;
