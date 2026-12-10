-- 악용 막기 (178) — 전에는 되던 것이 이제 거절
-- S01 리스트 시각 · I10 S02 새 계정 조건(뭐 먹지 · 많이 저장된 리스트) · S03 원본 기록 직접 쓰기 · S04 차단 뒤 리스트 반응 · S05 비회원 직접 읽기 · C05 옛 함수
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

-- O 리스트 주인 · W 보는 사람(오래됨, N2 팔로우) · S 오래된 계정(평가 5곳) · N1 N2 가입 1일(평가 5곳) · F 가입 30일(평가 2곳)
insert into auth.users (id, email) values
  ('17800001-0000-0000-0000-000000000000', 'ag178-o@test.local'),
  ('17800002-0000-0000-0000-000000000000', 'ag178-w@test.local'),
  ('17800003-0000-0000-0000-000000000000', 'ag178-s@test.local'),
  ('17800004-0000-0000-0000-000000000000', 'ag178-n1@test.local'),
  ('17800005-0000-0000-0000-000000000000', 'ag178-n2@test.local'),
  ('17800006-0000-0000-0000-000000000000', 'ag178-f@test.local');
update public.profiles set created_at = now() - interval '30 days' where id::text like '1780000_-%';
update public.profiles set created_at = now() - interval '1 day'
  where id in ('17800004-0000-0000-0000-000000000000', '17800005-0000-0000-0000-000000000000');
insert into public.follows (follower_id, followee_id) values
  ('17800002-0000-0000-0000-000000000000', '17800005-0000-0000-0000-000000000000'),
  ('17800002-0000-0000-0000-000000000000', '17800001-0000-0000-0000-000000000000');

-- 뭐 먹지 가게 P(다른 데이터와 안 겹치는 자리) · 채움 가게 x1 ~ x5
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine) values
  ('17810000-0000-0000-0000-000000000001', 'kakao', 'ag178-p', '악용검사식당', 35.00011, 129.00011, 'korean');
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine)
  select ('17810000-0000-0000-0000-00000000010' || g)::uuid, 'kakao', 'ag178-x' || g, '채움' || g, 33.2, 126.5, 'korean' from generate_series(1, 5) g;
insert into public.user_places (user_id, place_id, tier, visibility)
  select u::uuid, ('17810000-0000-0000-0000-00000000010' || g)::uuid, 'two', 'private'
  from unnest(array['17800003-0000-0000-0000-000000000000', '17800004-0000-0000-0000-000000000000', '17800005-0000-0000-0000-000000000000']) u, generate_series(1, 4) g;
insert into public.user_places (user_id, place_id, tier, visibility) values
  ('17800006-0000-0000-0000-000000000000', '17810000-0000-0000-0000-000000000101', 'two', 'private');
insert into public.user_places (user_id, place_id, tier, visibility)
  select u::uuid, '17810000-0000-0000-0000-000000000001', 'three', 'public'
  from unnest(array['17800003-0000-0000-0000-000000000000', '17800004-0000-0000-0000-000000000000',
                    '17800005-0000-0000-0000-000000000000', '17800006-0000-0000-0000-000000000000']) u;

-- I10 · S02 뭐 먹지 — 팔로우 안 한 새 계정(N1 가입 1일 · F 평가 2곳)은 빠지고, 오래된 S · 팔로우한 N2 는 남음
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"17800002-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is(
  (select array_agg(r->>'userId' order by r->>'userId') from public.eat_candidates(35.00011, 129.00011, 50) c, jsonb_array_elements(c.raters) r
   where c.place_id = '17810000-0000-0000-0000-000000000001'),
  array['17800003-0000-0000-0000-000000000000', '17800005-0000-0000-0000-000000000000'],
  '뭐 먹지 추천 이유에 팔로우 안 한 새 계정 평가는 빠짐');
reset role;

-- I10 많이 저장된 리스트 — 새 계정 둘이 저장한 리스트는 0, 오래된 계정 하나가 저장한 리스트는 1
insert into public.lists (id, owner_id, name, visibility) values
  ('17820000-0000-0000-0000-000000000001', '17800001-0000-0000-0000-000000000000', '새 계정이 저장', 'public'),
  ('17820000-0000-0000-0000-000000000002', '17800001-0000-0000-0000-000000000000', '오래된 계정이 저장', 'public');
insert into public.list_items (list_id, place_id) values
  ('17820000-0000-0000-0000-000000000001', '17810000-0000-0000-0000-000000000001'),
  ('17820000-0000-0000-0000-000000000002', '17810000-0000-0000-0000-000000000001');
