-- 전체 QA 97 R09 · R12 (150) — 가입 단계 · 약관 칸과 가져온 원본 기록은 사용자 키로 못 씀
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values ('f1501111-1111-1111-1111-111111111111', 's150@test.local');
insert into public.import_sources (user_id, source, source_list_id, mode, fail_count, last_synced_at)
  values ('f1501111-1111-1111-1111-111111111111', 'naver', 's150-L1', 'plain', 5, now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1501111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select throws_ok($$update public.profiles set nickname_set_at = now() where id = 'f1501111-1111-1111-1111-111111111111'$$, '42501', null, '닉네임 정한 때는 직접 못 씀');
select throws_ok($$update public.profiles set terms_version = 'x', terms_agreed_at = now() where id = 'f1501111-1111-1111-1111-111111111111'$$, '42501', null, '약관 칸은 직접 못 씀');
select lives_ok($$update public.profiles set bio = '안녕', push_off = '{comment}' where id = 'f1501111-1111-1111-1111-111111111111'$$, '소개 · 알림 끄기는 그대로 씀');
select throws_ok($$update public.import_sources set fail_count = 0, last_synced_at = null where user_id = 'f1501111-1111-1111-1111-111111111111'$$, '42501', null, '원본 기록 상태 칸은 직접 못 고침');
select throws_ok($$insert into public.import_sources (user_id, source, source_list_id, mode) values ('f1501111-1111-1111-1111-111111111111', 'naver', 's150-L2', 'plain')$$, '42501', null, '원본 기록은 직접 못 넣음');
select is((select count(*)::int from public.import_sources where user_id = 'f1501111-1111-1111-1111-111111111111'), 1, '내 원본 기록은 읽힘');
select lives_ok($$delete from public.import_sources where user_id = 'f1501111-1111-1111-1111-111111111111' and source_list_id = 's150-L1'$$, '내 원본 기록은 지움');
reset role;
select is((select count(*)::int from public.import_sources where user_id = 'f1501111-1111-1111-1111-111111111111'), 0, '지운 줄은 없어짐');

select * from finish();
rollback;
