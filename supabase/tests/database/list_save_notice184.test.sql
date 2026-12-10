-- 184 리스트 저장 알림 — 리스트마다 한 줄 · 숫자만 · 저장한 사람 id 는 주인에게 안 내려감
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email) values
  ('18421111-1111-1111-1111-111111111111', 'save184-owner@test.local'),
  ('18422222-2222-2222-2222-222222222222', 'save184-a@test.local'),
  ('18423333-3333-3333-3333-333333333333', 'save184-b@test.local'),
  ('18424444-4444-4444-4444-444444444444', 'save184-c@test.local');
insert into public.lists (id, owner_id, name, visibility) values
  ('f1842000-0000-0000-0000-000000000001', '18421111-1111-1111-1111-111111111111', '비 오는 날 국물', 'public'),
  ('f1842000-0000-0000-0000-000000000002', '18421111-1111-1111-1111-111111111111', '주말 데이트', 'link');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"18422222-2222-2222-2222-222222222222","role":"authenticated"}', true);
insert into public.saved_lists (user_id, list_id) values ('18422222-2222-2222-2222-222222222222', 'f1842000-0000-0000-0000-000000000001');
select set_config('request.jwt.claims', '{"sub":"18423333-3333-3333-3333-333333333333","role":"authenticated"}', true);
insert into public.saved_lists (user_id, list_id) values
  ('18423333-3333-3333-3333-333333333333', 'f1842000-0000-0000-0000-000000000001'),
  ('18423333-3333-3333-3333-333333333333', 'f1842000-0000-0000-0000-000000000002');

-- 주인이 본 것
select set_config('request.jwt.claims', '{"sub":"18421111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select count(*)::int from public.my_notifications() where kind = 'list_save'), 2, '리스트마다 한 줄');
select is((select save_count from public.my_notifications() where kind = 'list_save' and list_id = 'f1842000-0000-0000-0000-000000000001'), 2, '같은 리스트 안 읽은 저장은 한 줄에 2명');
select is((select actor_id from public.my_notifications() where kind = 'list_save' limit 1), '18421111-1111-1111-1111-111111111111'::uuid, 'actor 는 주인 자신');
select is((select count(*)::int from public.notifications where kind = 'list_save'
            and actor_id in ('18422222-2222-2222-2222-222222222222', '18423333-3333-3333-3333-333333333333')), 0, '알림 표에서 직접 읽어도 저장한 사람 id 없음');
select throws_ok($$select * from private.list_save_notices$$, '42501', null, '저장한 사람 기록은 못 읽음');
select throws_ok($$select private.list_save_count('00000000-0000-0000-0000-000000000000')$$, '42501', null, '숫자 함수도 직접 못 부름');
select is(public.unread_notifications(), 2, '안 읽음 배지에 두 줄');

-- 저장을 풀면 숫자에서 빠지고, 다시 저장해도 새 알림 아님
select set_config('request.jwt.claims', '{"sub":"18422222-2222-2222-2222-222222222222","role":"authenticated"}', true);
delete from public.saved_lists where user_id = '18422222-2222-2222-2222-222222222222';
select set_config('request.jwt.claims', '{"sub":"18421111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select save_count from public.my_notifications() where list_id = 'f1842000-0000-0000-0000-000000000001'), 1, '저장 해제는 숫자에서 빠짐');
update public.notifications set read_at = now() where user_id = '18421111-1111-1111-1111-111111111111';
select set_config('request.jwt.claims', '{"sub":"18422222-2222-2222-2222-222222222222","role":"authenticated"}', true);
insert into public.saved_lists (user_id, list_id) values ('18422222-2222-2222-2222-222222222222', 'f1842000-0000-0000-0000-000000000001');
select set_config('request.jwt.claims', '{"sub":"18421111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select count(*)::int from public.my_notifications() where kind = 'list_save'), 2, '풀었다 다시 저장은 새 줄 아님');
select is((select save_count from public.my_notifications() where list_id = 'f1842000-0000-0000-0000-000000000001'), 2, '다시 저장하면 옛 줄 숫자로 돌아옴');

-- 읽은 뒤 새 사람이 저장하면 새 줄
select set_config('request.jwt.claims', '{"sub":"18424444-4444-4444-4444-444444444444","role":"authenticated"}', true);
insert into public.saved_lists (user_id, list_id) values ('18424444-4444-4444-4444-444444444444', 'f1842000-0000-0000-0000-000000000001');
select set_config('request.jwt.claims', '{"sub":"18421111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select count(*)::int from public.my_notifications() where kind = 'list_save' and list_id = 'f1842000-0000-0000-0000-000000000001'), 2, '읽은 뒤 저장은 새 줄');
select is((select save_count from public.my_notifications() where kind = 'list_save' and not read), 1, '새 줄은 1명');

-- 차단하면 숫자에서 빠지고 0명이면 줄도 사라짐
reset role;
insert into public.blocks (blocker_id, blocked_id) values ('18421111-1111-1111-1111-111111111111', '18424444-4444-4444-4444-444444444444');
set local role authenticated;
select is((select count(*)::int from public.my_notifications() where kind = 'list_save' and not read), 0, '차단한 사람만 셌던 줄은 사라짐');

-- 비공개로 바꾸면 줄이 사라짐
reset role;
update public.lists set visibility = 'private' where id = 'f1842000-0000-0000-0000-000000000002';
set local role authenticated;
select is((select count(*)::int from public.my_notifications() where list_id = 'f1842000-0000-0000-0000-000000000002'), 0, '비공개 리스트 저장 줄은 사라짐');

-- 저장한 사람에게는 알림 없음 · 남의 알림은 못 만듦
select set_config('request.jwt.claims', '{"sub":"18423333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is((select count(*)::int from public.my_notifications() where kind = 'list_save'), 0, '저장한 사람에게는 알림 없음');
select throws_ok($$insert into public.notifications (user_id, kind, actor_id, list_id) values ('18421111-1111-1111-1111-111111111111', 'list_save', '18423333-3333-3333-3333-333333333333', 'f1842000-0000-0000-0000-000000000001')$$,
  null, null, '사용자는 저장 알림을 못 만듦');

select * from finish();
rollback;