insert into public.saved_lists (user_id, list_id) values
  ('17800004-0000-0000-0000-000000000000', '17820000-0000-0000-0000-000000000001'),
  ('17800005-0000-0000-0000-000000000000', '17820000-0000-0000-0000-000000000001'),
  ('17800003-0000-0000-0000-000000000000', '17820000-0000-0000-0000-000000000002');
select is((select saves from public.popular_public_lists(40) where id = '17820000-0000-0000-0000-000000000001'), 0, '새 계정 저장은 저장 수에서 빠짐');
select is((select recent_saves from public.popular_public_lists(40) where id = '17820000-0000-0000-0000-000000000001'), 0, '새 계정 저장은 최근 저장 수에서도 빠짐');
select is((select saves from public.popular_public_lists(40) where id = '17820000-0000-0000-0000-000000000002'), 1, '오래된 계정 저장은 셈');

-- S01 리스트 시각 — 주인이 직접 쓰지 못함
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"17800001-0000-0000-0000-000000000000","role":"authenticated"}', true);
select throws_ok($$insert into public.lists (owner_id, name, visibility, published_at) values ('17800001-0000-0000-0000-000000000000', '고정', 'public', '2030-01-01')$$,
  '42501', null, '만들 때 published_at 을 넣지 못함');
select throws_ok($$update public.lists set published_at = '2030-01-01' where id = '17820000-0000-0000-0000-000000000001'$$, '42501', null, 'published_at 을 고치지 못함');
select throws_ok($$update public.lists set published_at = null where id = '17820000-0000-0000-0000-000000000001'$$, '42501', null, 'published_at 을 지워 다시 내지 못함');
select throws_ok($$update public.lists set created_at = '2030-01-01' where id = '17820000-0000-0000-0000-000000000001'$$, '42501', null, 'created_at 을 고치지 못함');
select lives_ok($$update public.lists set updated_at = '2030-01-01' where id = '17820000-0000-0000-0000-000000000001'$$, '고친 때는 쓸 수 있음');
select ok((select updated_at <= now() from public.lists where id = '17820000-0000-0000-0000-000000000001'), '미래 고친 때는 지금으로');
select lives_ok($$insert into public.lists (owner_id, name, visibility) values ('17800001-0000-0000-0000-000000000000', 'ag178 보통 만들기', 'private')$$, '보통 리스트 만들기는 됨');
select lives_ok($$update public.lists set name = '이름 바꿈', visibility = 'public' where id = (select id from public.lists where name in ('ag178 보통 만들기', '이름 바꿈') and owner_id = '17800001-0000-0000-0000-000000000000')$$, '이름 · 공개 바꾸기는 됨');
select lives_ok($$insert into public.list_items (list_id, place_id, added_at) values
  ((select id from public.lists where name in ('ag178 보통 만들기', '이름 바꿈') and owner_id = '17800001-0000-0000-0000-000000000000'), '17810000-0000-0000-0000-000000000101', '2031-06-01'),
  ((select id from public.lists where name in ('ag178 보통 만들기', '이름 바꿈') and owner_id = '17800001-0000-0000-0000-000000000000'), '17810000-0000-0000-0000-000000000102', '2031-06-01'),
  ((select id from public.lists where name in ('ag178 보통 만들기', '이름 바꿈') and owner_id = '17800001-0000-0000-0000-000000000000'), '17810000-0000-0000-0000-000000000103', '2031-06-01')$$, '미래 담은 때로 넣기');
reset role;
select is((select count(*)::int from public.list_items where list_id = (select id from public.lists where name in ('ag178 보통 만들기', '이름 바꿈') and owner_id = '17800001-0000-0000-0000-000000000000') and added_at > now()), 0, '미래 담은 때는 지금으로');
select ok((select published_at <= now() from public.lists where id = (select id from public.lists where name in ('ag178 보통 만들기', '이름 바꿈') and owner_id = '17800001-0000-0000-0000-000000000000')), '세 번째 곳의 만들었어요 시각은 트리거가 지금으로');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"17800002-0000-0000-0000-000000000000","role":"authenticated"}', true);
select ok((select max(at) <= now() from public.list_news() where owner_id = '17800001-0000-0000-0000-000000000000'), '팔로워 피드에 미래 시각 카드 없음');
reset role;

-- S03 원본 기록 — 사용자 키로 넣거나 고치지 못함(지우기는 됨)
insert into public.imported_items (user_id, source, source_list_id, source_place_id, place_id, list_name, memo, category_name, category_path, raw, imported_at, alias)
values ('17800006-0000-0000-0000-000000000000', 'naver', 'ag178-l', 'ag178-sp', '17810000-0000-0000-0000-000000000101', '원본', '', '', '{}', '{}', now(), '');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"17800006-0000-0000-0000-000000000000","role":"authenticated"}', true);
select throws_ok($$insert into public.imported_items (user_id, source, source_list_id, source_place_id, place_id, list_name, memo, category_name, category_path, raw, imported_at, alias)
  values ('17800006-0000-0000-0000-000000000000', 'naver', 'ag178-fake', 'ag178-sp', '17810000-0000-0000-0000-000000000101', '가짜', '', '', '{}', '{}', now(), '')$$,
  '42501', null, '가짜 원본 줄을 넣지 못함');
