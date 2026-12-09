-- 174 리스트 좋아요 · 별로예요 (사용자 '추천대로' 2026-12-09)
-- 리스트 단위만 · 한 사람 한 리스트에 하나(좋아요와 별로예요는 서로 배타) · 내 리스트 · 못 보는 리스트 · 차단 사이는 못 누름
-- 별로예요는 누른 사람만 읽는다 — 주인도 모르고 숫자 · 알림이 없다. 추천(홈 리스트 줄 · 많이 저장된 리스트)에서 빼는 데만
-- 좋아요는 주인만 누른 사람 목록(list_likers), 남에게는 '팔로잉 N명이 좋아해요'만(list_reaction_summary)

create table public.list_reactions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  list_id uuid not null references public.lists (id) on delete cascade,
  kind text not null check (kind in ('like', 'dislike')),
  created_at timestamptz not null default now(),
  primary key (user_id, list_id)
);
create index list_reactions_list_idx on public.list_reactions (list_id, created_at desc) where kind = 'like';
alter table public.list_reactions enable row level security;
create policy "리스트 반응은 내 것만 봄" on public.list_reactions for select to authenticated using (user_id = (select auth.uid()));
-- 쓰기는 set_list_reaction 함수로만 — 볼 수 있는 남의 리스트인지 그 안에서 확인
revoke all on public.list_reactions from anon, authenticated;
grant select on public.list_reactions to authenticated;

-- 반응 바꾸기 — p_kind 'like' · 'dislike' · null(취소). 좋아요를 다시 켜면 누른 때도 새로(좋아한 사람 최근 순)
create function public.set_list_reaction(p_list uuid, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then raise exception 'login required' using errcode = '42501'; end if;
  if p_kind is null then
    delete from public.list_reactions where user_id = me and list_id = p_list;
    return;
  end if;
  if p_kind not in ('like', 'dislike') then raise exception 'bad kind' using errcode = '22023'; end if;
  -- 링크 · 전체 공개 · 남의 리스트 · 차단 사이 아님 (리스트 저장과 같은 기준)
  if not public.can_save_list(p_list) then raise exception 'not reactable' using errcode = '42501'; end if;
  insert into public.list_reactions (user_id, list_id, kind) values (me, p_list, p_kind)
  on conflict (user_id, list_id) do update set kind = excluded.kind, created_at = now()
    where public.list_reactions.kind <> excluded.kind;
end;
$$;
revoke execute on function public.set_list_reaction(uuid, text) from public, anon;
grant execute on function public.set_list_reaction(uuid, text) to authenticated;

-- 리스트 머리 줄 — 내 반응 · 좋아한 팔로잉 수 · 얼굴 3명. 주인에게만 전체 좋아요 수와 최근 좋아한 사람 얼굴
-- 남에게는 숫자 대신 팔로잉만 센다 (결정 4). 볼 수 없는 리스트면 빈 결과
create function public.list_reaction_summary(p_list uuid)
returns table (mine text, following_likes int, faces uuid[], likes int)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id),
  l as (
    select l.id, l.owner_id, l.owner_id = (select id from me) as own
    from public.lists l
    where l.id = p_list and (select id from me) is not null
      and (l.owner_id = (select id from me)
           or (l.visibility in ('link', 'public') and not private.is_blocked((select id from me), l.owner_id)))
  ),
  liked as (
    select r.user_id, r.created_at from public.list_reactions r, l
    where r.list_id = l.id and r.kind = 'like'
      and r.user_id not in (select private.block_ids())
  ),
  following as (
    select lk.user_id, lk.created_at from liked lk
    join public.follows f on f.followee_id = lk.user_id and f.follower_id = (select id from me)
  )
  select
    (select r.kind from public.list_reactions r where r.list_id = l.id and r.user_id = (select id from me)),
    case when l.own then 0 else (select count(*)::int from following) end,
    case when l.own
      then coalesce((select array_agg(user_id order by created_at desc) from (select * from liked order by created_at desc limit 3) x), '{}')
      else coalesce((select array_agg(user_id order by created_at desc) from (select * from following order by created_at desc limit 3) x), '{}')
    end,
    case when l.own then (select count(*)::int from liked) end
  from l
$$;
revoke execute on function public.list_reaction_summary(uuid) from public, anon;
grant execute on function public.list_reaction_summary(uuid) to authenticated;

-- 좋아한 사람 — 주인만, 최근 누른 순 · 차단 사이 빼고 · 200명씩 (154)
create function public.list_likers(p_list uuid, p_limit int default 200, p_offset int default 0)
returns table (user_id uuid, nickname text, liked_at timestamptz, i_follow boolean, follows_me boolean)
language sql stable security definer set search_path = '' as $$
  select r.user_id, pr.nickname, r.created_at,
         exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followee_id = r.user_id),
         exists (select 1 from public.follows f where f.follower_id = r.user_id and f.followee_id = (select auth.uid()))
  from public.list_reactions r
  join public.lists l on l.id = r.list_id and l.owner_id = (select auth.uid())
  join public.profiles pr on pr.id = r.user_id
  where r.list_id = p_list and r.kind = 'like'
    and r.user_id not in (select private.block_ids())
  order by r.created_at desc, r.user_id
  limit greatest(least(p_limit, 200), 0) offset greatest(p_offset, 0)
