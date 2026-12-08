-- 가고 싶은 곳 공개 (164, D3) — 켠 사람만 · 팔로워에게 · 프로필 탭에서만. 가게 화면에 모으지 않는다
-- 공개 칸이 아니라 profiles 열 권한(57)에 넣지 않는다 — 본인은 my_wishlist_shown 으로만 읽는다
alter table public.profiles add column wishlist_shown boolean not null default false;

create function public.my_wishlist_shown()
returns boolean
language sql stable security definer set search_path = '' as $$
  select p.wishlist_shown from public.profiles p where p.id = (select auth.uid())
$$;
revoke all on function public.my_wishlist_shown() from public, anon;
grant execute on function public.my_wishlist_shown() to authenticated;

create function public.set_wishlist_shown(p_on boolean)
returns void
language sql volatile security definer set search_path = '' as $$
  update public.profiles set wishlist_shown = coalesce(p_on, false) where id = (select auth.uid())
$$;
revoke all on function public.set_wishlist_shown(boolean) from public, anon;
grant execute on function public.set_wishlist_shown(boolean) to authenticated;

-- 가고 싶은 곳만(평가 전 · 평가한 곳은 어떤 경우에도 안 나감) — 본인, 또는 켠 사람을 팔로우하고 차단 사이가 아닌 사람
-- my_tier 는 보는 사람의 내 장소 등급(없으면 null) — 줄 오른쪽 '나도 저장' · '내 장소에 있음'
create function public.profile_wishlist(p_owner uuid)
returns table (place_id uuid, name text, cuisine text, category_name text, address text, food_kind text, saved_at timestamptz, my_tier text)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id)
  select pl.id, pl.name, pl.cuisine, pl.category_name, pl.address, pl.food_kind, up.saved_at, mine.tier::text
  from public.user_places up
  join public.places pl on pl.id = up.place_id
  left join public.user_places mine on mine.user_id = (select id from me) and mine.place_id = up.place_id
  where up.user_id = p_owner and up.tier = 'want_to_go'
    and (select id from me) is not null
    and (
      p_owner = (select id from me)
      or (
        exists (select 1 from public.profiles o where o.id = p_owner and o.wishlist_shown)
        and exists (select 1 from public.follows f where f.follower_id = (select id from me) and f.followee_id = p_owner)
        and not exists (
          select 1 from public.blocks b
          where (b.blocker_id = (select id from me) and b.blocked_id = p_owner)
             or (b.blocker_id = p_owner and b.blocked_id = (select id from me)))
      )
    )
  order by up.saved_at desc, pl.id
$$;
revoke all on function public.profile_wishlist(uuid) from public, anon;
grant execute on function public.profile_wishlist(uuid) to authenticated;
