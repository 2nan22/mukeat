-- 가입 직후 볼 사람 (163) — 전체 공개 평가만 근거 · 차단 · 이미 팔로우 · 나 · 새 계정 · 협찬 · 신고 숨김이 새지 않음
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

-- 나(M) · 보낸 사람(R) · 권할 만한 A(동네 업종) · B(내 저장 곳) · I(R 을 팔로우)
-- 빠져야 할 C(팔로워 공개만) · D(차단) · E(이미 팔로우) · F(새 계정) · G(평가 4곳) · H(협찬만) · K(신고 3명으로 숨김)
insert into auth.users (id, email) values
  ('c163a000-0000-0000-0000-000000000163', 'op-m@test.local'),
  ('c163b000-0000-0000-0000-000000000163', 'op-r@test.local'),
  ('c163a100-0000-0000-0000-000000000163', 'op-a@test.local'),
  ('c163b100-0000-0000-0000-000000000163', 'op-b@test.local'),
  ('c163c100-0000-0000-0000-000000000163', 'op-c@test.local'),
  ('c163d100-0000-0000-0000-000000000163', 'op-d@test.local'),
  ('c163e100-0000-0000-0000-000000000163', 'op-e@test.local'),
  ('c163f100-0000-0000-0000-000000000163', 'op-f@test.local'),
  ('c1630001-0000-0000-0000-000000000163', 'op-g@test.local'),
  ('c1630002-0000-0000-0000-000000000163', 'op-h@test.local'),
  ('c1630003-0000-0000-0000-000000000163', 'op-i@test.local'),
  ('c1630004-0000-0000-0000-000000000163', 'op-k@test.local'),
  ('c1630005-0000-0000-0000-000000000163', 'op-x1@test.local'),
  ('c1630006-0000-0000-0000-000000000163', 'op-x2@test.local'),
  ('c1630007-0000-0000-0000-000000000163', 'op-x3@test.local');
update public.profiles set created_at = now() - interval '30 days' where id::text like '%-000000000163';
update public.profiles set created_at = now() - interval '2 days' where id = 'c163f100-0000-0000-0000-000000000163';

