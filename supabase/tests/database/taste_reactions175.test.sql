-- 취향 일치 새 식 (175) — 리스트 좋아요 · 리스트에서 저장 항 · 별로예요는 누른 쪽만 0 · 차단 0 · 새 계정 좋아요도 셈 · 이유 고르기
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email) values
  ('a1750001-0000-0000-0000-000000000000', 'r175-me@test.local'),     -- 나: 가입 30일 · 저장 있음
  ('a1750002-0000-0000-0000-000000000000', 'r175-like@test.local'),   -- 리스트 2개를 내가 좋아요
  ('a1750003-0000-0000-0000-000000000000', 'r175-list@test.local'),   -- 이 사람 리스트에서 내가 2곳 저장(저장 자체는 나만 공개)
  ('a1750004-0000-0000-0000-000000000000', 'r175-block@test.local'),  -- 리스트를 좋아요했지만 차단 사이
  ('a1750005-0000-0000-0000-000000000000', 'r175-dis@test.local'),    -- 저장 겹침 2곳, 내가 이 사람 리스트에 별로예요
  ('a1750006-0000-0000-0000-000000000000', 'r175-new@test.local'),    -- 가입 직후 계정 — 좋아요도 셈(거르지 않음)
  ('a1750007-0000-0000-0000-000000000000', 'r175-zero@test.local'),   -- 가입 30일 · 저장 0곳 — 좋아요도 셈
  ('a1750008-0000-0000-0000-000000000000', 'r175-one@test.local');    -- 리스트 1개를 내가 좋아요 · 저장 겹침 2곳(이유 비교)
update public.profiles set created_at = now() - interval '30 days'
  where id in ('a1750001-0000-0000-0000-000000000000', 'a1750007-0000-0000-0000-000000000000');

insert into public.places (id, source, source_place_id, name, lat, lng, cuisine) values
  ('b1750000-0000-0000-0000-000000000001', 'naver', 'r175-p1', '가', 37.5, 127.0, 'korean'),
  ('b1750000-0000-0000-0000-000000000002', 'naver', 'r175-p2', '나', 37.5, 127.0, 'korean'),
  ('b1750000-0000-0000-0000-000000000003', 'naver', 'r175-p3', '다', 37.5, 127.0, 'korean'),
  ('b1750000-0000-0000-0000-000000000004', 'naver', 'r175-p4', '라', 37.5, 127.0, 'korean');

-- 나: 1 · 2 는 전체 공개 저장(dis · one 과 겹침), 3 · 4 는 list 의 리스트에 담긴 뒤 저장
insert into public.user_places (user_id, place_id, tier, visibility, saved_at) values
  ('a1750001-0000-0000-0000-000000000000', 'b1750000-0000-0000-0000-000000000001', 'unrated', 'public', now() - interval '20 days'),
  ('a1750001-0000-0000-0000-000000000000', 'b1750000-0000-0000-0000-000000000002', 'unrated', 'public', now() - interval '20 days'),
  ('a1750001-0000-0000-0000-000000000000', 'b1750000-0000-0000-0000-000000000003', 'want_to_go', 'private', now() - interval '1 day'),
  ('a1750001-0000-0000-0000-000000000000', 'b1750000-0000-0000-0000-000000000004', 'want_to_go', 'private', now() - interval '1 day'),
  ('a1750003-0000-0000-0000-000000000000', 'b1750000-0000-0000-0000-000000000003', 'two', 'private', now() - interval '5 days'),
  ('a1750003-0000-0000-0000-000000000000', 'b1750000-0000-0000-0000-000000000004', 'two', 'private', now() - interval '5 days'),
  ('a1750005-0000-0000-0000-000000000000', 'b1750000-0000-0000-0000-000000000001', 'want_to_go', 'public', now()),
  ('a1750005-0000-0000-0000-000000000000', 'b1750000-0000-0000-0000-000000000002', 'want_to_go', 'public', now()),
  ('a1750008-0000-0000-0000-000000000000', 'b1750000-0000-0000-0000-000000000001', 'want_to_go', 'public', now()),
  ('a1750008-0000-0000-0000-000000000000', 'b1750000-0000-0000-0000-000000000002', 'want_to_go', 'public', now()),
  ('a1750006-0000-0000-0000-000000000000', 'b1750000-0000-0000-0000-000000000001', 'want_to_go', 'private', now());

