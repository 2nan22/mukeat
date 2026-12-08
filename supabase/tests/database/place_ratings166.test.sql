-- 가게 화면 평가 (166) — 최근순 · 거르기 · 새 계정 조건(가입 7일 미만 또는 평가 5곳 미만은 팔로워에게만)
-- 새 계정 조건은 가게 화면(place_ratings) · 대표 사진(place_covers)에만, can_view_rating 은 그대로
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

-- O 보는 사람 · S 오래된 계정(평가 6곳) · N 가입 1일(평가 6곳) · F 가입 30일(평가 4곳) · B 오래된 계정인데 O 를 차단
insert into auth.users (id, email) values
  ('1660000a-0000-0000-0000-000000000000', 'pr-o@test.local'),
  ('1660000b-0000-0000-0000-000000000000', 'pr-s@test.local'),
  ('1660000c-0000-0000-0000-000000000000', 'pr-n@test.local'),
  ('1660000d-0000-0000-0000-000000000000', 'pr-f@test.local'),
  ('1660000e-0000-0000-0000-000000000000', 'pr-b@test.local');
update public.profiles set created_at = now() - interval '30 days', nickname = 'pr' || substr(id::text, 8, 1)
  where id::text like '1660000_-%';
update public.profiles set created_at = now() - interval '1 day' where id = '1660000c-0000-0000-0000-000000000000';

-- 가게 P 와 채움 가게 x1 ~ x5
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine) values
  ('16610000-0000-0000-0000-000000000001', 'kakao', 'pr-p', '평가검사식당', 37.5, 127.0, 'korean');
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine)
  select ('16610000-0000-0000-0000-00000000010' || g)::uuid, 'kakao', 'pr-x' || g, '채움' || g, 33.2, 126.5, 'korean' from generate_series(1, 5) g;

-- 채움 평가 — S · N · B 5곳, F 3곳(P 까지 4곳), O 는 x1 에 3숟가락(취향 겹침용)
insert into public.user_places (user_id, place_id, tier, visibility)
  select u::uuid, ('16610000-0000-0000-0000-00000000010' || g)::uuid, 'two', 'private'
  from unnest(array['1660000b-0000-0000-0000-000000000000', '1660000c-0000-0000-0000-000000000000', '1660000e-0000-0000-0000-000000000000']) u, generate_series(1, 5) g;
insert into public.user_places (user_id, place_id, tier, visibility)
  select '1660000d-0000-0000-0000-000000000000', ('16610000-0000-0000-0000-00000000010' || g)::uuid, 'two', 'private' from generate_series(1, 3) g;
update public.user_places set visibility = 'public', tier = 'three' where user_id = '1660000b-0000-0000-0000-000000000000' and place_id = '16610000-0000-0000-0000-000000000101';
insert into public.user_places (user_id, place_id, tier, visibility) values
  ('1660000a-0000-0000-0000-000000000000', '16610000-0000-0000-0000-000000000101', 'three', 'private');

-- 가게 P 평가 — 모두 전체 공개, rated_at(트리거가 updated_at 으로)은 N › F › S › B 순으로 최근
insert into public.user_places (user_id, place_id, tier, visibility, updated_at) values
  ('1660000b-0000-0000-0000-000000000000', '16610000-0000-0000-0000-000000000001', 'one', 'public', now() - interval '3 days'),
  ('1660000c-0000-0000-0000-000000000000', '16610000-0000-0000-0000-000000000001', 'three', 'public', now() - interval '1 day'),
  ('1660000d-0000-0000-0000-000000000000', '16610000-0000-0000-0000-000000000001', 'two', 'public', now() - interval '2 days'),
  ('1660000e-0000-0000-0000-000000000000', '16610000-0000-0000-0000-000000000001', 'three', 'public', now() - interval '4 days');
-- 대표 사진은 최근 것 먼저 — 새 계정 N 의 사진이 더 최근
insert into public.rating_media (user_id, place_id, path, kind, created_at) values
  ('1660000c-0000-0000-0000-000000000000', '16610000-0000-0000-0000-000000000001', '1660000c-0000-0000-0000-000000000000/16610000-0000-0000-0000-000000000001/n.jpg', 'image', now() - interval '1 day'),
  ('1660000b-0000-0000-0000-000000000000', '16610000-0000-0000-0000-000000000001', '1660000b-0000-0000-0000-000000000000/16610000-0000-0000-0000-000000000001/s.jpg', 'image', now() - interval '3 days');
