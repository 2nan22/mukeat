-- 큰 데이터와 속도 (101, 전체 QA 97 R33 · R34)

-- 리스트 카드 썸네일 — 리스트마다 최근 p_per 곳을 한 번에. 리스트 수만큼 따로 묻던 것 (R33)
-- security invoker — list_items RLS 그대로(볼 수 있는 리스트만)
create function public.list_thumb_items(p_lists uuid[], p_per int default 40)
returns table (list_id uuid, place_id uuid, cuisine text)
language sql stable security invoker set search_path = '' as $$
  select l.id, i.place_id, i.cuisine
    from unnest(p_lists) as l(id)
   cross join lateral (
     select li.place_id, pl.cuisine, li.added_at
       from public.list_items li
       join public.places pl on pl.id = li.place_id
      where li.list_id = l.id
      order by li.added_at desc, li.place_id
      limit least(greatest(p_per, 1), 40)
   ) i
   order by l.id, i.added_at desc, i.place_id
$$;
revoke execute on function public.list_thumb_items(uuid[], int) from public, anon;
grant execute on function public.list_thumb_items(uuid[], int) to authenticated, service_role;

-- 이미 저장한 곳의 원본 메모 반영 — 한 곳씩 차례로 update 하던 것을 한 번에 (R34)
-- p_items: [{ place_id, prev, memo }] · 내 메모가 prev 그대로일 때만 memo 로(그 사이 고친 메모는 덮지 않는다)
-- security invoker — 사용자는 RLS 로 자기 줄만(다른 p_user 는 0줄). 새벽 새로 고침은 서비스 키로 그 사용자 것만
create function public.fill_imported_notes(p_user uuid, p_items jsonb)
returns int language sql security invoker set search_path = '' as $$
  with x as (
    select (e ->> 'place_id')::uuid as place_id, e ->> 'prev' as prev, left(e ->> 'memo', 300) as memo
      from jsonb_array_elements(p_items) e
  ), done as (
    update public.user_places up
       set note = x.memo
      from x
     where up.user_id = p_user and up.place_id = x.place_id and up.note = x.prev
    returning 1
  )
  select count(*)::int from done
$$;
revoke execute on function public.fill_imported_notes(uuid, jsonb) from public, anon;
grant execute on function public.fill_imported_notes(uuid, jsonb) to authenticated, service_role;
