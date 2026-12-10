-- 프로필 리스트 탭 먼저 (183, 177 결정 Q12) — 리스트 줄에 썸네일 · 저장 수 · 팔로잉 좋아요를 한 번에
-- saves: /l 머리와 같은 값(누구에게나 보이는 숫자) · following_likes · faces: 내가 팔로우하는 사람 중 좋아한 사람(차단 제외, 최대 3명)
-- items: 썸네일용 최근 담긴 12곳(장소 · 업종) · 칸이 늘어 다시 만든다 — 옛 코드는 앞 칸만 읽어 그대로 동작
drop function public.profile_lists(uuid);
create function public.profile_lists(p_owner uuid)
returns table (id uuid, name text, count int, updated_at timestamptz, saves int, following_likes int, faces uuid[], items jsonb)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id),
  liked as (
    select r.list_id, r.user_id, r.created_at
    from public.list_reactions r
    join public.lists l on l.id = r.list_id
    join public.follows f on f.followee_id = r.user_id and f.follower_id = (select id from me)
    where l.owner_id = p_owner and r.kind = 'like' and (select id from me) is not null and (select id from me) <> p_owner
      and r.user_id not in (select private.block_ids())
  )
  select l.id, l.name,
         (select count(*)::int from public.list_items li where li.list_id = l.id),
         l.updated_at,
         (select count(*)::int from public.saved_lists s where s.list_id = l.id),
         (select count(*)::int from liked k where k.list_id = l.id),
         coalesce((select array_agg(x.user_id order by x.created_at desc)
                   from (select k.user_id, k.created_at from liked k where k.list_id = l.id order by k.created_at desc limit 3) x), '{}'),
         coalesce((select jsonb_agg(jsonb_build_object('place_id', i.place_id, 'cuisine', i.cuisine) order by i.added_at desc, i.place_id)
                   from (select li.place_id, pl.cuisine, li.added_at from public.list_items li join public.places pl on pl.id = li.place_id
                         where li.list_id = l.id order by li.added_at desc, li.place_id limit 12) i), '[]')
  from public.lists l
  where l.owner_id = p_owner and l.visibility = 'public' and not private.is_blocked((select id from me), p_owner)
  order by l.updated_at desc
$$;
revoke all on function public.profile_lists(uuid) from public;
grant execute on function public.profile_lists(uuid) to anon, authenticated;
