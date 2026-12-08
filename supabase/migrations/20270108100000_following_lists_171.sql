-- 홈 '팔로잉의 리스트' — 팔로우하는 사람의 전체 공개 리스트, 이레 안 새로 담긴 곳이 있는 리스트 먼저
-- 모양은 popular_public_lists 와 같게(점 12개) + fresh(이레 안 담긴 곳 수)
create function public.following_public_lists(p_limit int default 6)
returns table (id uuid, name text, owner_id uuid, owner_nickname text, count int, points jsonb, fresh int)
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select l.id, l.name, l.owner_id, l.updated_at,
           (select count(*)::int from public.list_items li where li.list_id = l.id and li.added_at > now() - interval '7 days') as fresh
    from public.lists l
    join public.follows f on f.followee_id = l.owner_id and f.follower_id = (select auth.uid())
    where l.visibility = 'public'
      and not private.is_blocked((select auth.uid()), l.owner_id)
      and exists (select 1 from public.list_items li where li.list_id = l.id)
    order by (select count(*) from public.list_items li where li.list_id = l.id and li.added_at > now() - interval '7 days') > 0 desc,
             l.updated_at desc, l.id
    limit greatest(least(p_limit, 20), 0)
  )
  select r.id, r.name, r.owner_id, pr.nickname,
         (select count(*)::int from public.list_items li where li.list_id = r.id),
         coalesce((
           select jsonb_agg(jsonb_build_object('placeId', pl.id, 'cuisine', pl.cuisine, 'lat', pl.lat, 'lng', pl.lng,
                    'tier', case when up.tier in ('three', 'two', 'one', 'not_recommended')
                                  and public.can_view_rating(up.user_id, up.place_id) then up.tier end))
           from (select place_id from public.list_items where list_id = r.id order by added_at desc limit 12) li
           join public.places pl on pl.id = li.place_id
           left join public.user_places up on up.user_id = r.owner_id and up.place_id = li.place_id
         ), '[]'::jsonb),
         r.fresh
  from ranked r
  join public.profiles pr on pr.id = r.owner_id
  order by r.fresh > 0 desc, r.updated_at desc, r.id
$$;
revoke execute on function public.following_public_lists(int) from public, anon;
grant execute on function public.following_public_lists(int) to authenticated;
