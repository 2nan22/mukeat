-- 성장 점수 상한 (183, 177 결정 Q6 · 183 Q4 A) — 점수 식은 domain/growth.ts 한 곳, 여기는 바닥만
-- 동네 · 메뉴 종류에 10 상한이 생겨 점수가 내려갈 사람은 지금(173 식) 점수를 바닥으로 올려 둔다 — 레벨이 내려가지 않게
-- 코드보다 먼저: 옛 코드도 바닥이 지금 점수 이상이라 화면이 그대로다
with g as (
  select p.id,
         x.*,
         -- 173 식 (지금 운영): 리스트 30 × 10 · 저장 15 × 30 · 가져온 리스트 10 × 5 · 동네 · 메뉴 상한 없음
         least(x.lists, 10) * 30 + least(x.list_saves, 30) * 15 + least(x.imported_lists, 5) * 10
           + case when x.imported then 30 else 0 end
           + least(x.ratings, 30) * 10 + greatest(x.ratings - 30, 0) * 2
           + least(x.reviews, 30) * 5 + least(x.media, 30) * 5
           + x.areas * 20 + x.kinds * 15 + x.ranked * 10 + x.likes_points + x.visits * 10 as p173,
         -- 183 식: 리스트 30 × 20 · 저장 15 × 60 · 가져온 리스트 10 × 10 · 동네 10곳 · 메뉴 10가지
         least(x.lists, 20) * 30 + least(x.list_saves, 60) * 15 + least(x.imported_lists, 10) * 10
           + case when x.imported then 30 else 0 end
           + least(x.ratings, 30) * 10 + greatest(x.ratings - 30, 0) * 2
           + least(x.reviews, 30) * 5 + least(x.media, 30) * 5
           + least(x.areas, 10) * 20 + least(x.kinds, 10) * 15 + x.ranked * 10 + x.likes_points + x.visits * 10 as p183
  from public.profiles p
  cross join lateral public.growth_of(p.id) x
)
insert into public.growth_floor (user_id, points)
select g.id, g.p173 from g
where g.p183 < g.p173 and g.floor_points < g.p173
on conflict (user_id) do update set points = excluded.points
where public.growth_floor.points < excluded.points;
