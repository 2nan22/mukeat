-- 180 공유 리스트 주인을 내가 차단했나 — 차단한 내 쪽에만 '차단한 사람의 리스트예요'로 알린다 (177 F7)
-- 나를 차단한 쪽은 답하지 않음(내가 한 차단만 봄) · 링크 · 전체 공개 리스트만 (비공개 리스트가 있는지 드러내지 않게)
create function public.list_blocked_by_me(p_list uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lists l
    join public.blocks b on b.blocker_id = (select auth.uid()) and b.blocked_id = l.owner_id
    where l.id = p_list and l.visibility in ('link', 'public')
  );
$$;
revoke all on function public.list_blocked_by_me(uuid) from public, anon;
grant execute on function public.list_blocked_by_me(uuid) to authenticated;