insert into public.lists (id, owner_id, name, visibility) values
  ('c1750000-0000-0000-0000-000000000001', 'a1750002-0000-0000-0000-000000000000', '좋아 하나', 'public'),
  ('c1750000-0000-0000-0000-000000000002', 'a1750002-0000-0000-0000-000000000000', '좋아 둘', 'link'),
  ('c1750000-0000-0000-0000-000000000003', 'a1750003-0000-0000-0000-000000000000', '담긴 곳', 'public'),
  ('c1750000-0000-0000-0000-000000000004', 'a1750004-0000-0000-0000-000000000000', '차단', 'public'),
  ('c1750000-0000-0000-0000-000000000005', 'a1750005-0000-0000-0000-000000000000', '별로', 'public'),
  ('c1750000-0000-0000-0000-000000000006', 'a1750008-0000-0000-0000-000000000000', '하나', 'public');
insert into public.list_items (list_id, place_id, added_at) values
  ('c1750000-0000-0000-0000-000000000003', 'b1750000-0000-0000-0000-000000000003', now() - interval '5 days'),
  ('c1750000-0000-0000-0000-000000000003', 'b1750000-0000-0000-0000-000000000004', now() - interval '5 days');
insert into public.list_reactions (user_id, list_id, kind) values
  ('a1750001-0000-0000-0000-000000000000', 'c1750000-0000-0000-0000-000000000001', 'like'),
  ('a1750001-0000-0000-0000-000000000000', 'c1750000-0000-0000-0000-000000000002', 'like'),
  ('a1750001-0000-0000-0000-000000000000', 'c1750000-0000-0000-0000-000000000004', 'like'),
  ('a1750001-0000-0000-0000-000000000000', 'c1750000-0000-0000-0000-000000000005', 'dislike'),
  ('a1750001-0000-0000-0000-000000000000', 'c1750000-0000-0000-0000-000000000006', 'like'),
  ('a1750006-0000-0000-0000-000000000000', 'c1750000-0000-0000-0000-000000000001', 'like'),
  ('a1750007-0000-0000-0000-000000000000', 'c1750000-0000-0000-0000-000000000001', 'like');
-- 반응을 누른 뒤 차단(차단 때 반응이 지워지는지와 상관없이 계산에서 빠져야 함)
insert into public.blocks (blocker_id, blocked_id) values
  ('a1750004-0000-0000-0000-000000000000', 'a1750001-0000-0000-0000-000000000000');

-- 가중치 — 한 곳에서 (0.8 · 0.4)
select is(round(private.taste_score(0, null, 0, 1, 0), 6), round(0.8 * ln(2::numeric), 6), '좋아요 항 0.8 × ln(1 + 1)');
select is(round(private.taste_score(0, null, 0, 0, 3), 6), round(0.4 * ln(4::numeric), 6), '리스트에서 저장 항 0.4 × ln(1 + 3)');
select is(private.taste_reason(0, null, 2, 2, 0), 'liked', '좋아요 2개(0.88)가 저장 겹침 2곳(0.66)보다 크면 이유는 좋아요');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1750001-0000-0000-0000-000000000000","role":"authenticated"}', true);

select results_eq(
  $$select overlap, save_overlap, liked_lists, list_saved, reason from public.taste_matches() where user_id = 'a1750002-0000-0000-0000-000000000000'$$,
  $$values (0, 0, 2, 0, 'liked')$$, '겹친 곳이 없어도 리스트 2개를 좋아하면 추천 · 이유는 좋아요(링크 리스트 포함)');
