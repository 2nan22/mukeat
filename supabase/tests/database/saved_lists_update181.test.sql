-- 181 저장한 리스트는 본 시각 · 지도 · 핀 칸만 고침 — list_id 바꿔 저장 확인 건너뛰기 막음
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select ok(not has_table_privilege('authenticated', 'public.saved_lists', 'UPDATE'), '표 단위 update 없음');
select ok(not has_column_privilege('authenticated', 'public.saved_lists', 'list_id', 'UPDATE'), 'list_id update 없음');
select ok(not has_column_privilege('authenticated', 'public.saved_lists', 'user_id', 'UPDATE'), 'user_id update 없음');
select ok(has_column_privilege('authenticated', 'public.saved_lists', 'last_seen_at', 'UPDATE')
  and has_column_privilege('authenticated', 'public.saved_lists', 'on_map', 'UPDATE')
  and has_column_privilege('authenticated', 'public.saved_lists', 'pin_color', 'UPDATE')
  and has_column_privilege('authenticated', 'public.saved_lists', 'pin_icon', 'UPDATE'), '본 시각 · 지도 · 핀 칸은 고침');

select * from finish();
rollback;
