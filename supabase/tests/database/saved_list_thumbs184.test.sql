-- 184 저장한 리스트 썸네일 — 내가 저장했고 지금 볼 수 있는 리스트만(링크 공개 포함)
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values
  ('18411111-1111-1111-1111-111111111111', 'thumb184-me@test.local'),
  ('18412222-2222-2222-2222-222222222222', 'thumb184-owner@test.local'),
  ('18413333-3333-3333-3333-333333333333', 'thumb184-other@test.local');
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine)
  select ('f1840000-0000-0000-0000-00000000000' || n)::uuid, 'naver', 'thumb184-' || n, '가게' || n, 37.5, 127.0, 'korean' from generate_series(1, 3) n;
insert into public.lists (id, owner_id, name, visibility) values
  ('f1841000-0000-0000-0000-000000000001', '18412222-2222-2222-2222-222222222222', '전체 공개', 'public'),
  ('f1841000-0000-0000-0000-000000000002', '18412222-2222-2222-2222-222222222222', '링크 공개', 'link'),
  ('f1841000-0000-0000-0000-000000000003', '18412222-2222-2222-2222-222222222222', '저장 안 한 공개', 'public');
insert into public.list_items (list_id, place_id) values
  ('f1841000-0000-0000-0000-000000000001', 'f1840000-0000-0000-0000-000000000001'),
  ('f1841000-0000-0000-0000-000000000001', 'f1840000-0000-0000-0000-000000000002'),
  ('f1841000-0000-0000-0000-000000000002', 'f1840000-0000-0000-0000-000000000003'),
  ('f1841000-0000-0000-0000-000000000003', 'f1840000-0000-0000-0000-000000000001');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"18411111-1111-1111-1111-111111111111","role":"authenticated"}', true);
insert into public.saved_lists (user_id, list_id) values
  ('18411111-1111-1111-1111-111111111111', 'f1841000-0000-0000-0000-000000000001'),
  ('18411111-1111-1111-1111-111111111111', 'f1841000-0000-0000-0000-000000000002');

select is((select count(*)::int from public.saved_list_thumb_items(array['f1841000-0000-0000-0000-000000000001', 'f1841000-0000-0000-0000-000000000002', 'f1841000-0000-0000-0000-000000000003']::uuid[])),
  3, '저장한 공개 · 링크 리스트의 가게만, 저장 안 한 리스트는 빠짐');
select is((select count(*)::int from public.list_thumb_items(array['f1841000-0000-0000-0000-000000000002']::uuid[])), 0, '링크 리스트는 옛 함수로 못 읽음(그래서 새 함수)');

-- 남은 내 저장 리스트 썸네일을 못 읽음
select set_config('request.jwt.claims', '{"sub":"18413333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is((select count(*)::int from public.saved_list_thumb_items(array['f1841000-0000-0000-0000-000000000002']::uuid[])), 0, '저장 안 한 사람은 빈 결과');

-- 비공개로 바뀌면 빠짐
reset role;
update public.lists set visibility = 'private' where id = 'f1841000-0000-0000-0000-000000000002';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"18411111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select count(*)::int from public.saved_list_thumb_items(array['f1841000-0000-0000-0000-000000000002']::uuid[])), 0, '비공개로 바뀐 리스트는 빠짐');

-- 차단하면 빠짐
reset role;
insert into public.blocks (blocker_id, blocked_id) values ('18412222-2222-2222-2222-222222222222', '18411111-1111-1111-1111-111111111111');
set local role authenticated;
select is((select count(*)::int from public.saved_list_thumb_items(array['f1841000-0000-0000-0000-000000000001']::uuid[])), 0, '차단 사이는 빠짐');

set local role anon;
select throws_ok($$select * from public.saved_list_thumb_items(array[]::uuid[])$$, '42501', null, '비회원은 못 부름');

select * from finish();
rollback;