insert into public.blocks (blocker_id, blocked_id) values ('1660000e-0000-0000-0000-000000000000', '1660000a-0000-0000-0000-000000000000');

-- 모르는 사람(O)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"1660000a-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select array_agg(nickname order by rated_at desc) from public.place_ratings('16610000-0000-0000-0000-000000000001')), array['prb'],
  '모르는 사람에게는 오래된 계정(S)만 — 새 계정(N) · 평가 4곳(F) · 나를 차단한 사람(B)은 빠짐');
select is((select total from public.place_ratings('16610000-0000-0000-0000-000000000001') limit 1), 1, 'total 도 빠진 사람을 세지 않음');
select ok(public.can_view_rating('1660000c-0000-0000-0000-000000000000', '16610000-0000-0000-0000-000000000001'), 'can_view_rating 은 그대로 — 새 계정 전체 공개도 프로필 · 피드에서는 보임');
select is((select path from public.place_covers(array['16610000-0000-0000-0000-000000000001'::uuid])),
  '1660000b-0000-0000-0000-000000000000/16610000-0000-0000-0000-000000000001/s.jpg', '대표 사진도 새 계정(N, 더 최근) 것을 건너뜀');
select is((select taste_overlap from public.place_ratings('16610000-0000-0000-0000-000000000001')), 1, '취향 일치 — S 와 x1 을 같이 평가');
select is((select (overlap, both_three, similarity)::text from public.taste_with_many(array['1660000b-0000-0000-0000-000000000000'::uuid])),
  (select (overlap, both_three, similarity)::text from public.taste_with('1660000b-0000-0000-0000-000000000000')), 'taste_with_many 는 taste_with 와 같은 값');
select is((select count(*)::int from public.place_ratings('16610000-0000-0000-0000-000000000001', array['taste'])), 1, '거르기 취향 일치');
select is((select count(*)::int from public.place_ratings('16610000-0000-0000-0000-000000000001', array['following'])), 0, '거르기 팔로잉 — 아무도 안 팔로우');
select is((select count(*)::int from public.place_ratings('16610000-0000-0000-0000-000000000001', array['media'])), 1, '거르기 사진');
select throws_ok($$select * from public.place_ratings('16610000-0000-0000-0000-000000000001', array['tier'])$$, '22023', null, '모르는 거르기는 거절');

-- O 가 N · F 를 팔로우 — 팔로워에게는 새 계정 평가도
reset role;
insert into public.follows (follower_id, followee_id) values
  ('1660000a-0000-0000-0000-000000000000', '1660000c-0000-0000-0000-000000000000'),
  ('1660000a-0000-0000-0000-000000000000', '1660000d-0000-0000-0000-000000000000');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"1660000a-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select array_agg(nickname) from public.place_ratings('16610000-0000-0000-0000-000000000001')), array['prc', 'prd', 'prb'],
  '팔로워에게는 새 계정 평가도 · 최근 평가한 순(N › F › S)');
select is((select array_agg(nickname) from public.place_ratings('16610000-0000-0000-0000-000000000001', array['following'])), array['prc', 'prd'], '거르기 팔로잉');
select is((select total from public.place_ratings('16610000-0000-0000-0000-000000000001', array['following']) limit 1), 3, 'total 은 거르기 전 수');
select is((select array_agg(nickname) from public.place_ratings('16610000-0000-0000-0000-000000000001', array['media'])), array['prc', 'prb'], '거르기 사진 — 최근순');
select is((select array_agg(nickname) from public.place_ratings('16610000-0000-0000-0000-000000000001', array['following', 'media'])), array['prc'], '조건 둘은 모두 맞아야 — 팔로잉이면서 사진');
select is((select counts from public.place_ratings('16610000-0000-0000-0000-000000000001') limit 1),
  '{"0": 3, "1": 2, "2": 1, "3": 0, "4": 2, "5": 1, "6": 1, "7": 0}'::jsonb, '조건 묶음마다 결과 수(1 팔로잉 · 2 취향 · 4 사진)');
