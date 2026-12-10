-- 180 팔로잉의 리스트 숫자 · 겹침 (177 F9 · D5)
-- 숫자: 이레 안 담긴 곳 전부 › 공개 뒤 직접 담은 곳(list_items.news, 176 리스트 소식과 같은 기준)만
--      방금 만든 리스트 전체 · 가져오기 · 새벽 새로 고침으로 들어온 곳을 '새로 담긴 곳'으로 세던 것
-- 겹침: 내가 저장한 리스트는 '내 리스트'(저장함, 본 뒤 새로 담긴 곳)에 있으니 여기서 뺌
-- 돌려주는 칸은 그대로 (코드 · 마이그레이션 순서 상관없음)
create or replace function public.following_public_lists(p_limit int default 6)
returns table (id uuid, name text, owner_id uuid, owner_nickname text, count int, points jsonb, fresh int, liked_following int, liked_faces uuid[])
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select l.id, l.name, l.owner_id, l.updated_at,
           (select count(*)::int from public.list_items li where li.list_id = l.id and li.news and li.added_at > l.published_at and li.added_at > now() - interval '7 days') as fresh
    from public.lists l
    join public.follows f on f.followee_id = l.owner_id and f.follower_id = (select auth.uid())
    where l.visibility = 'public'
      and not private.is_blocked((select auth.uid()), l.owner_id)
      and exists (select 1 from public.list_items li where li.list_id = l.id)
      and not private.list_unrecommended(l.id, l.owner_id)
      and not exists (select 1 from public.saved_lists s where s.list_id = l.id and s.user_id = (select auth.uid()))
    order by (select count(*) from public.list_items li where li.list_id = l.id and li.news and li.added_at > l.published_at and li.added_at > now() - interval '7 days') > 0 desc,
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
         r.fresh,
         (select count(*)::int from public.list_reactions lr
          join public.follows f on f.followee_id = lr.user_id and f.follower_id = (select auth.uid())
          where lr.list_id = r.id and lr.kind = 'like'),
         coalesce((select array_agg(x.user_id order by x.created_at desc) from (
           select lr.user_id, lr.created_at from public.list_reactions lr
           join public.follows f on f.followee_id = lr.user_id and f.follower_id = (select auth.uid())
           where lr.list_id = r.id and lr.kind = 'like'
           order by lr.created_at desc limit 3) x), '{}')
  from ranked r
  join public.profiles pr on pr.id = r.owner_id
  order by r.fresh > 0 desc, r.updated_at desc, r.id
$$;
