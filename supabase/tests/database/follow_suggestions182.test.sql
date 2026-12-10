-- 팔로우할 사람 (182) — 가입할 때 본 리스트 · 프로필 주인 › 저장 · 좋아요한 리스트 주인 › 취향 일치 › 많이 저장된 리스트 주인
-- 차단 · 별로예요 · 이미 팔로우 · 비공개로 바뀐 리스트 · 새 계정 저장만 받은 리스트는 빠짐
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('a1820001-0000-0000-0000-000000000000', 'f182-me@test.local'),
  ('a1820002-0000-0000-0000-000000000000', 'f182-ref@test.local'),     -- 가입할 때 본 리스트 주인
  ('a1820003-0000-0000-0000-000000000000', 'f182-prof@test.local'),    -- 가입할 때 본 프로필 주인
  ('a1820004-0000-0000-0000-000000000000', 'f182-saved@test.local'),   -- 내가 리스트를 저장
  ('a1820005-0000-0000-0000-000000000000', 'f182-liked@test.local'),   -- 내가 링크 리스트를 좋아요
  ('a1820006-0000-0000-0000-000000000000', 'f182-taste@test.local'),   -- 저장 겹침 2곳
  ('a1820007-0000-0000-0000-000000000000', 'f182-pop@test.local'),     -- 자리 잡은 2명이 요즘 저장한 리스트
  ('a1820008-0000-0000-0000-000000000000', 'f182-q1@test.local'),      -- 자리 잡은 사람 1
  ('a1820009-0000-0000-0000-000000000000', 'f182-q2@test.local'),      -- 자리 잡은 사람 2
  ('a1820010-0000-0000-0000-000000000000', 'f182-pop1@test.local'),    -- 자리 잡은 1명만 저장
  ('a1820011-0000-0000-0000-000000000000', 'f182-popnew@test.local'),  -- 새 계정 2명만 저장
  ('a1820012-0000-0000-0000-000000000000', 'f182-block@test.local'),   -- 가입할 때 본 리스트 주인이지만 나를 차단
  ('a1820013-0000-0000-0000-000000000000', 'f182-dis@test.local'),     -- 리스트를 저장했지만 다른 리스트에 별로예요
  ('a1820014-0000-0000-0000-000000000000', 'f182-fol@test.local'),     -- 리스트를 저장했고 이미 팔로우
  ('a1820015-0000-0000-0000-000000000000', 'f182-n1@test.local'),
  ('a1820016-0000-0000-0000-000000000000', 'f182-n2@test.local');
update public.profiles set created_at = now() - interval '30 days'
  where id in ('a1820008-0000-0000-0000-000000000000', 'a1820009-0000-0000-0000-000000000000');

insert into public.places (id, source, source_place_id, name, lat, lng, cuisine)
select ('b1820000-0000-0000-0000-00000000000' || i)::uuid, 'naver', 'f182-p' || i, '곳' || i, 37.5, 127.0, 'korean' from generate_series(1, 7) i;

-- 나와 taste 는 1 · 2 를 저장(겹침 2곳), 자리 잡은 두 사람은 3 ~ 7 에 등급(5곳)
insert into public.user_places (user_id, place_id, tier, visibility)
values
  ('a1820001-0000-0000-0000-000000000000', 'b1820000-0000-0000-0000-000000000001', 'unrated', 'public'),
  ('a1820001-0000-0000-0000-000000000000', 'b1820000-0000-0000-0000-000000000002', 'unrated', 'public'),
  ('a1820006-0000-0000-0000-000000000000', 'b1820000-0000-0000-0000-000000000001', 'want_to_go', 'public'),
  ('a1820006-0000-0000-0000-000000000000', 'b1820000-0000-0000-0000-000000000002', 'want_to_go', 'public');
insert into public.user_places (user_id, place_id, tier, visibility)
select q.id::uuid, ('b1820000-0000-0000-0000-00000000000' || i)::uuid, 'two', 'private'
from (values ('a1820008-0000-0000-0000-000000000000'), ('a1820009-0000-0000-0000-000000000000')) q(id), generate_series(3, 7) i;

insert into public.lists (id, owner_id, name, visibility) values
  ('c1820000-0000-0000-0000-000000000001', 'a1820002-0000-0000-0000-000000000000', '본 리스트', 'link'),
  ('c1820000-0000-0000-0000-000000000002', 'a1820004-0000-0000-0000-000000000000', '저장한 리스트', 'public'),
  ('c1820000-0000-0000-0000-000000000003', 'a1820005-0000-0000-0000-000000000000', '좋아한 리스트', 'link'),
  ('c1820000-0000-0000-0000-000000000004', 'a1820007-0000-0000-0000-000000000000', '주말 데이트', 'public'),
  ('c1820000-0000-0000-0000-000000000005', 'a1820010-0000-0000-0000-000000000000', '한 명 저장', 'public'),
  ('c1820000-0000-0000-0000-000000000006', 'a1820011-0000-0000-0000-000000000000', '새 계정 저장', 'public'),
  ('c1820000-0000-0000-0000-000000000007', 'a1820012-0000-0000-0000-000000000000', '차단 리스트', 'public'),
  ('c1820000-0000-0000-0000-000000000008', 'a1820013-0000-0000-0000-000000000000', '별로 주인 저장', 'public'),
  ('c1820000-0000-0000-0000-000000000009', 'a1820013-0000-0000-0000-000000000000', '별로', 'public'),
  ('c1820000-0000-0000-0000-000000000010', 'a1820014-0000-0000-0000-000000000000', '팔로우 주인', 'public');