$$;
revoke execute on function public.list_likers(uuid, int, int) from public, anon;
grant execute on function public.list_likers(uuid, int, int) to authenticated;

-- 알림함 — 리스트 좋아요. 같은 사람이 눌렀다 풀었다 해도 한 줄 (평가 좋아요와 같은 틀)
alter table public.notifications add column list_id uuid references public.lists (id) on delete cascade;
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('comment', 'like', 'list_like', 'follow', 'meetup_invite', 'meetup_join', 'meetup_ready', 'meetup_cancel', 'meetup_course', 'visit_tag', 'recap'));
create unique index notifications_list_like_once on public.notifications (user_id, actor_id, list_id) where kind = 'list_like';

-- 좋아요가 새로 켜질 때만(별로예요 › 좋아요 포함). 별로예요는 알림 없음 · 차단 사이 · 내 리스트는 건너뜀
create function public.on_list_like_notify() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid;
begin
  if new.kind <> 'like' or (tg_op = 'UPDATE' and old.kind = 'like') then return new; end if;
  select owner_id into v_owner from public.lists where id = new.list_id;
  if v_owner is null or v_owner = new.user_id or private.is_blocked(v_owner, new.user_id) then return new; end if;
  insert into public.notifications (user_id, kind, actor_id, list_id)
  values (v_owner, 'list_like', new.user_id, new.list_id)
  on conflict (user_id, actor_id, list_id) where kind = 'list_like' do nothing;
  return new;
end;
$$;
revoke execute on function public.on_list_like_notify() from public, anon, authenticated;
create trigger list_reactions_notify after insert or update of kind on public.list_reactions
  for each row execute function public.on_list_like_notify();

-- 지금도 의미 있는 알림인가 — 리스트 좋아요는 아직 좋아요이고 리스트가 비공개가 아닐 때만
create or replace function public.is_live_notification(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.notifications n
    where n.id = p_id
      and n.actor_id not in (select private.block_ids())
      and (n.kind not in ('comment', 'like') or public.is_viewable_rating(n.owner_id, n.place_id))
      and (n.kind <> 'like' or exists (select 1 from public.rating_likes l where l.user_id = n.actor_id and l.owner_id = n.owner_id and l.place_id = n.place_id))
      and (n.kind <> 'list_like' or exists (
        select 1 from public.list_reactions r join public.lists l on l.id = r.list_id
        where r.user_id = n.actor_id and r.list_id = n.list_id and r.kind = 'like' and l.visibility in ('link', 'public')))
      and (n.kind <> 'follow' or exists (select 1 from public.follows f where f.follower_id = n.actor_id and f.followee_id = n.user_id))
      and (n.kind <> 'comment' or (n.comment_id is not null and not public.is_comment_hidden(n.comment_id)))
  );
$$;

drop function public.my_notifications(int);
create function public.my_notifications(p_limit int default 50)
returns table (id uuid, kind text, actor_id uuid, actor_nickname text, owner_id uuid, place_id uuid, place_name text, meetup_id uuid, visit_id uuid, created_at timestamptz, read boolean, point_kind text, first_ready boolean, meetup_starts_at timestamptz, list_id uuid, list_name text)
language sql stable security definer set search_path = '' as $$
  select n.id, n.kind, n.actor_id, pr.nickname, n.owner_id, n.place_id, pl.name, n.meetup_id, n.visit_id, n.created_at, n.read_at is not null, n.point_kind, n.first_ready, n.meetup_starts_at,
         n.list_id, li.name
  from public.notifications n
  join public.profiles pr on pr.id = n.actor_id
  left join public.places pl on pl.id = n.place_id
  left join public.lists li on li.id = n.list_id
  where n.user_id = (select auth.uid())
    and public.is_live_notification(n.id)
  order by n.created_at desc
  limit least(p_limit, 100)
$$;
revoke execute on function public.my_notifications(int) from public, anon;
grant execute on function public.my_notifications(int) to authenticated;

-- 리스트 좋아요 푸시 고르기 — 같은 리스트는 30분에 한 번(기기 tag 하나), 취소 뒤 다시 눌러도 알림함 줄이 있으면 한 번만
-- 방금(2분 안) 생긴 아직 안 보낸 줄이 있을 때만 true
create function public.claim_list_like_push(p_actor uuid, p_owner uuid, p_list uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('list_like_push:' || p_list::text));
  if exists (
    select 1 from public.notifications
    where kind = 'list_like' and user_id = p_owner and list_id = p_list and pushed_at > now() - interval '30 minutes'
  ) then
    return false;
  end if;
  update public.notifications set pushed_at = now()
  where kind = 'list_like' and actor_id = p_actor and user_id = p_owner and list_id = p_list
    and pushed_at is null and created_at > now() - interval '2 minutes'
  returning id into v_id;
  return v_id is not null;
