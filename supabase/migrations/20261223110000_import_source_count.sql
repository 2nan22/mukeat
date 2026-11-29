-- 설정 첫 화면의 '가져온 원본 N개' — 숫자 하나에 내 장소 · 원본 기록 전부를 읽던 것 (101, 전체 QA 97 R36)
-- security invoker — imported_items RLS 그대로(자기 줄만, 다른 p_user 는 0)
create function public.import_source_count(p_user uuid)
returns int language sql stable security invoker set search_path = '' as $$
  select count(*)::int
    from (select distinct i.source, i.source_list_id from public.imported_items i where i.user_id = p_user) s
$$;
revoke execute on function public.import_source_count(uuid) from public, anon;
grant execute on function public.import_source_count(uuid) to authenticated, service_role;