insert into public.list_items (list_id, place_id)
select ('c1820000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid, 'b1820000-0000-0000-0000-000000000003' from generate_series(1, 10) i;

insert into public.saved_lists (user_id, list_id) values
  ('a1820001-0000-0000-0000-000000000000', 'c1820000-0000-0000-0000-000000000002'),
  ('a1820001-0000-0000-0000-000000000000', 'c1820000-0000-0000-0000-000000000008'),
  ('a1820001-0000-0000-0000-000000000000', 'c1820000-0000-0000-0000-000000000010'),
  ('a1820008-0000-0000-0000-000000000000', 'c1820000-0000-0000-0000-000000000004'),
  ('a1820009-0000-0000-0000-000000000000', 'c1820000-0000-0000-0000-000000000004'),
  ('a1820008-0000-0000-0000-000000000000', 'c1820000-0000-0000-0000-000000000005'),
  ('a1820015-0000-0000-0000-000000000000', 'c1820000-0000-0000-0000-000000000006'),
  ('a1820016-0000-0000-0000-000000000000', 'c1820000-0000-0000-0000-000000000006');
insert into public.list_reactions (user_id, list_id, kind) values
  ('a1820001-0000-0000-0000-000000000000', 'c1820000-0000-0000-0000-000000000003', 'like'),
  ('a1820001-0000-0000-0000-000000000000', 'c1820000-0000-0000-0000-000000000009', 'dislike');
insert into public.follows (follower_id, followee_id) values ('a1820001-0000-0000-0000-000000000000', 'a1820014-0000-0000-0000-000000000000');
insert into public.blocks (blocker_id, blocked_id) values ('a1820012-0000-0000-0000-000000000000', 'a1820001-0000-0000-0000-000000000000');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1820001-0000-0000-0000-000000000000","role":"authenticated"}', true);

create temp view mine as
  select user_id, reason, n, list_name, row_number() over () as pos
  from public.follow_suggestions('list', 'c1820000-0000-0000-0000-000000000001', 20) where user_id::text like 'a182%';

select results_eq(
  $$select user_id, reason, n, list_name from mine order by pos$$,
  $$values ('a1820002-0000-0000-0000-000000000000'::uuid, 'ref_list', null::int, null::text),
           ('a1820004-0000-0000-0000-000000000000'::uuid, 'saved_list', 1, null),
           ('a1820005-0000-0000-0000-000000000000'::uuid, 'liked', 1, null),
           ('a1820006-0000-0000-0000-000000000000'::uuid, 'saved', 2, null),
           ('a1820007-0000-0000-0000-000000000000'::uuid, 'popular', null, '주말 데이트')$$,
  '본 리스트 주인 › 저장한 리스트 주인 › 좋아한 리스트 주인 › 취향 일치 › 많이 저장된 리스트 주인');

select ok(not exists (select 1 from mine where user_id = 'a1820010-0000-0000-0000-000000000000'), '자리 잡은 1명만 저장한 리스트는 많이 저장됐다고 하지 않음');
select ok(not exists (select 1 from mine where user_id = 'a1820011-0000-0000-0000-000000000000'), '새 계정 저장만 받은 리스트는 셈에서 빠짐');
select ok(not exists (select 1 from mine where user_id = 'a1820013-0000-0000-0000-000000000000'), '별로예요를 누른 리스트의 주인은 저장한 리스트가 있어도 빠짐');
select ok(not exists (select 1 from mine where user_id = 'a1820014-0000-0000-0000-000000000000'), '이미 팔로우한 사람은 빠짐');
select ok(not exists (select 1 from mine where user_id = 'a1820001-0000-0000-0000-000000000000'), '나는 빠짐');

select ok(not exists (select 1 from public.follow_suggestions('list', 'c1820000-0000-0000-0000-000000000007', 20) where user_id = 'a1820012-0000-0000-0000-000000000000'),
  '가입할 때 본 리스트 주인이라도 차단 사이면 빠짐');
select is((select reason from public.follow_suggestions('profile', 'a1820003-0000-0000-0000-000000000000', 20) where user_id = 'a1820003-0000-0000-0000-000000000000'),
  'ref_profile', '가입할 때 본 프로필 주인이 맨 위 이유');
select is((select user_id from public.follow_suggestions('profile', 'a1820003-0000-0000-0000-000000000000', 20) limit 1),
  'a1820003-0000-0000-0000-000000000000'::uuid, '프로필 주인이 첫 자리');
select is((select reason from public.follow_suggestions(null, null, 20) where user_id = 'a1820004-0000-0000-0000-000000000000'),
  'saved_list', '쿠키가 없으면 저장한 리스트 주인부터');

reset role;
update public.lists set visibility = 'private' where id = 'c1820000-0000-0000-0000-000000000001';
set local role authenticated;
select ok(not exists (select 1 from public.follow_suggestions('list', 'c1820000-0000-0000-0000-000000000001', 20) where user_id = 'a1820002-0000-0000-0000-000000000000'),
  '본 리스트가 비공개로 바뀌면 그 주인은 빠짐');

select set_config('request.jwt.claims', '', true);
select is((select count(*)::int from public.follow_suggestions(null, null, 20)), 0, '로그인 안 하면 없음');

select * from finish();
rollback;