select results_eq(
  $$select save_overlap, liked_lists, list_saved, reason from public.taste_matches() where user_id = 'a1750003-0000-0000-0000-000000000000'$$,
  $$values (0, 0, 2, 'list_saved')$$, '그 사람 리스트에 담긴 뒤 내가 저장한 2곳 — 저장이 나만 공개여도 이유는 리스트에서 저장');
select ok(not exists (select 1 from public.taste_matches() where user_id = 'a1750004-0000-0000-0000-000000000000'), '차단 사이는 좋아요해도 빠짐');
select ok(not exists (select 1 from public.taste_matches() where user_id = 'a1750005-0000-0000-0000-000000000000'), '별로예요를 누른 리스트의 주인은 저장 겹침이 있어도 빠짐');
select results_eq(
  $$select save_overlap, liked_lists, reason from public.taste_matches() where user_id = 'a1750008-0000-0000-0000-000000000000'$$,
  $$values (2, 1, 'saved')$$, '저장 겹침 2곳(0.66)과 좋아요 1개(0.55)면 이유는 저장');
select is((select array_agg(user_id order by user_id) from public.taste_matches() where user_id::text like 'a175%'),
  array['a1750002-0000-0000-0000-000000000000', 'a1750003-0000-0000-0000-000000000000', 'a1750008-0000-0000-0000-000000000000']::uuid[],
  '좋아요 1개만으로도 후보 · 저장 겹침 0 · 좋아요 0 인 사람은 없음');
select is((select user_id from public.taste_matches() where user_id::text like 'a175%' limit 1), 'a1750008-0000-0000-0000-000000000000'::uuid,
  '저장 2곳 + 좋아요 1개(1.21)가 좋아요 2개(0.88)보다 앞');

select is((select count(*)::int from public.taste_with_many(array['a1750002-0000-0000-0000-000000000000', 'a1750005-0000-0000-0000-000000000000', 'a1750004-0000-0000-0000-000000000000']::uuid[])),
  1, '여러 사람 계산 — 좋아요만 있는 사람은 줄이 생기고 별로예요 · 차단 사이는 줄 없음');
select is((select reason from public.taste_with_many(array['a1750002-0000-0000-0000-000000000000']::uuid[])), 'liked', '여러 사람 계산도 이유를 같은 식으로');

-- 별로예요는 누른 쪽에서만 — 주인(dis)의 추천에는 나(me)가 그대로 있음
select set_config('request.jwt.claims', '{"sub":"a1750005-0000-0000-0000-000000000000","role":"authenticated"}', true);
select results_eq(
  $$select save_overlap, reason from public.taste_matches() where user_id = 'a1750001-0000-0000-0000-000000000000'$$,
  $$values (2, 'saved')$$, '별로예요를 받은 주인 쪽 추천에는 누른 사람이 그대로');

-- 새 계정 · 저장 0곳 계정의 좋아요도 셈 — 내 추천만 바뀌므로 거르지 않음(사용자 2026-12-09)
select set_config('request.jwt.claims', '{"sub":"a1750006-0000-0000-0000-000000000000","role":"authenticated"}', true);
select ok(exists (select 1 from public.taste_matches() where user_id = 'a1750002-0000-0000-0000-000000000000' and reason = 'liked'), '가입 7일 미만 계정의 좋아요도 셈');
select set_config('request.jwt.claims', '{"sub":"a1750007-0000-0000-0000-000000000000","role":"authenticated"}', true);
select ok(exists (select 1 from public.taste_matches() where user_id = 'a1750002-0000-0000-0000-000000000000' and reason = 'liked'), '저장 0곳 계정의 좋아요도 셈');

select throws_ok($$select private.taste_score(0, null, 0, 1, 0)$$, '42501', null, '가중치 함수는 앱에서 직접 못 부름');

select * from finish();
rollback;