-- 성동구 한식 4곳(1 ~ 4: 내가 저장, 5 ~ 6: 안 저장) · 마포구 일식 1곳(7: 내가 저장) · 그 밖 채우기 8곳(10 ~ 17)
insert into public.places (id, source, source_place_id, name, lat, lng, address, cuisine)
select ('e1630000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid, 'naver', 'op163-' || i, '가게' || i, 37.5, 127.0,
       case when i <= 6 then '서울 성동구 성수이로 ' || i when i = 7 then '서울 마포구 동교로 7' else '부산 해운대구 해운대로 ' || i end,
       case when i <= 6 then 'korean' when i = 7 then 'japanese' else 'western' end
from generate_series(1, 17) i;

create function pg_temp.p(i int) returns uuid language sql as $$ select ('e1630000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid $$;
-- 한 사람에게 가게 목록 평가 — 공개 범위 · 협찬을 함께
create function pg_temp.rate(u text, ids int[], vis public.rating_visibility, spon boolean default false) returns void language sql as $$
  insert into public.user_places (user_id, place_id, tier, visibility, sponsored)
  select (u || '-0000-0000-0000-000000000163')::uuid, pg_temp.p(i), 'two', vis, spon from unnest(ids) i
$$;

insert into public.user_places (user_id, place_id, tier) select 'c163a000-0000-0000-0000-000000000163', pg_temp.p(i), 'unrated' from unnest(array[1, 2, 3, 4, 7]) i;

select pg_temp.rate('c163a100', array[5, 6], 'public');            -- A: 성동구 한식 2곳(내 저장 아님)
select pg_temp.rate('c163a100', array[10, 11, 12], 'private');
select pg_temp.rate('c163b100', array[7], 'public');               -- B: 내가 저장한 곳 1곳
select pg_temp.rate('c163b100', array[10, 11, 12, 13], 'private');
select pg_temp.rate('c163c100', array[1, 2, 5, 6, 7], 'followers'); -- C: 팔로워 공개만
select pg_temp.rate('c163d100', array[5, 6], 'public');            -- D: 차단
select pg_temp.rate('c163d100', array[10, 11, 12], 'private');
select pg_temp.rate('c163e100', array[5, 6], 'public');            -- E: 이미 팔로우
select pg_temp.rate('c163e100', array[10, 11, 12], 'private');
select pg_temp.rate('c163f100', array[5, 6], 'public');            -- F: 가입 이틀
select pg_temp.rate('c163f100', array[10, 11, 12], 'private');
select pg_temp.rate('c1630001', array[5, 6], 'public');            -- G: 평가 4곳
select pg_temp.rate('c1630001', array[10, 11], 'private');
select pg_temp.rate('c1630002', array[1, 2, 5, 6, 7], 'public', true); -- H: 협찬만
select pg_temp.rate('c1630003', array[10, 11, 12, 13, 14], 'private'); -- I: R 을 팔로우
select pg_temp.rate('c163b000', array[5, 6, 7], 'public');         -- R: 보낸 사람 자신
select pg_temp.rate('c163b000', array[10, 11], 'private');
select pg_temp.rate('c1630004', array[5, 6], 'public');            -- K: 두 평가 모두 신고 3명
select pg_temp.rate('c1630004', array[10, 11, 12], 'private');

insert into public.follows (follower_id, followee_id) values
  ('c163a000-0000-0000-0000-000000000163', 'c163e100-0000-0000-0000-000000000163'),
  ('c1630003-0000-0000-0000-000000000163', 'c163b000-0000-0000-0000-000000000163');
insert into public.blocks (blocker_id, blocked_id) values ('c163a000-0000-0000-0000-000000000163', 'c163d100-0000-0000-0000-000000000163');
insert into public.reports (reporter_id, target_user, target_place, reason)
select ('c163000' || r || '-0000-0000-0000-000000000163')::uuid, 'c1630004-0000-0000-0000-000000000163', pg_temp.p(i), 'fake'
from unnest(array['5', '6', '7']) r, unnest(array[5, 6]) i;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c163a000-0000-0000-0000-000000000163","role":"authenticated"}', true);

create temp view picked as select * from public.onboarding_people(null, 10) where user_id::text like '%-000000000163' and user_id <> 'c163b000-0000-0000-0000-000000000163';
select results_eq($$select user_id::text, reason, area, cuisine, n from picked$$,
  $$values ('c163a100-0000-0000-0000-000000000163', 'area', '서울 성동구', 'korean', 2),
           ('c163b100-0000-0000-0000-000000000163', 'saved', null::text, null::text, 1)$$,
  '동네 업종 겹침이 먼저, 그다음 내가 저장한 곳을 전체 공개로 평가한 사람');
select ok(not exists (select 1 from picked where user_id = 'c163c100-0000-0000-0000-000000000163'), '팔로워 공개 평가만 있는 사람은 근거가 안 됨');
select ok(not exists (select 1 from picked where user_id = 'c163d100-0000-0000-0000-000000000163'), '차단한 사람은 빠짐');
select ok(not exists (select 1 from picked where user_id = 'c163e100-0000-0000-0000-000000000163'), '이미 팔로우한 사람은 빠짐');
select ok(not exists (select 1 from picked where user_id = 'c163f100-0000-0000-0000-000000000163'), '가입 7일 미만은 빠짐');
select ok(not exists (select 1 from picked where user_id = 'c1630001-0000-0000-0000-000000000163'), '평가 5곳 미만은 빠짐');
select ok(not exists (select 1 from picked where user_id = 'c1630002-0000-0000-0000-000000000163'), '협찬 평가만 있는 사람은 빠짐');
select ok(not exists (select 1 from picked where user_id = 'c1630004-0000-0000-0000-000000000163'), '신고로 숨은 평가는 근거가 안 됨');
select ok(not exists (select 1 from picked where user_id = 'c163a000-0000-0000-0000-000000000163'), '나는 빠짐');

select results_eq($$select user_id::text, reason from public.onboarding_people('c163b000-0000-0000-0000-000000000163', 10) where user_id::text like '%-000000000163' limit 2$$,
  $$values ('c1630003-0000-0000-0000-000000000163', 'follows_ref'), ('c163a100-0000-0000-0000-000000000163', 'area')$$,
  '보낸 사람을 팔로우하는 사람이 맨 위');
select ok(not exists (select 1 from public.onboarding_people('c163b000-0000-0000-0000-000000000163', 10) where user_id = 'c163b000-0000-0000-0000-000000000163'),
  '보낸 사람 자신은 목록에 없음(따로 카드)');

-- 평가 전 3곳 — 남이 전체 공개로 평가한 곳 먼저, 남의 장소 · 평가한 곳은 안 나옴
select is((select count(*)::int from public.onboarding_rate_picks(array[pg_temp.p(1), pg_temp.p(2), pg_temp.p(5)], 3)), 2, '내 평가 전 장소만');
select is((select place_id from public.onboarding_rate_picks(array[pg_temp.p(1), pg_temp.p(2), pg_temp.p(3), pg_temp.p(4), pg_temp.p(7)], 1)), pg_temp.p(7),
  '전체 공개 평가가 있는 곳이 먼저');

select * from finish();
rollback;
