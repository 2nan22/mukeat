-- 새벽 폐업 확인이 읽을 네이버 리스트 고르기 (105, 전체 QA 97 R37)
-- 지금까지: 모든 사용자의 네이버 원본 기록(imported_items)을 REST 로 통째로 읽어(2만 줄에서 멈춤) 앱에서 무작위로 골랐다
-- 바꿈: DB 가 리스트 id 만 추려 무작위로 p_limit 개. 색인으로 리스트 id 만 훑는다
-- import_sources 를 쓰지 않는 까닭: 기록이 없는 예전 원본은 방식(그냥 저장 · 등급)을 짐작하지 않기로 했고(25-2),
--   기록이 없다는 것으로 '처음 새로 고칠 때 등급 묻기' 화면이 뜬다. 예전 원본을 import_sources 에 채우면 그 규칙이 깨진다
create index imported_items_source_list_idx on public.imported_items (source, source_list_id);

create function public.closure_naver_lists(p_limit int)
returns setof text language sql volatile security definer set search_path = '' as $$
  select s.source_list_id
    from (select distinct i.source_list_id from public.imported_items i where i.source = 'naver') s
   order by random()
   limit least(greatest(p_limit, 0), 50)
$$;
revoke all on function public.closure_naver_lists(int) from public, anon, authenticated;
grant execute on function public.closure_naver_lists(int) to service_role;
