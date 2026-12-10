-- 183 프로필 리스트 줄 — 공개 리스트만 · 저장 수 · 팔로잉 좋아요(차단 제외) · 썸네일 12곳
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('18311111-1111-1111-1111-111111111111', 'pl183-owner@test.local'),
  ('18312222-2222-2222-2222-222222222222', 'pl183-me@test.local'),
  ('18313333-3333-3333-3333-333333333333', 'pl183-friend@test.local'),
  ('18314444-4444-4444-4444-444444444444', 'pl183-stranger@test.local'),
  ('18315555-5555-5555-5555-555555555555', 'pl183-blocked@test.local');
insert into public.lists (id, owner_id, name, visibility) values
  ('f1831000-0000-0000-0000-000000000001', '18311111-1111-1111-1111-111111111111', '공개', 'public'),
  ('f1831000-0000-0000-0000-000000000002', '18311111-1111-1111-1111-111111111111', '링크', 'link'),
  ('f1831000-0000-0000-0000-000000000003', '18311111-1111-1111-1111-111111111111', '비공개', 'private');
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine)
select ('e1831000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid, 'kakao', 'pl183-' || i, '가게' || i, 37.5, 127, 'korean'
from generate_series(1, 14) i;
insert into public.list_items (list_id, place_id)
select 'f1831000-0000-0000-0000-000000000001', id from public.places where source_place_id like 'pl183-%';
-- 나는 friend · blocked 를 팔로우, stranger 는 안 함
insert into public.follows (follower_id, followee_id) values
  ('18312222-2222-2222-2222-222222222222', '18313333-3333-3333-3333-333333333333'),
  ('18312222-2222-2222-2222-222222222222', '18315555-5555-5555-5555-555555555555');
insert into public.saved_lists (user_id, list_id) values
  ('18313333-3333-3333-3333-333333333333', 'f1831000-0000-0000-0000-000000000001'),
  ('18314444-4444-4444-4444-444444444444', 'f1831000-0000-0000-0000-000000000001');
insert into public.list_reactions (user_id, list_id, kind) values
  ('18313333-3333-3333-3333-333333333333', 'f1831000-0000-0000-0000-000000000001', 'like'),
  ('18314444-4444-4444-4444-444444444444', 'f1831000-0000-0000-0000-000000000001', 'like'),
  ('18315555-5555-5555-5555-555555555555', 'f1831000-0000-0000-0000-000000000001', 'like');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"18312222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is((select count(*)::int from public.profile_lists('18311111-1111-1111-1111-111111111111')), 1, '공개 리스트만 (링크 · 비공개 빼기)');
select is((select saves from public.profile_lists('18311111-1111-1111-1111-111111111111')), 2, '저장 수는 /l 머리와 같은 값');
select is((select following_likes from public.profile_lists('18311111-1111-1111-1111-111111111111')), 2, '팔로잉 중 좋아한 사람만');
select is((select jsonb_array_length(items) from public.profile_lists('18311111-1111-1111-1111-111111111111')), 12, '썸네일은 최근 12곳');
select is((select count from public.profile_lists('18311111-1111-1111-1111-111111111111')), 14, '곳 수는 전체');

reset role;
insert into public.blocks (blocker_id, blocked_id) values ('18312222-2222-2222-2222-222222222222', '18315555-5555-5555-5555-555555555555');
set local role authenticated;
select is((select faces from public.profile_lists('18311111-1111-1111-1111-111111111111')), array['18313333-3333-3333-3333-333333333333']::uuid[], '차단한 사람은 얼굴 · 숫자에서 빠짐');

-- 주인은 자기 리스트 좋아요를 이 줄로 받지 않음 (좋아요 수는 주인 화면 /l 에서만)
select set_config('request.jwt.claims', '{"sub":"18311111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select following_likes from public.profile_lists('18311111-1111-1111-1111-111111111111')), 0, '주인에게는 좋아요 줄 없음');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select following_likes from public.profile_lists('18311111-1111-1111-1111-111111111111')), 0, '비회원은 좋아요 줄 없음');
select is((select saves from public.profile_lists('18311111-1111-1111-1111-111111111111')), 2, '비회원도 저장 수는 같음');

select * from finish();
rollback;
