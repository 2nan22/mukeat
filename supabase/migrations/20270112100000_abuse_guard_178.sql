-- 178 악용 막기 (177 S01 · I10 · S02 · S04 · S05) — 코드보다 먼저. 권한 거두기는 코드 뒤 20270112100100
-- 이 파일만 들어가고 옛 코드가 돌아도 그대로 동작한다(새 함수 · 트리거 · 같은 시그니처 바꿈뿐)

-- S01 리스트 시각은 사용자가 정하지 못하게 — 만든 때 · 처음 공개 시각은 그대로, 고친 때는 지금을 넘지 못함
-- 서버(서비스 키) · 다른 트리거(security definer, 소유자 권한)가 쓰는 값은 건드리지 않는다
create function public.guard_list_times() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
    new.published_at := null;
  else
    new.created_at := old.created_at;
    new.published_at := old.published_at;
    new.updated_at := least(coalesce(new.updated_at, now()), now());
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_list_times() from public, anon, authenticated;
-- 이름 순서로 lists_publish 앞에서 돈다 — 공개로 바꾸는 순간의 published_at 은 lists_publish 가 정함
create trigger lists_guard_times before insert or update on public.lists for each row execute function public.guard_list_times();

create function public.guard_list_item_time() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.added_at := least(coalesce(new.added_at, now()), now());
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_list_item_time() from public, anon, authenticated;
create trigger list_items_guard_time before insert on public.list_items for each row execute function public.guard_list_item_time();

-- 이미 미래로 들어간 값은 지금으로
update public.lists set published_at = now() where published_at > now();
update public.lists set updated_at = now() where updated_at > now();
update public.list_items set added_at = now() where added_at > now();

-- 새 계정 조건 한 곳 — 가입 7일 · 평가 5곳을 넘긴 사람 (166 place_ratings 와 같은 글)
create function private.settled_rater(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles pr where pr.id = p_user and pr.created_at <= now() - interval '7 days')
     and (select count(*) from (select 1 from public.user_places x
                                where x.user_id = p_user and x.tier in ('three', 'two', 'one', 'not_recommended')
                                limit 5) k) = 5
$$;
revoke all on function private.settled_rater(uuid) from public, anon, authenticated;

-- I10 · S02 뭐 먹지 — 팔로우하지 않은 새 계정 평가는 추천 이유 · 점수에서 뺀다 (결정 Q7)
create or replace function public.eat_candidates(p_lat double precision, p_lng double precision, p_radius_m double precision default 1000)
returns table(place_id uuid, name text, lat double precision, lng double precision, address text, cuisine text, category_name text, my_tier public.tier, raters jsonb)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id),
  near as (
    select pl.* from public.places pl
    where pl.available
      and pl.lat between p_lat - least(p_radius_m, 10000) / 111000 and p_lat + least(p_radius_m, 10000) / 111000
      and pl.lng between p_lng - least(p_radius_m, 10000) / 88000 and p_lng + least(p_radius_m, 10000) / 88000
  ),
  seen as (
    select up.place_id, up.user_id, up.tier
    from public.user_places up join near on near.id = up.place_id
    where up.user_id <> (select id from me)
      and up.tier in ('three', 'two') and not up.sponsored
      and public.can_view_rating(up.user_id, up.place_id)
  ),
  -- 새 계정 조건 — 사람마다 한 번
  trusted as materialized (
    select u.user_id from (select distinct s.user_id from seen s) u
    where exists (select 1 from public.follows f where f.follower_id = (select id from me) and f.followee_id = u.user_id)
       or private.settled_rater(u.user_id)
  ),
  others as (
    select s.* from seen s where s.user_id in (select t.user_id from trusted t)
  ),
  sims as materialized (
    select theirs.user_id,
           count(*)::int as overlap,
           avg(1 - abs(public.tier_score(mine.tier) - public.tier_score(theirs.tier)) / 3.0) as similarity
    from public.user_places mine
    join public.user_places theirs on theirs.place_id = mine.place_id
    where mine.user_id = (select id from me)
      and theirs.user_id in (select t.user_id from trusted t)
      and mine.tier in ('three', 'two', 'one', 'not_recommended') and not mine.sponsored
      and theirs.tier in ('three', 'two', 'one', 'not_recommended') and not theirs.sponsored
      and public.can_view_rating(theirs.user_id, theirs.place_id)
    group by theirs.user_id
  )
  select near.id, near.name, near.lat, near.lng, near.address, near.cuisine, near.category_name,
         mine.tier,
         coalesce((
           select jsonb_agg(jsonb_build_object(
             'userId', o.user_id, 'nickname', pr.nickname, 'tier', o.tier,
             'followed', exists (select 1 from public.follows f where f.follower_id = (select id from me) and f.followee_id = o.user_id),
             'overlap', coalesce(s.overlap, 0), 'similarity', s.similarity))
           from others o join public.profiles pr on pr.id = o.user_id left join sims s on s.user_id = o.user_id
           where o.place_id = near.id
         ), '[]'::jsonb)
  from near
  left join public.user_places mine on mine.place_id = near.id and mine.user_id = (select id from me)
  where (mine.tier is null or mine.tier not in ('not_recommended', 'one'))
    and (mine.tier in ('want_to_go', 'three', 'two') or exists (select 1 from others o where o.place_id = near.id))
  limit 400
