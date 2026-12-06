-- 3차 QA 153 — 프로필 사진 칸 · 파일은 사용자 키로 못 씀(T04) · 나를 차단한 사람의 레벨 줄은 안 보임(T06)
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values
  ('f1531111-1111-1111-1111-111111111111', 'a153@test.local'),
  ('f1532222-2222-2222-2222-222222222222', 'b153@test.local'),
  ('f1533333-3333-3333-3333-333333333333', 'c153@test.local');
insert into public.growth_public (user_id, character, stage, level) values
  ('f1531111-1111-1111-1111-111111111111', 'dudu', 2, 8),
  ('f1532222-2222-2222-2222-222222222222', 'sangu', 1, 3);
-- A 가 B 를 차단
insert into public.blocks (blocker_id, blocked_id) values ('f1531111-1111-1111-1111-111111111111', 'f1532222-2222-2222-2222-222222222222');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1532222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select throws_ok($$update public.profiles set avatar_url = 'f1532222-2222-2222-2222-222222222222/a.jpg' where id = 'f1532222-2222-2222-2222-222222222222'$$, '42501', null, 'avatar_url 은 직접 못 씀');
select throws_ok($$update public.profiles set photo_path = 'f1532222-2222-2222-2222-222222222222/a.jpg' where id = 'f1532222-2222-2222-2222-222222222222'$$, '42501', null, 'photo_path 는 직접 못 씀');
select lives_ok($$update public.profiles set bio = '안녕' where id = 'f1532222-2222-2222-2222-222222222222'$$, '소개는 그대로 씀');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('avatars', 'f1532222-2222-2222-2222-222222222222/x.jpg', 'f1532222-2222-2222-2222-222222222222')$$, '42501', null, 'avatars 에 직접 못 올림');
select is((select count(*)::int from public.growth_public where user_id = 'f1531111-1111-1111-1111-111111111111'), 0, '나를 차단한 사람의 레벨 줄은 안 보임');
select is((select count(*)::int from public.growth_public where user_id = 'f1532222-2222-2222-2222-222222222222'), 1, '내 줄은 보임');

select set_config('request.jwt.claims', '{"sub":"f1531111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select count(*)::int from public.growth_public where user_id = 'f1532222-2222-2222-2222-222222222222'), 1, '내가 차단한 사람 줄은 보임 (profiles 와 같게)');

select set_config('request.jwt.claims', '{"sub":"f1533333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is((select count(*)::int from public.growth_public where user_id = 'f1531111-1111-1111-1111-111111111111'), 1, '차단 없는 사이는 그대로 보임');

reset role;
set local role anon;
select is((select count(*)::int from public.growth_public where user_id = 'f1531111-1111-1111-1111-111111111111'), 1, '비회원은 그대로 보임');
reset role;
update public.growth_public set shown = false where user_id = 'f1531111-1111-1111-1111-111111111111';
set local role anon;
select is((select count(*)::int from public.growth_public where user_id = 'f1531111-1111-1111-1111-111111111111'), 0, '숨긴 줄은 비회원도 못 봄');
reset role;

select * from finish();
rollback;
