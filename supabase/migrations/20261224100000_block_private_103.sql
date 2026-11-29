-- 차단당한 쪽이 누가 자기를 차단했는지 직접 알 수 없게 (103, 전체 QA 97 R08)
-- 지금까지: my_block_ids() 가 양쪽을 다 돌려주고, is_blocked(나, 상대) 를 직접 부르면 답이 나와
--          내가 차단한 목록(blocks 직접 읽기)과 빼 보면 나를 차단한 사람이 나왔다
-- 바꿈: 양쪽을 보는 함수는 API 에 드러나지 않는 private 스키마로 옮기고(정책 · 서버 함수만 씀),
--      앱이 부르는 my_block_ids() 는 내가 차단한 사람만. 나를 차단한 사람은 profiles 정책이 거른다

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- 정책이 함수 OID 로 물고 있어 옮겨도 그대로 따라온다 (follows · visit_members 정책)
alter function public.is_blocked(uuid, uuid) set schema private;

-- 나와 서로 차단 사이인 사람들 — 서버 함수 안에서만
create function private.block_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select case when b.blocker_id = (select auth.uid()) then b.blocked_id else b.blocker_id end
  from public.blocks b
  where b.blocker_id = (select auth.uid()) or b.blocked_id = (select auth.uid());
$$;
revoke all on function private.block_ids() from public;
grant execute on function private.block_ids() to authenticated, service_role;

-- 이 사람이 나를 차단했고 나는 차단하지 않았는가 — profiles 정책용
create function private.hidden_from_me(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks b where b.blocker_id = p_user and b.blocked_id = (select auth.uid()))
     and not exists (select 1 from public.blocks b where b.blocker_id = (select auth.uid()) and b.blocked_id = p_user);
$$;
revoke all on function private.hidden_from_me(uuid) from public;
grant execute on function private.hidden_from_me(uuid) to anon, authenticated, service_role;

-- 앱용 — 내가 차단한 사람만
create or replace function public.my_block_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select b.blocked_id from public.blocks b where b.blocker_id = (select auth.uid());
$$;

-- 나를 차단한 사람의 프로필은 없는 계정처럼 — 사람 검색 · 초대 후보 · 프로필 · 팔로워 목록이 여기서 걸러진다
-- 내가 차단한 사람은 보인다(설정의 차단한 사람 목록 · 해제 화면)
drop policy "프로필은 누구나 읽음" on public.profiles;
create policy "프로필은 나를 차단하지 않은 사람 것만 읽음" on public.profiles for select
  using (not private.hidden_from_me(id));

-- 본문에서 옛 이름을 부르던 함수들 — 정의는 그대로, 부르는 이름만 private 로
CREATE OR REPLACE FUNCTION public.can_save_list(p_list uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.lists l
    where l.id = p_list and l.visibility in ('link', 'public')
      and l.owner_id <> (select auth.uid())
      and not private.is_blocked((select auth.uid()), l.owner_id)
  );
$function$

;

CREATE OR REPLACE FUNCTION public.can_view_rating(p_owner uuid, p_place uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.user_places up
    where up.user_id = p_owner and up.place_id = p_place
      and (
        up.user_id = (select auth.uid())
        or (
          not private.is_blocked((select auth.uid()), p_owner)
          and not public.is_rating_hidden(p_owner, p_place)
          and (
            up.visibility = 'public'
            or (up.visibility = 'followers' and exists (
              select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followee_id = p_owner))
          )
        )
      )
  )
$function$

;

