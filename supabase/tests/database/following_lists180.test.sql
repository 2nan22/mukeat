-- 180 팔로잉의 리스트 '새로 담긴 곳' — 공개 뒤 직접 담은 곳(news)만 · 내가 저장한 리스트는 뺌 (177 F9 · D5)
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email) values
  ('18041111-1111-1111-1111-111111111111', 'fl180-me@test.local'),
  ('18042222-2222-2222-2222-222222222222', 'fl180-owner@test.local');
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine)
  select ('f1804000-0000-0000-0000-00000000000' || n)::uuid, 'naver', 'fl180-' || n, '가게' || n, 37.5, 127.0, 'korean' from generate_series(1, 6) n;
insert into public.follows (follower_id, followee_id) values ('18041111-1111-1111-1111-111111111111', '18042222-2222-2222-2222-222222222222');
insert into public.lists (id, owner_id, name, visibility) values
  ('f1804100-0000-0000-0000-000000000001', '18042222-2222-2222-2222-222222222222', '방금 만든', 'public'),
  ('f1804100-0000-0000-0000-000000000002', '18042222-2222-2222-2222-222222222222', '저장한', 'public');

-- 방금 만든 리스트 — 세 곳을 넣는 순간 공개(published_at)되고, 그 세 곳은 새로 담긴 곳이 아님
insert into public.list_items (list_id, place_id)
  select 'f1804100-0000-0000-0000-000000000001', ('f1804000-0000-0000-0000-00000000000' || n)::uuid from generate_series(1, 3) n;
insert into public.list_items (list_id, place_id) values ('f1804100-0000-0000-0000-000000000002', 'f1804000-0000-0000-0000-000000000001');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"18041111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select fresh from public.following_public_lists() where name = '방금 만든'), 0, '방금 만든 리스트의 처음 세 곳은 안 셈');

-- 공개 뒤 직접 담은 곳은 셈, 가져오기 · 새로 고침(news false)은 안 셈
reset role;
insert into public.list_items (list_id, place_id, added_at, news) values
  ('f1804100-0000-0000-0000-000000000001', 'f1804000-0000-0000-0000-000000000004', now() + interval '1 minute', true),
  ('f1804100-0000-0000-0000-000000000001', 'f1804000-0000-0000-0000-000000000005', now() + interval '1 minute', false);
set local role authenticated;
select is((select fresh from public.following_public_lists() where name = '방금 만든'), 1, '공개 뒤 직접 담은 곳만');

-- 이레 지난 곳은 안 셈
reset role;
update public.lists set published_at = now() - interval '9 days' where id = 'f1804100-0000-0000-0000-000000000001';
update public.list_items set added_at = now() - interval '9 days' where list_id = 'f1804100-0000-0000-0000-000000000001';
update public.list_items set added_at = now() - interval '8 days' where place_id = 'f1804000-0000-0000-0000-000000000004';
set local role authenticated;
select is((select fresh from public.following_public_lists() where name = '방금 만든'), 0, '이레 지난 곳은 안 셈');

-- 내가 저장한 리스트는 '내 리스트'에 있으니 여기선 뺌
select is((select count(*)::int from public.following_public_lists() where name = '저장한'), 1, '저장 전엔 보임');
insert into public.saved_lists (user_id, list_id) values ('18041111-1111-1111-1111-111111111111', 'f1804100-0000-0000-0000-000000000002');
select is((select count(*)::int from public.following_public_lists() where name = '저장한'), 0, '저장한 리스트는 뺌');

select * from finish();
rollback;
