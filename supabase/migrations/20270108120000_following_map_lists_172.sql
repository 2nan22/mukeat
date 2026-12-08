-- 팔로잉 지도에 팔로잉의 전체 공개 리스트 가게도 (172, Q5 — 빈 화면 '저장과 리스트가 지도에 모여요'가 사실이 되게)
-- 리스트는 전체 공개만 — 링크 · 비공개는 절대 안 나옴 · 서로 차단 사이 제외 · 리스트 줄에는 주인 등급을 싣지 않음(평가는 raters 가 공개 범위대로)
-- 평가한 곳을 먼저 채워 3000곳 상한에서 리스트 가게가 평가를 밀어내지 않게
drop function public.following_map_places();
create function public.following_map_places()
returns table (
  place_id uuid, name text, lat double precision, lng double precision, address text, cuisine text,
  category_name text, available boolean, raters jsonb, my_tier public.tier, food_kind text, lists jsonb
)
language sql stable security definer set search_path = '' as $$
  with rated as (
    select up.place_id,
           jsonb_agg(jsonb_build_object('userId', up.user_id, 'nickname', pr.nickname, 'tier', up.tier)
                     order by public.tier_score(up.tier) desc, up.updated_at desc) as raters
    from public.follows f
    join public.user_places up on up.user_id = f.followee_id
    join public.profiles pr on pr.id = up.user_id
    where f.follower_id = (select auth.uid())
      and up.tier in ('three', 'two', 'one', 'not_recommended')
      and not up.sponsored
      and public.can_view_rating(up.user_id, up.place_id)
    group by up.place_id
  ), listed as (
    select li.place_id,
           jsonb_agg(jsonb_build_object('userId', l.owner_id, 'nickname', pr.nickname, 'listId', l.id, 'listName', l.name)
                     order by l.updated_at desc) as lists
    from public.follows f
    join public.lists l on l.owner_id = f.followee_id and l.visibility = 'public'
    join public.list_items li on li.list_id = l.id
    join public.profiles pr on pr.id = l.owner_id
    where f.follower_id = (select auth.uid())
      and not private.is_blocked((select auth.uid()), l.owner_id)
    group by li.place_id
  ), ids as (
    select place_id from rated union select place_id from listed
  )
  select pl.id, pl.name, pl.lat, pl.lng, pl.address, pl.cuisine, pl.category_name, pl.available,
         coalesce(r.raters, '[]'::jsonb),
         -- 내가 저장했으면 내 등급 (카드에 함께 표시)
         (select mine.tier from public.user_places mine where mine.user_id = (select auth.uid()) and mine.place_id = pl.id),
         pl.food_kind,
         coalesce(ls.lists, '[]'::jsonb)
  from ids
  join public.places pl on pl.id = ids.place_id
  left join rated r on r.place_id = pl.id
  left join listed ls on ls.place_id = pl.id
  order by (r.place_id is null), pl.id
  limit 3000
$$;
revoke execute on function public.following_map_places() from public, anon;
grant execute on function public.following_map_places() to authenticated;
