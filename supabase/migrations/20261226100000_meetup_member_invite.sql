-- 친구 초대는 약속에 들어간 사람 누구나 (사용자 결정 2026-11-29) — 초대 함수 · 초대 링크 토큰을 참여자 모두에게
CREATE OR REPLACE FUNCTION public.invite_to_meetup(p_meetup uuid, p_user uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid();
begin
  if not exists (select 1 from public.meetups where id = p_meetup and status = 'open' and expires_at > now()) or not public.is_meetup_member(p_meetup) then
    raise exception 'cannot invite' using errcode = '42501';
  end if;
  if p_user = me or not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'bad invitee' using errcode = '22023';
  end if;
  if private.is_blocked(me, p_user) then raise exception 'blocked' using errcode = '42501'; end if;
  if exists (select 1 from public.meetup_members where meetup_id = p_meetup and user_id = p_user) then return; end if;
  insert into public.meetup_invites (meetup_id, user_id) values (p_meetup, p_user) on conflict do nothing;
end;
$function$;

CREATE OR REPLACE FUNCTION public.meetup_status(p_meetup uuid)
 RETURNS TABLE(meetup_id uuid, purpose text, status text, invite_token text, expires_at timestamp with time zone, starts_at timestamp with time zone, ends_at timestamp with time zone, max_members integer, is_host boolean, is_member boolean, is_invitee boolean, host_nickname text, me_ready boolean, members jsonb, invitees jsonb, title text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with me as (select (select auth.uid()) as id),
  m as (
    select * from public.meetups mt
    where mt.id = p_meetup
      and (exists (select 1 from public.meetup_members mm where mm.meetup_id = mt.id and mm.user_id = (select id from me))
           or exists (select 1 from public.meetup_invites mi where mi.meetup_id = mt.id and mi.user_id = (select id from me)))
  )
  select m.id, m.purpose, m.status,
         case when exists (select 1 from public.meetup_members mm where mm.meetup_id = m.id and mm.user_id = (select id from me)) then m.invite_token end,
         m.expires_at, m.starts_at, m.ends_at, m.max_members,
         m.host_id = (select id from me),
         exists (select 1 from public.meetup_members mm where mm.meetup_id = m.id and mm.user_id = (select id from me)),
         exists (select 1 from public.meetup_invites mi where mi.meetup_id = m.id and mi.user_id = (select id from me)),
         (select p.nickname from public.profiles p where p.id = m.host_id),
         exists (select 1 from public.meetup_points mp where mp.meetup_id = m.id and mp.user_id = (select id from me)),
         -- 참여자 목록은 참여자에게만
         case when exists (select 1 from public.meetup_members mm where mm.meetup_id = m.id and mm.user_id = (select id from me)) then
           (select coalesce(jsonb_agg(jsonb_build_object(
              'id', p.id, 'nickname', p.nickname, 'isHost', p.id = m.host_id, 'isMe', p.id = (select id from me),
              'ready', exists (select 1 from public.meetup_points mp where mp.meetup_id = m.id and mp.user_id = p.id)
            ) order by mm.joined_at), '[]'::jsonb)
            from public.meetup_members mm join public.profiles p on p.id = mm.user_id where mm.meetup_id = m.id)
         else '[]'::jsonb end,
         case when exists (select 1 from public.meetup_members mm where mm.meetup_id = m.id and mm.user_id = (select id from me)) then
           (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nickname', p.nickname) order by mi.created_at), '[]'::jsonb)
            from public.meetup_invites mi join public.profiles p on p.id = mi.user_id where mi.meetup_id = m.id)
         else '[]'::jsonb end,
         m.title
  from m;
$function$;
