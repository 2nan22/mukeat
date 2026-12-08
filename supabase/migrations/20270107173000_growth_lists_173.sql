-- 성장 점수 리스트 쪽으로 (173, 정체성 기획안 결정 9 '지금 레벨을 바닥으로') — 점수 식은 domain/growth.ts 한 곳, 여기는 개수만
-- 1) 바뀌기 전 점수를 사람마다 한 번 적어 둠(growth_floor) — 새 식이 더 낮아도 레벨 · 점수가 내려가지 않게
-- 2) growth_of 에 리스트 항: 직접 만든 리스트(3곳 이상 담은 것) · 가져온 리스트 수 · 바닥 점수

-- 바닥 점수 — 서버(security definer 함수)만 읽고, 사용자는 읽기 · 쓰기 모두 없음
create table public.growth_floor (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  points int not null check (points >= 0),
  created_at timestamptz not null default now()
);
alter table public.growth_floor enable row level security;
revoke all on public.growth_floor from anon, authenticated;

-- 바뀌기 전 식(63 ~ 172) 그대로 한 번만 계산 — 평가 50곳까지 10점 · 그 뒤 3점, 한 줄 평가 · 사진 5, 동네 20, 업종 15, 순위 10,
-- 받은 좋아요, 리스트 저장됨 10, 함께 간 기록 10, 첫 가져오기 30
insert into public.growth_floor (user_id, points)
select p.id,
       least(g.ratings, 50) * 10 + greatest(g.ratings - 50, 0) * 3
       + g.reviews * 5 + g.media * 5 + g.areas * 20 + g.kinds * 15 + g.ranked * 10
       + g.likes_points + g.list_saves * 10 + g.visits * 10 + case when g.imported then 30 else 0 end
from public.profiles p
cross join lateral public.growth_of(p.id) g
where g.ratings > 0 or g.likes_points > 0 or g.list_saves > 0 or g.visits > 0 or g.imported;

-- 돌려주는 칸이 늘어 다시 만든다 (my_growth 가 growth_of 를 부름)
drop function public.my_growth();
drop function public.growth_of(uuid);

create function public.growth_of(p_user uuid)
returns table(
  ratings int, reviews int, media int, areas int, kinds int, ranked int,
  likes_points int, list_saves int, visits int, imported boolean, top_kind text, growth_character text,
  lists int, imported_lists int, floor_points int
)
language sql stable security definer set search_path = '' as $$
  with me as (select p_user as id),
  rated as (
    select up.place_id, up.review, up.tier, up.tier_rank, p.food_kind,
           nullif(trim(split_part(p.address, ' ', 1) || ' ' || split_part(p.address, ' ', 2)), '') as area
    from public.user_places up
    join public.places p on p.id = up.place_id
    where up.user_id = (select id from me)
      and up.tier in ('three', 'two', 'one', 'not_recommended')
      and not up.sponsored
      and not public.is_rating_hidden(up.user_id, up.place_id)
  ),
  liked as (
    -- 평가마다 받은 좋아요 점수(2점씩, 평가당 20점까지) — 사람 · 평가마다 한 번은 기본키가 보장
    select least(count(*) * 2, 20)::int as pts
    from public.rating_likes l
    join rated r on r.place_id = l.place_id
    where l.owner_id = (select id from me)
    group by l.place_id
  )
  select
    (select count(*)::int from rated),
    (select count(*)::int from rated where char_length(trim(review)) >= 10),
    (select count(distinct m.place_id)::int from public.rating_media m join rated r on r.place_id = m.place_id where m.user_id = (select id from me)),
    (select count(distinct area)::int from rated where area is not null),
    (select count(distinct food_kind)::int from rated where food_kind is not null),
    (select least(count(*), 10)::int from rated where tier = 'three' and tier_rank is not null),
    (select coalesce(sum(pts), 0)::int from liked),
    (select count(*)::int from public.saved_lists s join public.lists l on l.id = s.list_id
       where l.owner_id = (select id from me) and l.visibility in ('link', 'public') and s.user_id <> (select id from me)),
    (select count(distinct v.id)::int from public.visits v join public.visit_members vm on vm.visit_id = v.id
       where v.created_by = (select id from me) and vm.user_id is not null and vm.user_id <> (select id from me) and vm.status = 'accepted'),
    exists (select 1 from public.imported_items i where i.user_id = (select id from me)),
    (select food_kind from rated where food_kind is not null group by food_kind order by count(*) desc, food_kind limit 1),
    (select p.growth_character from public.profiles p where p.id = (select id from me)),
    -- 직접 만든 리스트(가져온 원본 리스트 제외) 중 3곳 이상 담은 것 — 빈 리스트를 찍어 내는 점수 막기 · 3 은 domain/growth LIST_MIN_PLACES
    (select count(*)::int from public.lists l
       where l.owner_id = (select id from me) and l.source is null
         and (select count(*) from public.list_items li where li.list_id = l.id) >= 3),
    (select count(*)::int from (select distinct i.source, i.source_list_id from public.imported_items i where i.user_id = (select id from me)) s),
    (select coalesce((select f.points from public.growth_floor f where f.user_id = (select id from me)), 0))
$$;
revoke all on function public.growth_of(uuid) from public, anon, authenticated;
grant execute on function public.growth_of(uuid) to service_role;

create function public.my_growth()
returns table(
  ratings int, reviews int, media int, areas int, kinds int, ranked int,
  likes_points int, list_saves int, visits int, imported boolean, top_kind text, growth_character text,
  lists int, imported_lists int, floor_points int
)
language sql stable security definer set search_path = '' as $$
  select * from public.growth_of((select auth.uid()))
$$;
revoke all on function public.my_growth() from public, anon;
grant execute on function public.my_growth() to authenticated;
