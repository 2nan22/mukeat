-- 저장한 리스트 썸네일 — 리스트마다 최근 담긴 곳 40개(list_thumb_items 와 같은 모양)
-- 링크 공개 리스트는 list_items 를 직접 못 읽어서 security definer · 내가 저장했고 지금 볼 수 있는 리스트만(my_saved_lists 와 같은 거르기)
create function public.saved_list_thumb_items(p_lists uuid[], p_per int default 40)
returns table (list_id uuid, place_id uuid, cuisine text)
language sql stable security definer set search_path = '' as $$
  select l.id, i.place_id, i.cuisine
    from public.saved_lists s
    join public.lists l on l.id = s.list_id
   cross join lateral (
     select li.place_id, pl.cuisine, li.added_at
       from public.list_items li
       join public.places pl on pl.id = li.place_id
      where li.list_id = l.id
      order by li.added_at desc, li.place_id
      limit least(greatest(p_per, 1), 40)
   ) i
   where s.user_id = (select auth.uid())
     and s.list_id = any (p_lists)
     and l.visibility in ('link', 'public')
     and not private.is_blocked((select auth.uid()), l.owner_id)
   order by l.id, i.added_at desc, i.place_id
$$;
revoke execute on function public.saved_list_thumb_items(uuid[], int) from public, anon;
grant execute on function public.saved_list_thumb_items(uuid[], int) to authenticated;
