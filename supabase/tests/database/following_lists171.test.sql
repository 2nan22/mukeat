-- 팔로잉의 리스트 (171) — 팔로우한 사람의 전체 공개 리스트만 · 빈 리스트 · 차단 사이 제외 · 새로 담긴 리스트 먼저
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email) values
  ('a171000a-0000-0000-0000-000000000000', 'fl171-a@test.local'),  -- 나
  ('a171000b-0000-0000-0000-000000000000', 'fl171-b@test.local'),  -- 팔로우함
  ('a171000c-0000-0000-0000-000000000000', 'fl171-c@test.local'),  -- 팔로우 안 함
  ('a171000d-0000-0000-0000-000000000000', 'fl171-d@test.local');  -- 팔로우했지만 나를 차단
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine) values
  ('b1710000-0000-0000-0000-000000000001', 'naver', 'fl171-p1', '가', 37.5, 127.0, 'korean');
insert into public.lists (id, owner_id, name, visibility, updated_at) values
  ('c1710000-0000-0000-0000-000000000001', 'a171000b-0000-0000-0000-000000000000', '오래된 공개', 'public', now()),
  ('c1710000-0000-0000-0000-000000000002', 'a171000b-0000-0000-0000-000000000000', '새로 담긴 공개', 'public', now() - interval '30 days'),
  ('c1710000-0000-0000-0000-000000000003', 'a171000b-0000-0000-0000-000000000000', '링크 공개', 'link', now()),
  ('c1710000-0000-0000-0000-000000000004', 'a171000b-0000-0000-0000-000000000000', '빈 공개', 'public', now()),
  ('c1710000-0000-0000-0000-000000000005', 'a171000c-0000-0000-0000-000000000000', '모르는 사람', 'public', now()),
  ('c1710000-0000-0000-0000-000000000006', 'a171000d-0000-0000-0000-000000000000', '차단', 'public', now());
insert into public.list_items (list_id, place_id, added_at) values
  ('c1710000-0000-0000-0000-000000000001', 'b1710000-0000-0000-0000-000000000001', now() - interval '20 days'),
  ('c1710000-0000-0000-0000-000000000002', 'b1710000-0000-0000-0000-000000000001', now() - interval '1 day'),
  ('c1710000-0000-0000-0000-000000000003', 'b1710000-0000-0000-0000-000000000001', now()),
  ('c1710000-0000-0000-0000-000000000005', 'b1710000-0000-0000-0000-000000000001', now()),
  ('c1710000-0000-0000-0000-000000000006', 'b1710000-0000-0000-0000-000000000001', now());
-- 리스트 손볼 때 트리거가 updated_at 을 바꿨을 수 있어 다시 맞춘다
update public.lists set updated_at = now() - interval '30 days' where id = 'c1710000-0000-0000-0000-000000000002';
update public.lists set updated_at = now() where id = 'c1710000-0000-0000-0000-000000000001';
-- 새로 담긴 곳은 공개된 뒤 담은 곳만 센다 (180) — 두 리스트 모두 이미 공개된 것으로
update public.lists set published_at = now() - interval '25 days' where owner_id = 'a171000b-0000-0000-0000-000000000000';
insert into public.follows (follower_id, followee_id) values
  ('a171000a-0000-0000-0000-000000000000', 'a171000b-0000-0000-0000-000000000000'),
  ('a171000a-0000-0000-0000-000000000000', 'a171000d-0000-0000-0000-000000000000');
insert into public.blocks (blocker_id, blocked_id) values
  ('a171000d-0000-0000-0000-000000000000', 'a171000a-0000-0000-0000-000000000000');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a171000a-0000-0000-0000-000000000000","role":"authenticated"}', true);

select is((select array_agg(name order by name) from public.following_public_lists()), array['새로 담긴 공개', '오래된 공개'],
  '팔로우한 사람의 전체 공개 · 담긴 곳 있는 리스트만 (링크 · 빈 · 모르는 사람 · 차단 사이 제외)');
select is((select name from public.following_public_lists() limit 1), '새로 담긴 공개', '이레 안 새로 담긴 곳이 있으면 먼저');
select is((select fresh from public.following_public_lists() where name = '새로 담긴 공개'), 1, '이레 안 담긴 곳 수');
select is((select fresh from public.following_public_lists() where name = '오래된 공개'), 0, '이레 지난 곳은 안 셈');

select set_config('request.jwt.claims', '{"sub":"a171000c-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select count(*)::int from public.following_public_lists()), 0, '팔로우가 없으면 빈 목록');

select * from finish();
rollback;