CREATE OR REPLACE FUNCTION public.invite_to_meetup(p_meetup uuid, p_user uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid();
begin
  if not exists (select 1 from public.meetups where id = p_meetup and host_id = me and status = 'open' and expires_at > now()) then
    raise exception 'cannot invite' using errcode = '42501';
  end if;
  if p_user = me or not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'bad invitee' using errcode = '22023';
  end if;
  if private.is_blocked(me, p_user) then raise exception 'blocked' using errcode = '42501'; end if;
  if exists (select 1 from public.meetup_members where meetup_id = p_meetup and user_id = p_user) then return; end if;
  insert into public.meetup_invites (meetup_id, user_id) values (p_meetup, p_user) on conflict do nothing;
end;
$function$

;

CREATE OR REPLACE FUNCTION public.is_live_notification(p_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.notifications n
    where n.id = p_id
      and n.actor_id not in (select private.block_ids())
      and (n.kind not in ('comment', 'like') or public.is_viewable_rating(n.owner_id, n.place_id))
      and (n.kind <> 'like' or exists (select 1 from public.rating_likes l where l.user_id = n.actor_id and l.owner_id = n.owner_id and l.place_id = n.place_id))
      and (n.kind <> 'follow' or exists (select 1 from public.follows f where f.follower_id = n.actor_id and f.followee_id = n.user_id))
      and (n.kind <> 'comment' or (n.comment_id is not null and not public.is_comment_hidden(n.comment_id)))
  );
$function$

;

CREATE OR REPLACE FUNCTION public.join_meetup(p_token text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  m public.meetups;
begin
  if me is null then raise exception 'not signed in' using errcode = '28000'; end if;
  select * into m from public.meetups where invite_token = p_token and expires_at > now() and status = 'open' for update;
  if not found then raise exception 'meetup not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.meetup_members where meetup_id = m.id and user_id = me) then return m.id; end if;
  if exists (select 1 from public.meetup_members mm where mm.meetup_id = m.id and private.is_blocked(me, mm.user_id))
    or private.is_blocked(me, m.host_id) then
    raise exception 'blocked' using errcode = '42501';
  end if;
  if (select count(*) from public.meetup_members where meetup_id = m.id) >= m.max_members then
    raise exception 'meetup full' using errcode = 'P0001';
  end if;
  insert into public.meetup_members (meetup_id, user_id) values (m.id, me);
  delete from public.meetup_invites where meetup_id = m.id and user_id = me;
  return m.id;
end;
$function$

;

CREATE OR REPLACE FUNCTION public.list_meta(p_list uuid)
 RETURNS TABLE(owner_id uuid, saves integer, saved boolean, mine boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select l.owner_id,
         (select count(*)::int from public.saved_lists s where s.list_id = l.id),
         exists (select 1 from public.saved_lists s where s.list_id = l.id and s.user_id = (select auth.uid())),
         l.owner_id = (select auth.uid())
  from public.lists l
  where l.id = p_list
    and (l.owner_id = (select auth.uid())
         or (l.visibility in ('link', 'public') and not private.is_blocked((select auth.uid()), l.owner_id)))
$function$

;

CREATE OR REPLACE FUNCTION public.my_recap_companions(p_year integer)
 RETURNS TABLE(user_id uuid, name text, visits integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with mine as (
    select v.id, v.created_by
    from public.visits v
    where coalesce(v.visited_on, (v.created_at at time zone 'Asia/Seoul')::date) between make_date(p_year, 1, 1) and make_date(p_year, 12, 31)
      and (v.created_by = (select auth.uid())
        or exists (select 1 from public.visit_members m where m.visit_id = v.id and m.user_id = (select auth.uid()) and m.status = 'accepted'))
  ), people as (
    -- 함께 태그된 사람(수락) · 내가 적은 이름 메모
    select m.visit_id, m.user_id, case when m.user_id is null then btrim(m.guest_name) end as guest
    from mine x join public.visit_members m on m.visit_id = x.id
    where m.status = 'accepted' and (m.user_id is null or m.user_id <> (select auth.uid()))
      and (m.user_id is not null or x.created_by = (select auth.uid()))
    union
    -- 남이 만든 방문이면 만든 사람도 함께 간 사람
    select x.id, x.created_by, null from mine x where x.created_by <> (select auth.uid())
  )
  select p.user_id, coalesce(pr.nickname, p.guest) as name, count(distinct p.visit_id)::int as visits
  from people p
  left join public.profiles pr on pr.id = p.user_id
  where p.user_id is null or p.user_id not in (select private.block_ids())
  group by p.user_id, coalesce(pr.nickname, p.guest)
  having coalesce(pr.nickname, p.guest) is not null
  order by visits desc, name
  limit 3
$function$

;

CREATE OR REPLACE FUNCTION public.my_saved_lists()
 RETURNS TABLE(id uuid, name text, owner_nickname text, count integer, new_count integer, updated_at timestamp with time zone, cuisines text[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select l.id, l.name, pr.nickname,
         (select count(*)::int from public.list_items li where li.list_id = l.id),
         (select count(*)::int from public.list_items li where li.list_id = l.id and li.added_at > s.last_seen_at),
         greatest(l.updated_at, coalesce((select max(li.added_at) from public.list_items li where li.list_id = l.id), l.updated_at)),
         array(select pl.cuisine from public.list_items li join public.places pl on pl.id = li.place_id
               where li.list_id = l.id group by pl.cuisine order by count(*) desc limit 2)
  from public.saved_lists s
  join public.lists l on l.id = s.list_id
  join public.profiles pr on pr.id = l.owner_id
  where s.user_id = (select auth.uid())
    and l.visibility in ('link', 'public')
    and not private.is_blocked((select auth.uid()), l.owner_id)
  order by 6 desc
$function$

;

CREATE OR REPLACE FUNCTION public.popular_public_lists(p_limit integer DEFAULT 4, p_offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, name text, owner_nickname text, count integer, points jsonb, saves integer, recent_saves integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with ranked as (
    select l.id, l.name, l.owner_id, l.updated_at,
           (select count(*)::int from public.saved_lists s where s.list_id = l.id) as saves,
           (select count(*)::int from public.saved_lists s where s.list_id = l.id and s.saved_at > now() - interval '30 days') as recent_saves
    from public.lists l
    where l.visibility = 'public' and l.owner_id <> coalesce((select auth.uid()), '00000000-0000-0000-0000-000000000000')
      and not private.is_blocked((select auth.uid()), l.owner_id)
      and exists (select 1 from public.list_items li where li.list_id = l.id)
    order by recent_saves desc, saves desc, l.updated_at desc, l.id
    limit greatest(least(p_limit, 40), 0) offset greatest(p_offset, 0)
  )
  select r.id, r.name, pr.nickname,
         (select count(*)::int from public.list_items li where li.list_id = r.id),
         coalesce((
           select jsonb_agg(jsonb_build_object('placeId', pl.id, 'cuisine', pl.cuisine, 'lat', pl.lat, 'lng', pl.lng,
                    'tier', case when up.tier in ('three', 'two', 'one', 'not_recommended')
                                  and public.can_view_rating(up.user_id, up.place_id) then up.tier end))
           from (select place_id from public.list_items where list_id = r.id order by added_at desc limit 12) li
           join public.places pl on pl.id = li.place_id
           left join public.user_places up on up.user_id = r.owner_id and up.place_id = li.place_id
         ), '[]'::jsonb),
         r.saves, r.recent_saves
  from ranked r
  join public.profiles pr on pr.id = r.owner_id
  order by r.recent_saves desc, r.saves desc, r.updated_at desc, r.id
$function$

;

CREATE OR REPLACE FUNCTION public.profile_lists(p_owner uuid)
 RETURNS TABLE(id uuid, name text, count integer, updated_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select l.id, l.name, (select count(*)::int from public.list_items li where li.list_id = l.id), l.updated_at
  from public.lists l
  where l.owner_id = p_owner and l.visibility = 'public' and not private.is_blocked((select auth.uid()), p_owner)
  order by l.updated_at desc
$function$

;

CREATE OR REPLACE FUNCTION public.public_list(p_list_id uuid)
 RETURNS TABLE(list_name text, description text, visibility list_visibility, owner_nickname text, place_id uuid, name text, lat double precision, lng double precision, address text, cuisine text, category_name text, tier tier, added_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select l.name, l.description, l.visibility, pr.nickname,
         pl.id, pl.name, pl.lat, pl.lng, pl.address, pl.cuisine, pl.category_name,
         case when up.tier in ('three', 'two', 'one', 'not_recommended') and not up.sponsored and public.can_view_rating(up.user_id, up.place_id) then up.tier end,
         li.added_at
  from public.lists l
  join public.profiles pr on pr.id = l.owner_id
  left join public.list_items li on li.list_id = l.id
  left join public.places pl on pl.id = li.place_id
  left join public.user_places up on up.user_id = l.owner_id and up.place_id = li.place_id
  where l.id = p_list_id and l.visibility in ('link', 'public')
    and not private.is_blocked((select auth.uid()), l.owner_id)
  order by li.added_at desc nulls last
$function$

;

CREATE OR REPLACE FUNCTION public.rating_comments_of(p_owner uuid, p_place uuid)
 RETURNS TABLE(id uuid, author_id uuid, nickname text, body text, created_at timestamp with time zone, mine boolean, can_delete boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select c.id, c.author_id, pr.nickname, c.body, c.created_at,
         c.author_id = (select auth.uid()),
         c.author_id = (select auth.uid()) or c.owner_id = (select auth.uid())
  from public.rating_comments c
  join public.profiles pr on pr.id = c.author_id
  where c.owner_id = p_owner and c.place_id = p_place
    and public.is_viewable_rating(p_owner, p_place)
    and c.author_id not in (select private.block_ids())
    and not public.is_comment_hidden(c.id)
  order by c.created_at
  limit 300
$function$

;

CREATE OR REPLACE FUNCTION public.rating_reactions(p_owners uuid[], p_places uuid[])
 RETURNS TABLE(owner_id uuid, place_id uuid, likes integer, liked boolean, comments integer, preview jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with k as (
    select o, p from unnest(p_owners[1:200], p_places[1:200]) as k(o, p)
    where public.is_viewable_rating(o, p)
  ),
  c as (
    select cm.*, pr.nickname
    from k
    join public.rating_comments cm on cm.owner_id = k.o and cm.place_id = k.p
    join public.profiles pr on pr.id = cm.author_id
    where cm.author_id not in (select private.block_ids())
      and not public.is_comment_hidden(cm.id)
  )
  select k.o, k.p,
         (select count(*)::int from public.rating_likes l where l.owner_id = k.o and l.place_id = k.p),
         exists (select 1 from public.rating_likes l where l.owner_id = k.o and l.place_id = k.p and l.user_id = (select auth.uid())),
         (select count(*)::int from c where c.owner_id = k.o and c.place_id = k.p),
         -- 최근 2개를 오래된 순으로
         coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'authorId', x.author_id, 'nickname', x.nickname, 'body', x.body) order by x.created_at)
                   from (select * from c where c.owner_id = k.o and c.place_id = k.p order by c.created_at desc limit 2) x), '[]'::jsonb)
  from k
$function$

;

CREATE OR REPLACE FUNCTION public.recent_public_lists(p_limit integer DEFAULT 6)
 RETURNS TABLE(id uuid, name text, owner_nickname text, count integer, points jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select l.id, l.name, pr.nickname,
         (select count(*)::int from public.list_items li where li.list_id = l.id),
         coalesce((
           select jsonb_agg(jsonb_build_object('placeId', pl.id, 'cuisine', pl.cuisine, 'lat', pl.lat, 'lng', pl.lng,
                    'tier', case when up.tier in ('three', 'two', 'one', 'not_recommended')
                                  and public.can_view_rating(up.user_id, up.place_id) then up.tier end))
           from (select place_id from public.list_items where list_id = l.id order by added_at desc limit 12) li
           join public.places pl on pl.id = li.place_id
           left join public.user_places up on up.user_id = l.owner_id and up.place_id = li.place_id
         ), '[]'::jsonb)
  from public.lists l
  join public.profiles pr on pr.id = l.owner_id
  where l.visibility = 'public' and l.owner_id <> coalesce((select auth.uid()), '00000000-0000-0000-0000-000000000000')
    and not private.is_blocked((select auth.uid()), l.owner_id)
  order by l.updated_at desc
  limit least(p_limit, 20)
$function$

;

