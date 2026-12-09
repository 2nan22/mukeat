-- 저장 기반 사람 추천 (172) — 평가 0곳도 저장 겹침으로 추천 · 볼 수 없는 저장 · 차단 사이는 안 셈
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values
  ('a172000a-0000-0000-0000-000000000000', 'save172-a@test.local'),  -- 평가 0곳, 저장만
  ('a172000b-0000-0000-0000-000000000000', 'save172-b@test.local'),  -- 전체 공개 저장 겹침
  ('a172000c-0000-0000-0000-000000000000', 'save172-c@test.local'),  -- 나만 저장
  ('a172000d-0000-0000-0000-000000000000', 'save172-d@test.local'),  -- 공개 저장이지만 a 가 차단
  ('a172000e-0000-0000-0000-000000000000', 'save172-e@test.local'),  -- 팔로워 공개, a 는 팔로워 아님
  ('a172000f-0000-0000-0000-000000000000', 'save172-f@test.local'),  -- 평가한 사람(평가 항 비교)
  ('a1720010-0000-0000-0000-000000000000', 'save172-g@test.local');  -- f 와 같은 등급
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine) values
  ('b1720000-0000-0000-0000-000000000001', 'naver', 'save172-p1', '가', 37.5, 127.0, 'korean'),
  ('b1720000-0000-0000-0000-000000000002', 'naver', 'save172-p2', '나', 37.5, 127.0, 'korean'),
  ('b1720000-0000-0000-0000-000000000003', 'naver', 'save172-p3', '다', 37.5, 127.0, 'korean');
insert into public.user_places (user_id, place_id, tier, visibility) values
  ('a172000a-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000001', 'unrated', 'private'),
  ('a172000a-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000002', 'want_to_go', 'private'),
  ('a172000a-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000003', 'unrated', 'private'),
  ('a172000b-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000001', 'want_to_go', 'public'),
  ('a172000b-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000002', 'unrated', 'public'),
  ('a172000b-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000003', 'two', 'public'),
  ('a172000c-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000001', 'want_to_go', 'private'),
  ('a172000c-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000002', 'want_to_go', 'private'),
  ('a172000d-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000001', 'want_to_go', 'public'),
  ('a172000d-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000002', 'want_to_go', 'public'),
  ('a172000e-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000001', 'want_to_go', 'followers'),
  ('a172000e-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000002', 'want_to_go', 'followers'),
  ('a172000f-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000001', 'three', 'private'),
  ('a172000f-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000002', 'two', 'private'),
  ('a1720010-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000001', 'three', 'public'),
  ('a1720010-0000-0000-0000-000000000000', 'b1720000-0000-0000-0000-000000000002', 'two', 'public');
insert into public.blocks (blocker_id, blocked_id) values
  ('a172000a-0000-0000-0000-000000000000', 'a172000d-0000-0000-0000-000000000000');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a172000a-0000-0000-0000-000000000000","role":"authenticated"}', true);

select results_eq(
  $$select overlap, save_overlap, similarity, liked_lists, list_saved, reason from public.taste_matches() where user_id = 'a172000b-0000-0000-0000-000000000000'$$,
  $$values (0, 3, 0::numeric, 0, 0, 'saved')$$, '평가 0곳도 같은 곳 저장으로 추천 — 등급 상관없이 3곳, 이유는 저장');
select ok(not exists (select 1 from public.taste_matches() where user_id = 'a172000c-0000-0000-0000-000000000000'), '나만 보는 저장은 겹침에 안 셈');
select ok(not exists (select 1 from public.taste_matches() where user_id = 'a172000e-0000-0000-0000-000000000000'), '팔로워 공개 저장은 팔로워가 아니면 안 셈');
select ok(not exists (select 1 from public.taste_matches() where user_id = 'a172000d-0000-0000-0000-000000000000'), '내가 차단한 사람은 빠짐');
select is((select save_overlap from public.taste_with_many(array['a172000b-0000-0000-0000-000000000000', 'a172000c-0000-0000-0000-000000000000', 'a172000d-0000-0000-0000-000000000000']::uuid[])
           where user_id = 'a172000b-0000-0000-0000-000000000000'), 3, '여러 사람 계산도 저장 겹침을 셈');
select is((select count(*)::int from public.taste_with_many(array['a172000c-0000-0000-0000-000000000000', 'a172000d-0000-0000-0000-000000000000']::uuid[])), 0,
  '여러 사람 계산도 나만 저장 · 차단 사이는 줄 없음');

-- 평가가 겹치면 평가 항이 더 크다 — 같은 두 곳이면 1.0 × 1 × ln3 > 0.6 × ln3
select set_config('request.jwt.claims', '{"sub":"a172000f-0000-0000-0000-000000000000","role":"authenticated"}', true);
select results_eq(
  $$select overlap, save_overlap, reason from public.taste_matches() where user_id = 'a1720010-0000-0000-0000-000000000000'$$,
  $$values (2, 2, 'rating')$$, '평가가 겹치면 이유는 평가');
select is((select array_agg(user_id order by user_id) from public.taste_matches() where user_id::text like 'a172%'),
  array['a172000b-0000-0000-0000-000000000000', 'a172000d-0000-0000-0000-000000000000', 'a1720010-0000-0000-0000-000000000000']::uuid[],
  '평가한 사람도 저장 겹침 사람을 함께 추천받음 (b · d 는 평가 겹침 0, d 는 차단 사이가 아님)');

select * from finish();
rollback;
