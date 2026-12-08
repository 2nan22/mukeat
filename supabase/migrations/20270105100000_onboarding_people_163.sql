-- 가입 직후 볼 사람 (163, D1 B) — 근거는 남의 '전체 공개' 평가만. 이유 하나씩, 위가 먼저: 보낸 사람을 팔로우 › 주 업종 · 동네 › 내 저장 곳
-- 숟가락 겹침은 따로 두지 않는다 — 팔로우 전엔 볼 수 있는 평가가 전체 공개뿐이라 '내 저장 곳'에 늘 먼저 걸림
create function public.onboarding_people(p_ref uuid default null, p_limit int default 5)
returns table (user_id uuid, nickname text, reason text, area text, cuisine text, n int)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id),
  -- 동네는 주소 앞 두 마디(시 · 도 + 시 · 군 · 구) — 저장된 주소가 도로명이라 동 이름이 없다
  mine as (
    select up.place_id, pl.cuisine,
           case when split_part(pl.address, ' ', 2) ~ '[시군구]$' then split_part(pl.address, ' ', 1) || ' ' || split_part(pl.address, ' ', 2) end as area
    from public.user_places up join public.places pl on pl.id = up.place_id
    where up.user_id = (select id from me)
  ),
  top_cuisine as (
    select m.cuisine from mine m where m.cuisine not in ('other', 'nonFood') group by m.cuisine order by count(*) desc, m.cuisine limit 2
  ),
  top_area as (
    select m.area from mine m where m.area is not null group by m.area order by count(*) desc, m.area limit 2
  ),
  area_hits as (
    select up.user_id, a.area, pl.cuisine, count(*)::int as n
    from top_area a
    join public.places pl on split_part(pl.address, ' ', 1) || ' ' || split_part(pl.address, ' ', 2) = a.area
    join top_cuisine c on c.cuisine = pl.cuisine
    join public.user_places up on up.place_id = pl.id
    where up.user_id <> (select id from me)
      and up.visibility = 'public' and not up.sponsored
      and up.tier in ('three', 'two', 'one', 'not_recommended')
      and public.can_view_rating(up.user_id, up.place_id)
    group by up.user_id, a.area, pl.cuisine
    having count(*) >= 2
  ),
  area_best as (
    select distinct on (h.user_id) h.user_id, h.area, h.cuisine, h.n,
           sum(h.n) over (partition by h.user_id)::int as total
    from area_hits h order by h.user_id, h.n desc, h.area, h.cuisine
  ),
  saved_hits as (
    select up.user_id, count(*)::int as n
    from mine m join public.user_places up on up.place_id = m.place_id
    where up.user_id <> (select id from me)
      and up.visibility = 'public' and not up.sponsored
      and up.tier in ('three', 'two', 'one', 'not_recommended')
      and public.can_view_rating(up.user_id, up.place_id)
    group by up.user_id
  ),
  -- 보낸 사람 카드 아래 — 그 사람을 팔로우하는 사람 (나와 보낸 사람이 차단 사이면 없음)
  ref_followers as (
    select f.follower_id as user_id
    from public.follows f
    where p_ref is not null and f.followee_id = p_ref
      and not exists (
        select 1 from public.blocks b
        where (b.blocker_id = (select id from me) and b.blocked_id = p_ref)
           or (b.blocker_id = p_ref and b.blocked_id = (select id from me)))
  ),
  cand as (
    select h.user_id from area_hits h
    union select s.user_id from saved_hits s
    union select r.user_id from ref_followers r
  )
  select c.user_id, pr.nickname,
         case when rf.user_id is not null then 'follows_ref'
              when ab.user_id is not null then 'area'
              else 'saved' end,
         case when rf.user_id is null then ab.area end,
         case when rf.user_id is null then ab.cuisine end,
         case when rf.user_id is not null then null
              when ab.user_id is not null then ab.n
              else sh.n end
  from cand c
  join public.profiles pr on pr.id = c.user_id
  left join ref_followers rf on rf.user_id = c.user_id
  left join area_best ab on ab.user_id = c.user_id
  left join saved_hits sh on sh.user_id = c.user_id
  where (select id from me) is not null
    and c.user_id <> (select id from me)
    and c.user_id is distinct from p_ref
    and not exists (select 1 from public.follows f where f.follower_id = (select id from me) and f.followee_id = c.user_id)
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = (select id from me) and b.blocked_id = c.user_id)
         or (b.blocker_id = c.user_id and b.blocked_id = (select id from me)))
    -- 새 계정 조건(166 과 같은 숫자) — 가입 7일 미만 · 협찬 아닌 평가 5곳 미만은 권하지 않는다
    and pr.created_at <= now() - interval '7 days'
    and (select count(*) from public.user_places x
         where x.user_id = c.user_id and x.tier in ('three', 'two', 'one', 'not_recommended') and not x.sponsored) >= 5
  order by (rf.user_id is not null) desc, coalesce(ab.total, 0) desc, coalesce(sh.n, 0) desc, c.user_id
  limit least(greatest(p_limit, 1), 10)
$$;
revoke all on function public.onboarding_people(uuid, int) from public, anon;
grant execute on function public.onboarding_people(uuid, int) to authenticated;

-- 가져오기 끝 '다녀온 곳이 있나요?' — 이번에 가져온 곳 중 아직 평가 전인 내 장소만, 남이 전체 공개로 평가한 곳 먼저 · 같으면 최근 저장
create function public.onboarding_rate_picks(p_places uuid[], p_limit int default 3)
returns table (place_id uuid, name text, cuisine text, category_name text, address text, food_kind text)
language sql stable security definer set search_path = '' as $$
  select pl.id, pl.name, pl.cuisine, pl.category_name, pl.address, pl.food_kind
  from public.user_places up
  join public.places pl on pl.id = up.place_id
  where up.user_id = (select auth.uid()) and up.tier = 'unrated' and up.place_id = any(p_places)
  order by exists (
             select 1 from public.user_places o
             where o.place_id = up.place_id and o.user_id <> up.user_id
               and o.visibility = 'public' and not o.sponsored
               and o.tier in ('three', 'two', 'one', 'not_recommended')
               and public.can_view_rating(o.user_id, o.place_id)) desc,
           up.saved_at desc, pl.id
  limit least(greatest(p_limit, 1), 10)
$$;
revoke all on function public.onboarding_rate_picks(uuid[], int) from public, anon;
grant execute on function public.onboarding_rate_picks(uuid[], int) to authenticated;
