-- 181 저장한 리스트를 내 지도에 · 181-2 핀 모양 고르기
-- 모양 이름은 src/domain/pinIcon.ts PIN_ICONS 와 같다 — 하나를 바꾸면 둘 다

-- 리스트 핀 모양 — 없으면 숫자 · 점(모양 없음). 주인이 고르고 /l · 저장한 사람의 시작 모양으로 보임
alter table public.lists add column icon text
  check (icon is null or icon = any (array['star', 'heart', 'rice', 'soup', 'noodle', 'coffee', 'wine', 'beer', 'bread', 'cake', 'meat', 'fish', 'pizza', 'home', 'work', 'travel', 'night']));
grant select (icon) on public.lists to anon, authenticated;
grant insert (icon), update (icon) on public.lists to authenticated;

-- 저장한 리스트 — 지도에 보일지 · 내가 고친 핀(나만). pin_icon null 은 주인 모양을 따름, none 은 내가 고른 '모양 없음'
alter table public.saved_lists
  add column on_map boolean not null default true,
  add column pin_color text check (pin_color is null or pin_color = any (array['green', 'teal', 'blue', 'navy', 'indigo', 'purple', 'olive', 'brown'])),
  add column pin_icon text
    check (pin_icon is null or pin_icon = any (array['none', 'star', 'heart', 'rice', 'soup', 'noodle', 'coffee', 'wine', 'beer', 'bread', 'cake', 'meat', 'fish', 'pizza', 'home', 'work', 'travel', 'night']));

-- 등급 핀 설정 — 나만 봄. tier: number | spoon · want_color · want_icon · unrated_icon (없으면 기본)
alter table public.profiles add column pin_style jsonb not null default '{}'::jsonb
  check (
    jsonb_typeof(pin_style) = 'object'
    and (pin_style - array['tier', 'want_color', 'want_icon', 'unrated_icon']) = '{}'::jsonb
    and coalesce(pin_style ->> 'tier', 'number') in ('number', 'spoon')
    and coalesce(pin_style ->> 'want_color', 'green') = any (array['green', 'teal', 'blue', 'navy', 'indigo', 'purple', 'olive', 'brown'])
    and coalesce(pin_style ->> 'want_icon', 'star') = any (array['star', 'heart', 'rice', 'soup', 'noodle', 'coffee', 'wine', 'beer', 'bread', 'cake', 'meat', 'fish', 'pizza', 'home', 'work', 'travel', 'night'])
    and coalesce(pin_style ->> 'unrated_icon', 'star') = any (array['star', 'heart', 'rice', 'soup', 'noodle', 'coffee', 'wine', 'beer', 'bread', 'cake', 'meat', 'fish', 'pizza', 'home', 'work', 'travel', 'night'])
  );

create function public.my_pin_style() returns jsonb
language sql stable security definer set search_path = '' as $$
  select p.pin_style from public.profiles p where p.id = (select auth.uid())
$$;
revoke all on function public.my_pin_style() from public, anon;
grant execute on function public.my_pin_style() to authenticated;

-- 통째로 바꿈 — 칸 검사는 위 check 가 맡음
create function public.set_pin_style(p_style jsonb) returns void
language sql security definer set search_path = '' as $$
  update public.profiles set pin_style = coalesce(p_style, '{}'::jsonb) where id = (select auth.uid())
$$;
revoke all on function public.set_pin_style(jsonb) from public, anon;
grant execute on function public.set_pin_style(jsonb) to authenticated;

-- 내가 저장한 리스트 — 지도에 보일지 · 내 핀 · 주인 모양을 더함 (돌려주는 칸이 늘어 다시 만든다)
drop function public.my_saved_lists();
create function public.my_saved_lists()
returns table (id uuid, name text, owner_nickname text, count int, new_count int, updated_at timestamptz, cuisines text[],
               on_map boolean, pin_color text, pin_icon text, owner_icon text)
language sql stable security definer set search_path = '' as $$
  select l.id, l.name, pr.nickname,
         (select count(*)::int from public.list_items li where li.list_id = l.id),
         (select count(*)::int from public.list_items li where li.list_id = l.id and li.added_at > s.last_seen_at),
         greatest(l.updated_at, coalesce((select max(li.added_at) from public.list_items li where li.list_id = l.id), l.updated_at)),
         array(select pl.cuisine from public.list_items li join public.places pl on pl.id = li.place_id
               where li.list_id = l.id group by pl.cuisine order by count(*) desc limit 2),
         s.on_map, s.pin_color, s.pin_icon, l.icon
  from public.saved_lists s
  join public.lists l on l.id = s.list_id
  join public.profiles pr on pr.id = l.owner_id
  where s.user_id = (select auth.uid())
    and l.visibility in ('link', 'public')
    and not private.is_blocked((select auth.uid()), l.owner_id)
  order by 6 desc
$$;
revoke execute on function public.my_saved_lists() from public, anon;
grant execute on function public.my_saved_lists() to authenticated;

-- 볼 수 없게 된 저장한 리스트 — id 만. 이름 · 바뀐 때는 돌려주지 않는다(비공개 전환과 차단을 가르지 못하게)
create function public.my_hidden_saved_lists() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select s.list_id
  from public.saved_lists s
  join public.lists l on l.id = s.list_id
  where s.user_id = (select auth.uid())
    and (l.visibility not in ('link', 'public') or private.is_blocked((select auth.uid()), l.owner_id))
  order by s.saved_at desc, s.list_id
$$;
revoke all on function public.my_hidden_saved_lists() from public, anon;
grant execute on function public.my_hidden_saved_lists() to authenticated;

-- 저장한 리스트의 가게 — 지금 볼 수 있는 리스트만(my_saved_lists 와 같은 거르기). 주인 등급 · 메모는 싣지 않는다
create function public.saved_list_places()
returns table (list_id uuid, place_id uuid, name text, lat double precision, lng double precision, address text,
               cuisine text, food_kind text, category_name text, available boolean, added_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select li.list_id, pl.id, pl.name, pl.lat, pl.lng, pl.address, pl.cuisine, pl.food_kind, pl.category_name, pl.available, li.added_at
  from public.saved_lists s
  join public.lists l on l.id = s.list_id
  join public.list_items li on li.list_id = l.id
  join public.places pl on pl.id = li.place_id
  where s.user_id = (select auth.uid())
    and l.visibility in ('link', 'public')
    and not private.is_blocked((select auth.uid()), l.owner_id)
  order by li.list_id, li.added_at desc, pl.id
$$;
revoke all on function public.saved_list_places() from public, anon;
grant execute on function public.saved_list_places() to authenticated;

-- 리스트 하나의 정보에 주인 핀(색 · 모양)을 더함 — /l 지도 미리보기 (돌려주는 칸이 늘어 다시 만든다)
drop function public.list_meta(uuid);
create function public.list_meta(p_list uuid)
returns table (owner_id uuid, saves int, saved boolean, mine boolean, color text, icon text)
language sql stable security definer set search_path = '' as $$
  select l.owner_id,
         (select count(*)::int from public.saved_lists s where s.list_id = l.id),
         exists (select 1 from public.saved_lists s where s.list_id = l.id and s.user_id = (select auth.uid())),
         l.owner_id = (select auth.uid()),
         l.color, l.icon
  from public.lists l
  where l.id = p_list
    and (l.owner_id = (select auth.uid())
         or (l.visibility in ('link', 'public') and not private.is_blocked((select auth.uid()), l.owner_id)))
$$;
grant execute on function public.list_meta(uuid) to anon, authenticated;