select is((select count(*)::int from public.place_ratings('16610000-0000-0000-0000-000000000001', array[]::text[])), 3, '빈 배열은 전체');
select is((select path from public.place_covers(array['16610000-0000-0000-0000-000000000001'::uuid])),
  '1660000c-0000-0000-0000-000000000000/16610000-0000-0000-0000-000000000001/n.jpg', '팔로우하는 새 계정 사진은 대표로');

-- 팔로워 공개 · 비공개는 그대로
reset role;
update public.user_places set visibility = 'followers' where user_id = '1660000b-0000-0000-0000-000000000000' and place_id = '16610000-0000-0000-0000-000000000001';
update public.user_places set visibility = 'private' where user_id = '1660000c-0000-0000-0000-000000000000' and place_id = '16610000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"1660000a-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select array_agg(nickname) from public.place_ratings('16610000-0000-0000-0000-000000000001')), array['prd'], '팔로워 공개(S, 안 팔로우) · 비공개(N)는 빠짐');
reset role;
update public.user_places set visibility = 'public' where place_id = '16610000-0000-0000-0000-000000000001';

-- 평가 5곳 · 가입 7일이 차면 누구나
reset role;
delete from public.follows where follower_id = '1660000a-0000-0000-0000-000000000000';
insert into public.user_places (user_id, place_id, tier, visibility) values
  ('1660000d-0000-0000-0000-000000000000', '16610000-0000-0000-0000-000000000104', 'one', 'private');
update public.profiles set created_at = now() - interval '8 days' where id = '1660000c-0000-0000-0000-000000000000';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"1660000a-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select array_agg(nickname) from public.place_ratings('16610000-0000-0000-0000-000000000001')), array['prc', 'prd', 'prb'], '평가 5곳(F) · 가입 8일(N)이면 모르는 사람에게도');

-- 비회원
reset role;
update public.profiles set created_at = now() - interval '1 day' where id = '1660000c-0000-0000-0000-000000000000';
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select array_agg(nickname) from public.place_ratings('16610000-0000-0000-0000-000000000001')), array['prd', 'prb', 'pre'], '비회원 — 새 계정(N)만 빠짐 · 차단은 보는 사람이 있을 때만');
select is((select count(*)::int from public.place_ratings('16610000-0000-0000-0000-000000000001', array['following'])), 0, '비회원 거르기 팔로잉은 빈 결과');
select is((select path from public.place_covers(array['16610000-0000-0000-0000-000000000001'::uuid])),
  '1660000b-0000-0000-0000-000000000000/16610000-0000-0000-0000-000000000001/s.jpg', '비회원 대표 사진도 새 계정 것 건너뜀');
select throws_ok($$select * from public.my_rater_standing()$$, '42501', null, '비회원은 내 조건 함수를 못 부름');
select throws_ok($$select * from public.taste_with_many(array[]::uuid[])$$, '42501', null, '비회원은 취향 함수를 못 부름');

-- 본인 안내 — 가입 1일 N 은 평가 7곳이어도 새 계정, F 는 평가 5곳 · 30일이면 아님
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"1660000c-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select (rated, is_new)::text from public.my_rater_standing()), '(6,t)', '가입 1일 — 평가 6곳이어도 새 계정');
select is((select count(*)::int from public.place_ratings('16610000-0000-0000-0000-000000000001') where user_id = '1660000c-0000-0000-0000-000000000000'), 0, '내 평가는 가게 목록에 없음(내 평가 칸이 따로)');
select set_config('request.jwt.claims', '{"sub":"1660000d-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select (rated, is_new)::text from public.my_rater_standing()), '(5,f)', '평가 5곳 · 가입 30일 — 새 계정 아님');
reset role;
delete from public.user_places where user_id = '1660000d-0000-0000-0000-000000000000' and place_id = '16610000-0000-0000-0000-000000000104';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"1660000d-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select (rated, is_new)::text from public.my_rater_standing()), '(4,t)', '평가 4곳 — 새 계정');

select * from finish();
rollback;
