-- 180 공유 리스트 주인을 차단한 내 쪽에만 차단 사실
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email) values
  ('18031111-1111-1111-1111-111111111111', 'lb180-owner@test.local'),
  ('18032222-2222-2222-2222-222222222222', 'lb180-me@test.local');
insert into public.lists (id, owner_id, name, visibility) values
  ('f1803000-0000-0000-0000-000000000001', '18031111-1111-1111-1111-111111111111', '공개', 'public'),
  ('f1803000-0000-0000-0000-000000000002', '18031111-1111-1111-1111-111111111111', '비공개', 'private');
insert into public.blocks (blocker_id, blocked_id) values ('18032222-2222-2222-2222-222222222222', '18031111-1111-1111-1111-111111111111');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"18032222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is(public.list_blocked_by_me('f1803000-0000-0000-0000-000000000001'), true, '차단한 내 쪽은 차단 사실');
select is(public.list_blocked_by_me('f1803000-0000-0000-0000-000000000002'), false, '비공개 리스트는 있는지도 말하지 않음');
select is((select count(*)::int from public.public_list('f1803000-0000-0000-0000-000000000001')), 0, '리스트 내용은 그대로 안 보임');

-- 차단당한 쪽(주인)은 내 리스트에 대해 아무것도 모름
select set_config('request.jwt.claims', '{"sub":"18031111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is(public.list_blocked_by_me('f1803000-0000-0000-0000-000000000001'), false, '차단당한 쪽에는 답하지 않음');

set local role anon;
select throws_ok($$select public.list_blocked_by_me('f1803000-0000-0000-0000-000000000001')$$, '42501', null, '비로그인은 못 부름');

select * from finish();
rollback;