select throws_ok($$update public.imported_items set source_list_id = 'ag178-fake2' where user_id = '17800006-0000-0000-0000-000000000000'$$, '42501', null, '원본 줄을 고치지 못함');
select is((select imported_lists from public.my_growth()), 1, '성장 점수의 가져온 리스트 수는 그대로');
select lives_ok($$delete from public.imported_items where user_id = '17800006-0000-0000-0000-000000000000'$$, '원본 줄 지우기는 됨');
reset role;

-- S04 차단하면 서로의 리스트에 단 좋아요 · 별로예요 지움
insert into public.lists (id, owner_id, name, visibility) values
  ('17820000-0000-0000-0000-000000000004', '17800003-0000-0000-0000-000000000000', 'S 리스트', 'public');
insert into public.list_reactions (user_id, list_id, kind) values
  ('17800003-0000-0000-0000-000000000000', '17820000-0000-0000-0000-000000000002', 'like'),
  ('17800006-0000-0000-0000-000000000000', '17820000-0000-0000-0000-000000000002', 'like'),
  ('17800001-0000-0000-0000-000000000000', '17820000-0000-0000-0000-000000000004', 'dislike');
insert into public.blocks (blocker_id, blocked_id) values ('17800001-0000-0000-0000-000000000000', '17800003-0000-0000-0000-000000000000');
select is((select count(*)::int from public.list_reactions where user_id = '17800003-0000-0000-0000-000000000000' and list_id = '17820000-0000-0000-0000-000000000002'), 0, '차단당한 사람이 내 리스트에 단 좋아요 지움');
select is((select count(*)::int from public.list_reactions where user_id = '17800001-0000-0000-0000-000000000000' and list_id = '17820000-0000-0000-0000-000000000004'), 0, '내가 차단한 사람 리스트에 단 별로예요 지움');
select is((select count(*)::int from public.list_reactions where list_id = '17820000-0000-0000-0000-000000000002'), 1, '다른 사람 좋아요는 남음');

-- S05 비회원 — 직접 읽기는 거절, 사람 단위 함수로는 됨
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select count(*) from public.profiles$$, '42501', null, '비회원은 회원 목록을 직접 못 읽음');
select throws_ok($$select count(*) from public.follows$$, '42501', null, '비회원은 팔로우 관계를 직접 못 읽음');
select is((select count(*)::int from public.people_public(array['17800001-0000-0000-0000-000000000000'::uuid])), 1, '비회원도 사람 하나는 함수로 읽음');
select is((select followers from public.follow_counts('17800005-0000-0000-0000-000000000000')), 1, '비회원도 팔로워 수는 봄');
select is((select array_agg(id order by id) from public.follow_people('17800002-0000-0000-0000-000000000000', 'following')),
  array['17800001-0000-0000-0000-000000000000', '17800005-0000-0000-0000-000000000000']::uuid[], '비회원도 팔로잉 목록은 봄');
reset role;

-- 로그인은 그대로 · 차단 사이는 함수도 뺌 (S 는 O 에게 차단당함 — O 프로필을 못 보고, W 의 팔로잉에 O 가 있어도 S 에게는 안 보임)
insert into public.follows (follower_id, followee_id) values ('17800003-0000-0000-0000-000000000000', '17800002-0000-0000-0000-000000000000');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"17800003-0000-0000-0000-000000000000","role":"authenticated"}', true);
select isnt((select count(*)::int from public.profiles where id = '17800002-0000-0000-0000-000000000000'), 0, '로그인하면 profiles 직접 읽기는 그대로');
select is((select count(*)::int from public.people_public(array['17800001-0000-0000-0000-000000000000'::uuid])), 0, '나를 차단한 사람은 함수에도 없음');
select is((select array_agg(id) from public.follow_people('17800002-0000-0000-0000-000000000000', 'following')),
  array['17800005-0000-0000-0000-000000000000'::uuid], '나를 차단한 사람과의 팔로우는 함수에도 없음');
select throws_ok($$select * from public.follow_people('17800002-0000-0000-0000-000000000000', 'all')$$, '22023', null, '모르는 종류는 거절');
reset role;

-- C05 옛 함수
select hasnt_function('public', 'recent_public_lists', array['integer'], '부르는 곳 없는 recent_public_lists 없음');

select * from finish();
rollback;