$$;

-- I10 많이 저장된 리스트 — 새 계정의 저장은 순위 · 화면 숫자에서 뺀다 (결정 Q7)
create or replace function public.popular_public_lists(p_limit integer default 4, p_offset integer default 0)
returns table(id uuid, name text, owner_nickname text, count integer, points jsonb, saves integer, recent_saves integer)
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select l.id, l.name, l.owner_id, l.updated_at,
           (select count(*)::int from public.saved_lists s where s.list_id = l.id and private.settled_rater(s.user_id)) as saves,
           (select count(*)::int from public.saved_lists s
            where s.list_id = l.id and s.saved_at > now() - interval '30 days' and private.settled_rater(s.user_id)) as recent_saves
    from public.lists l
    where l.visibility = 'public' and l.owner_id <> coalesce((select auth.uid()), '00000000-0000-0000-0000-000000000000')
      and not private.is_blocked((select auth.uid()), l.owner_id)
      and exists (select 1 from public.list_items li where li.list_id = l.id)
      and not private.list_unrecommended(l.id, l.owner_id)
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
$$;

-- S04 차단하면 서로의 리스트에 단 좋아요 · 별로예요도 지운다 (saved_lists 와 같은 꼴)
create or replace function public.after_block() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows
    where (follower_id = new.blocker_id and followee_id = new.blocked_id) or (follower_id = new.blocked_id and followee_id = new.blocker_id);
  delete from public.meetup_invites mi using public.meetups m
    where mi.meetup_id = m.id
      and ((m.host_id = new.blocker_id and mi.user_id = new.blocked_id) or (m.host_id = new.blocked_id and mi.user_id = new.blocker_id));
  delete from public.visit_members vm using public.visits v
    where vm.visit_id = v.id and vm.status = 'invited'
      and ((v.created_by = new.blocker_id and vm.user_id = new.blocked_id) or (v.created_by = new.blocked_id and vm.user_id = new.blocker_id));
  delete from public.saved_lists s using public.lists l
    where s.list_id = l.id
      and ((s.user_id = new.blocker_id and l.owner_id = new.blocked_id) or (s.user_id = new.blocked_id and l.owner_id = new.blocker_id));
  delete from public.list_reactions r using public.lists l
    where r.list_id = l.id
      and ((r.user_id = new.blocker_id and l.owner_id = new.blocked_id) or (r.user_id = new.blocked_id and l.owner_id = new.blocker_id));
  return new;
end;
$$;

-- 이미 차단한 사이에 남은 반응
delete from public.list_reactions r using public.lists l, public.blocks b
where r.list_id = l.id
  and ((b.blocker_id = r.user_id and b.blocked_id = l.owner_id) or (b.blocker_id = l.owner_id and b.blocked_id = r.user_id));

-- S05 사람 단위 조회 — 비회원은 profiles · follows 를 직접 읽지 못하고 이 함수들로만 (결정 Q8, 거두기는 20270112100100)
-- 거르는 기준은 두 표의 select 정책과 같다(나를 차단한 사람 프로필 · 차단 사이 팔로우)
create function public.people_public(p_ids uuid[])
returns table (id uuid, nickname text, bio text, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select pr.id, pr.nickname, pr.bio, pr.avatar_url
  from public.profiles pr
  where pr.id = any (p_ids[1:200]) and not private.hidden_from_me(pr.id)
$$;
revoke all on function public.people_public(uuid[]) from public;
grant execute on function public.people_public(uuid[]) to anon, authenticated;

create function public.follow_counts(p_user uuid)
returns table (followers int, following int)
language sql stable security definer set search_path = '' as $$
  select (select count(*)::int from public.follows f
          where f.followee_id = p_user
            and not private.is_blocked((select auth.uid()), f.follower_id) and not private.is_blocked((select auth.uid()), f.followee_id)),
         (select count(*)::int from public.follows f
          where f.follower_id = p_user
            and not private.is_blocked((select auth.uid()), f.follower_id) and not private.is_blocked((select auth.uid()), f.followee_id))
$$;
revoke all on function public.follow_counts(uuid) from public;
grant execute on function public.follow_counts(uuid) to anon, authenticated;

-- p_kind: followers 나를 팔로우한 사람 · following 내가 팔로우한 사람 — 순서는 부르는 쪽이 followed_at · id 로
create function public.follow_people(p_user uuid, p_kind text)
returns table (id uuid, nickname text, bio text, followed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_kind not in ('followers', 'following') then
    raise exception 'follow_people: 모르는 종류 %', p_kind using errcode = '22023';
  end if;
  return query
  select pr.id, pr.nickname, pr.bio, f.created_at
  from public.follows f
  join public.profiles pr on pr.id = case when p_kind = 'followers' then f.follower_id else f.followee_id end
  where (case when p_kind = 'followers' then f.followee_id else f.follower_id end) = p_user
    and not private.is_blocked((select auth.uid()), f.follower_id) and not private.is_blocked((select auth.uid()), f.followee_id)
    and not private.hidden_from_me(pr.id);
end;
$$;
revoke all on function public.follow_people(uuid, text) from public;
grant execute on function public.follow_people(uuid, text) to anon, authenticated;
