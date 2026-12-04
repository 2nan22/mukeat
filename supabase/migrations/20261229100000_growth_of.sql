-- 다른 사람 프로필 캐릭터 (136) — 캐릭터를 안 고른 사람 · 134 뒤에 아무것도 안 한 사람은 growth_public 줄이 없어 첫 글자만 보이던 것
-- 아무 사용자의 성장 값을 서버(서비스 키)만 계산할 수 있게 my_growth 의 본문을 growth_of 로 옮기고 my_growth 는 자기 것만 부른다

create function public.growth_of(p_user uuid)
returns table(
  ratings int, reviews int, media int, areas int, kinds int, ranked int,
  likes_points int, list_saves int, visits int, imported boolean, top_kind text, growth_character text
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
    (select p.growth_character from public.profiles p where p.id = (select id from me))
$$;
revoke all on function public.growth_of(uuid) from public, anon, authenticated;
grant execute on function public.growth_of(uuid) to service_role;

create or replace function public.my_growth()
returns table(
  ratings int, reviews int, media int, areas int, kinds int, ranked int,
  likes_points int, list_saves int, visits int, imported boolean, top_kind text, growth_character text
)
language sql stable security definer set search_path = '' as $$
  select * from public.growth_of((select auth.uid()))
$$;
