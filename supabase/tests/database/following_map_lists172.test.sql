-- 팔로잉 지도 리스트 가게 (172) — 팔로잉의 전체 공개 리스트만 · 링크 · 비공개 리스트 제외 · 차단 사이 제외 · 팔로우 안 한 사람 제외
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values
  ('d7211111-1111-1111-1111-111111111111', 'fml-a@test.local'),
  ('d7222222-2222-2222-2222-222222222222', 'fml-b@test.local'),
  ('d7233333-3333-3333-3333-333333333333', 'fml-c@test.local'),
  ('d7244444-4444-4444-4444-444444444444', 'fml-d@test.local');
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine) values
  ('a9720000-0000-0000-0000-000000000001', 'kakao', 'fml-1', '팔로잉리스트공개', 37.5, 127.0, 'korean'),
  ('a9720000-0000-0000-0000-000000000002', 'kakao', 'fml-2', '팔로잉리스트링크', 37.5, 127.0, 'korean'),
  ('a9720000-0000-0000-0000-000000000003', 'kakao', 'fml-3', '팔로잉리스트비공개', 37.5, 127.0, 'korean'),
  ('a9720000-0000-0000-0000-000000000004', 'kakao', 'fml-4', '팔로잉리스트차단', 37.5, 127.0, 'korean'),
  ('a9720000-0000-0000-0000-000000000005', 'kakao', 'fml-5', '팔로잉리스트남', 37.5, 127.0, 'korean');
-- A 가 B · C 팔로우, D 는 팔로우 안 함
insert into public.follows (follower_id, followee_id) values
  ('d7211111-1111-1111-1111-111111111111', 'd7222222-2222-2222-2222-222222222222'),
  ('d7211111-1111-1111-1111-111111111111', 'd7233333-3333-3333-3333-333333333333');
insert into public.lists (id, owner_id, name, visibility) values
  ('b9720000-0000-0000-0000-000000000001', 'd7222222-2222-2222-2222-222222222222', '공개리스트', 'public'),
  ('b9720000-0000-0000-0000-000000000002', 'd7222222-2222-2222-2222-222222222222', '링크리스트', 'link'),
  ('b9720000-0000-0000-0000-000000000003', 'd7222222-2222-2222-2222-222222222222', '비공개리스트', 'private'),
  ('b9720000-0000-0000-0000-000000000004', 'd7233333-3333-3333-3333-333333333333', '차단될리스트', 'public'),
  ('b9720000-0000-0000-0000-000000000005', 'd7244444-4444-4444-4444-444444444444', '남의리스트', 'public');
insert into public.list_items (list_id, place_id) values
  ('b9720000-0000-0000-0000-000000000001', 'a9720000-0000-0000-0000-000000000001'),
  ('b9720000-0000-0000-0000-000000000002', 'a9720000-0000-0000-0000-000000000002'),
  ('b9720000-0000-0000-0000-000000000003', 'a9720000-0000-0000-0000-000000000003'),
  ('b9720000-0000-0000-0000-000000000004', 'a9720000-0000-0000-0000-000000000004'),
  ('b9720000-0000-0000-0000-000000000005', 'a9720000-0000-0000-0000-000000000005');
-- 공개 리스트 가게의 주인 평가는 비공개 — 리스트 줄로는 등급이 새지 않아야 함
insert into public.user_places (user_id, place_id, tier, visibility) values
  ('d7222222-2222-2222-2222-222222222222', 'a9720000-0000-0000-0000-000000000001', 'three', 'private');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d7211111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select count(*)::int from public.following_map_places() where name like '팔로잉리스트%'), 2, '보이는 곳은 공개 리스트 둘 (링크 · 비공개 · 팔로우 안 한 사람 제외)');
select is((select lists->0->>'listName' from public.following_map_places() where name = '팔로잉리스트공개'), '공개리스트', '어느 리스트인지 함께');
select is((select jsonb_array_length(raters) from public.following_map_places() where name = '팔로잉리스트공개'), 0, '비공개 평가는 리스트로 담겨도 등급이 안 실림');
select ok((select lists->0 ? 'tier' from public.following_map_places() where name = '팔로잉리스트공개') is false, '리스트 줄에는 등급 칸이 없음');
select is((select count(*)::int from public.following_map_places() where name = '팔로잉리스트링크'), 0, '링크 리스트는 안 나옴');
select is((select count(*)::int from public.following_map_places() where name = '팔로잉리스트비공개'), 0, '비공개 리스트는 안 나옴');

-- 차단하면 빠짐 (팔로우가 남아 있어도)
reset role;
alter table public.blocks disable trigger blocks_after_insert;
insert into public.blocks (blocker_id, blocked_id) values ('d7233333-3333-3333-3333-333333333333', 'd7211111-1111-1111-1111-111111111111');
alter table public.blocks enable trigger blocks_after_insert;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d7211111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select count(*)::int from public.following_map_places() where name = '팔로잉리스트차단'), 0, '차단한 사이 리스트는 빠짐');

reset role;
set local role anon;
select throws_ok($$select * from public.following_map_places()$$, '42501', null, '로그인 안 하면 못 부름');

select * from finish();
rollback;
