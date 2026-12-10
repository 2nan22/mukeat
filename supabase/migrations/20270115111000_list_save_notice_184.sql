-- 내 리스트가 저장되면 알림함 한 줄 (177 I11 · Q14) — 푸시 없음 · 리스트마다 안 읽은 저장은 한 줄로
-- 누가 저장했는지는 주인에게 내려가지 않는다(25): 알림 줄의 actor 는 주인 자신(결산과 같은 틀), 저장한 사람은 private 표에만
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('comment', 'like', 'list_like', 'list_save', 'follow', 'meetup_invite', 'meetup_join', 'meetup_ready', 'meetup_cancel', 'meetup_course', 'visit_tag', 'recap'));
alter table public.notifications drop constraint notifications_check;
alter table public.notifications add constraint notifications_check check (user_id <> actor_id or kind in ('recap', 'list_save'));
alter table public.notifications add constraint notifications_list_save_self check (kind <> 'list_save' or actor_id = user_id);

-- 저장한 사람이 어느 알림 줄에 셈해졌는지 — 한 사람 한 리스트 한 번(풀었다 다시 저장해도 새 알림 아님)
-- 알림 줄이 90일 정리로 지워져도 기록은 남겨 다시 알리지 않는다
create table private.list_save_notices (
  list_id uuid not null references public.lists (id) on delete cascade,
  saver_id uuid not null references public.profiles (id) on delete cascade,
  notification_id uuid references public.notifications (id) on delete set null,
  primary key (list_id, saver_id)
);
create index list_save_notices_note_idx on private.list_save_notices (notification_id);
revoke all on table private.list_save_notices from public, anon, authenticated;

create function public.on_list_save_notify() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid;
  v_note uuid;
begin
  select owner_id into v_owner from public.lists where id = new.list_id;
  if v_owner is null or v_owner = new.user_id or private.is_blocked(v_owner, new.user_id) then return new; end if;
  -- 같은 리스트에 동시에 저장해도 안 읽은 줄이 둘로 갈리지 않게
  perform pg_advisory_xact_lock(hashtext('list_save:' || new.list_id::text));
  if exists (select 1 from private.list_save_notices where list_id = new.list_id and saver_id = new.user_id) then return new; end if;
  select id into v_note from public.notifications
   where user_id = v_owner and kind = 'list_save' and list_id = new.list_id and read_at is null
   order by created_at desc limit 1;
  if v_note is null then
    insert into public.notifications (user_id, kind, actor_id, list_id) values (v_owner, 'list_save', v_owner, new.list_id) returning id into v_note;
  else
    update public.notifications set created_at = now() where id = v_note;
  end if;
  insert into private.list_save_notices (list_id, saver_id, notification_id) values (new.list_id, new.user_id, v_note);
  return new;
end;
$$;
revoke execute on function public.on_list_save_notify() from public, anon, authenticated;
create trigger saved_lists_notify after insert on public.saved_lists
  for each row execute function public.on_list_save_notify();

-- 알림 줄의 저장 수 — 지금도 저장 중이고 차단 사이가 아닌 사람만
create function private.list_save_count(p_note uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int
    from private.list_save_notices s
    join public.notifications n on n.id = s.notification_id
    join public.saved_lists sl on sl.list_id = s.list_id and sl.user_id = s.saver_id
   where s.notification_id = p_note
     and not private.is_blocked(n.user_id, s.saver_id)
$$;
revoke execute on function private.list_save_count(uuid) from public, anon, authenticated;

-- 지금도 의미 있는 알림인가 — 리스트 저장은 셀 사람이 남아 있고 리스트가 비공개가 아닐 때만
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
      and (n.kind <> 'list_save' or (
        exists (select 1 from public.lists l where l.id = n.list_id and l.visibility in ('link', 'public'))
        and private.list_save_count(n.id) > 0))
      and (n.kind <> 'follow' or exists (select 1 from public.follows f where f.follower_id = n.actor_id and f.followee_id = n.user_id))
      and (n.kind <> 'comment' or (n.comment_id is not null and not public.is_comment_hidden(n.comment_id)))
  );
$$;

-- 저장 수 칸을 더함 (돌려주는 칸이 늘어 다시 만든다)
drop function public.my_notifications(int);
create function public.my_notifications(p_limit int default 50)
returns table (id uuid, kind text, actor_id uuid, actor_nickname text, owner_id uuid, place_id uuid, place_name text, meetup_id uuid, visit_id uuid, created_at timestamptz, read boolean, point_kind text, first_ready boolean, meetup_starts_at timestamptz, list_id uuid, list_name text, save_count int)
language sql stable security definer set search_path = '' as $$
  select n.id, n.kind, n.actor_id, pr.nickname, n.owner_id, n.place_id, pl.name, n.meetup_id, n.visit_id, n.created_at, n.read_at is not null, n.point_kind, n.first_ready, n.meetup_starts_at,
         n.list_id, li.name, case when n.kind = 'list_save' then private.list_save_count(n.id) end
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
