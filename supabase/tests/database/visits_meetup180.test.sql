-- 180 같은 가게 방문을 약속마다 따로
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values
  ('18011111-1111-1111-1111-111111111111', 'v180-a@test.local'),
  ('18022222-2222-2222-2222-222222222222', 'v180-b@test.local');
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine, available) values
  ('f1800000-0000-0000-0000-000000000001', 'naver', 'v180-1', '단골집', 37.5, 127.0, 'korean', true);
insert into public.user_places (user_id, place_id, tier, visibility) values
  ('18011111-1111-1111-1111-111111111111', 'f1800000-0000-0000-0000-000000000001', 'two', 'public'),
  ('18022222-2222-2222-2222-222222222222', 'f1800000-0000-0000-0000-000000000001', 'two', 'public');
insert into public.meetups (id, host_id, purpose, status) values
  ('e1800000-0000-0000-0000-000000000001', '18011111-1111-1111-1111-111111111111', 'meal', 'done'),
  ('e1800000-0000-0000-0000-000000000002', '18011111-1111-1111-1111-111111111111', 'meal', 'done');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"18011111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select lives_ok($$
  insert into public.visits (id, place_id, created_by, visited_on, meetup_id) values
    ('d1800000-0000-0000-0000-000000000001', 'f1800000-0000-0000-0000-000000000001', '18011111-1111-1111-1111-111111111111', '2026-11-21', null),
    ('d1800000-0000-0000-0000-000000000002', 'f1800000-0000-0000-0000-000000000001', '18011111-1111-1111-1111-111111111111', '2026-12-01', 'e1800000-0000-0000-0000-000000000001'),
    ('d1800000-0000-0000-0000-000000000003', 'f1800000-0000-0000-0000-000000000001', '18011111-1111-1111-1111-111111111111', '2026-12-08', 'e1800000-0000-0000-0000-000000000002')
$$, '같은 가게를 약속마다 · 약속 없이 따로 남김');
select throws_ok($$
  insert into public.visits (place_id, created_by, meetup_id) values
    ('f1800000-0000-0000-0000-000000000001', '18011111-1111-1111-1111-111111111111', 'e1800000-0000-0000-0000-000000000001')
$$, '23505', null, '같은 약속 안 같은 가게는 하나');

-- 두 방문에 같은 사람을 태그 — 방문마다 알림, 함께 간 사람 줄은 한 번
insert into public.visit_members (visit_id, user_id, status) values
  ('d1800000-0000-0000-0000-000000000002', '18022222-2222-2222-2222-222222222222', 'invited'),
  ('d1800000-0000-0000-0000-000000000003', '18022222-2222-2222-2222-222222222222', 'invited');
reset role;
select is((select count(*)::int from public.notifications where user_id = '18022222-2222-2222-2222-222222222222' and kind = 'visit_tag'), 2, '방문마다 함께 방문 요청 알림');
update public.visit_members set status = 'accepted' where user_id = '18022222-2222-2222-2222-222222222222';
set local role authenticated;
select is(jsonb_array_length(public.visit_companions('18011111-1111-1111-1111-111111111111', 'f1800000-0000-0000-0000-000000000001')), 1, '가게 화면 함께 간 사람은 사람마다 한 번');
select is((select count(*)::int from public.my_visits('f1800000-0000-0000-0000-000000000001')), 3, '내 방문 셋 모두');

-- 약속이 지워져 meetup_id 가 비어도 약속 없는 방문과 부딪히지 않음
reset role;
delete from public.meetups where id = 'e1800000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.visits where created_by = '18011111-1111-1111-1111-111111111111' and meetup_id is null), 2, '약속 삭제 뒤 방문은 남음');

select * from finish();
rollback;