end;
$$;
revoke execute on function public.claim_list_like_push(uuid, uuid, uuid) from public, anon, authenticated;

-- 설정 › 알림 — 리스트 좋아요 따로 끄기. 평가 좋아요를 끈 사람은 둘 다 꺼진 채로
alter table public.profiles drop constraint profiles_push_off_check;
alter table public.profiles add constraint profiles_push_off_check
  check (push_off <@ array['meetup', 'comment', 'like', 'list_like', 'visit', 'follow']::text[]);
update public.profiles set push_off = push_off || array['list_like'] where 'like' = any (push_off) and not ('list_like' = any (push_off));

-- 리스트 신고 — 사유 '광고 리스트'(list_ad). 서로 다른 3명이면 추천에서만 빼고 링크로는 열림
alter table public.reports add column target_list uuid references public.lists (id) on delete cascade;
alter table public.reports drop constraint reports_reason_check;
alter table public.reports add constraint reports_reason_check
  check (reason in ('ad', 'list_ad', 'inappropriate', 'fake', 'harassment', 'other'));
drop index public.reports_once_idx;
create unique index reports_once_idx on public.reports (
  reporter_id, target_user,
  coalesce(target_place, '00000000-0000-0000-0000-000000000000'),
  coalesce(target_comment, '00000000-0000-0000-0000-000000000000'),
  coalesce(target_list, '00000000-0000-0000-0000-000000000000')
);
create index reports_list_idx on public.reports (target_list) where target_list is not null;

-- 신고할 수 있는 리스트 — 그 사람의 볼 수 있는 남의 리스트 (정책에서 lists RLS 를 건너 확인)
create function private.list_reportable(p_list uuid, p_owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.lists l where l.id = p_list and l.owner_id = p_owner) and public.can_save_list(p_list);
$$;
revoke all on function private.list_reportable(uuid, uuid) from public;
grant execute on function private.list_reportable(uuid, uuid) to authenticated, service_role;

drop policy "신고는 내가 함" on public.reports;
create policy "신고는 내가 함" on public.reports for insert to authenticated with check (
  reporter_id = (select auth.uid())
  and (target_place is null or public.is_viewable_rating(target_user, target_place))
  and (target_list is null or (target_place is null and target_comment is null and private.list_reportable(target_list, target_user)))
);

-- 추천에서 뺄 리스트 — 내가 별로예요 · 서로 다른 3명이 신고 · 주인의 협찬 평가가 섞임
create function private.list_unrecommended(p_list uuid, p_owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.list_reactions r where r.list_id = p_list and r.user_id = (select auth.uid()) and r.kind = 'dislike')
      or (select count(distinct r.reporter_id) from public.reports r where r.target_list = p_list) >= 3
      or exists (select 1 from public.list_items li
                 join public.user_places up on up.user_id = p_owner and up.place_id = li.place_id
                 where li.list_id = p_list and up.sponsored);
$$;
revoke all on function private.list_unrecommended(uuid, uuid) from public;
grant execute on function private.list_unrecommended(uuid, uuid) to authenticated, service_role;

-- 홈 '팔로잉의 리스트' — 추천 제외 · 좋아한 팔로잉 수(liked_following) · 얼굴 3명(liked_faces)
drop function public.following_public_lists(int);
create function public.following_public_lists(p_limit int default 6)
returns table (id uuid, name text, owner_id uuid, owner_nickname text, count int, points jsonb, fresh int, liked_following int, liked_faces uuid[])
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select l.id, l.name, l.owner_id, l.updated_at,
           (select count(*)::int from public.list_items li where li.list_id = l.id and li.added_at > now() - interval '7 days') as fresh
    from public.lists l
    join public.follows f on f.followee_id = l.owner_id and f.follower_id = (select auth.uid())
    where l.visibility = 'public'
      and not private.is_blocked((select auth.uid()), l.owner_id)
      and exists (select 1 from public.list_items li where li.list_id = l.id)
      and not private.list_unrecommended(l.id, l.owner_id)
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
revoke execute on function public.following_public_lists(int) from public, anon;
grant execute on function public.following_public_lists(int) to authenticated;

-- 많이 저장된 리스트 — 추천 제외만 더함
create or replace function public.popular_public_lists(p_limit integer default 4, p_offset integer default 0)
returns table (id uuid, name text, owner_nickname text, count integer, points jsonb, saves integer, recent_saves integer)
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select l.id, l.name, l.owner_id, l.updated_at,
           (select count(*)::int from public.saved_lists s where s.list_id = l.id) as saves,
           (select count(*)::int from public.saved_lists s where s.list_id = l.id and s.saved_at > now() - interval '30 days') as recent_saves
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
