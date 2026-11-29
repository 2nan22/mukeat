-- 코스 기준 시간 (113, 시안 HA8DbyU99EAmq5sxW3qT4V) — 추천 지역 대신 코스 만날 곳(없으면 1차 가게) 좌표까지 각자 시간
-- 지역 함수(meetup_area_scores)와 같은 셈 · 같은 대중교통 캐시(transit_legs, 지점 칸은 0.001°) · 위치 값은 돌려주지 않음
create function public.meetup_point_times(p_meetup uuid, p_lat double precision, p_lng double precision)
returns table (people jsonb, max_minutes int, avg_minutes int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_meetup_member(p_meetup) then raise exception 'not a member' using errcode = '42501'; end if;
  if p_lat not between 33 and 39 or p_lng not between 124 and 132 then raise exception 'bad point' using errcode = '22023'; end if;
  return query
  with legs as (
    select mp.user_id, mp.kind,
           public.straight_minutes(mp.lat, mp.lng, p_lat, p_lng) as straight,
           tl.minutes as transit, tl.status as t_status, public.walk_only(mp.lat, mp.lng, p_lat, p_lng) as walk
    from public.meetup_points mp
    left join public.transit_legs tl
      on (mp.kind = 'origin' and tl.from_cell = public.geo_cell(mp.lat, mp.lng, 2) and tl.to_cell = public.geo_cell(p_lat, p_lng, 3))
      or (mp.kind = 'return' and tl.from_cell = public.geo_cell(p_lat, p_lng, 3) and tl.to_cell = public.geo_cell(mp.lat, mp.lng, 2))
    where mp.meetup_id = p_meetup
  ),
  timed as (
    select l.*, case when l.t_status = 'ok' then l.transit::double precision else l.straight end as minutes,
           (l.t_status in ('ok', 'none') or l.walk) as exact
    from legs l
  ),
  per_user as (
    select t.user_id,
           avg(t.minutes) filter (where t.kind = 'origin') as go_m,
           max(t.minutes) filter (where t.kind = 'return') as return_m,
           bool_and(t.exact) as exact
    from timed t group by t.user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', pu.user_id, 'nickname', p.nickname, 'isMe', pu.user_id = (select auth.uid()),
           'minutes', round(coalesce(pu.go_m, pu.return_m))::int, 'return', round(pu.return_m)::int, 'exact', pu.exact
         ) order by coalesce(pu.go_m, pu.return_m) desc), '[]'::jsonb),
         round(max(coalesce(pu.go_m, pu.return_m)))::int, round(avg(coalesce(pu.go_m, pu.return_m)))::int
  from per_user pu join public.profiles p on p.id = pu.user_id;
end;
$$;
revoke all on function public.meetup_point_times(uuid, double precision, double precision) from public, anon;
grant execute on function public.meetup_point_times(uuid, double precision, double precision) to authenticated;

-- 이 지점까지 아직 안 잰 대중교통 구간 — 서비스 키만 (지역 판 meetup_transit_needs 와 같은 꼴)
create function public.meetup_point_transit_needs(p_meetup uuid, p_lat double precision, p_lng double precision)
returns table (from_cell text, to_cell text, from_lat double precision, from_lng double precision, to_lat double precision, to_lng double precision)
language sql stable security definer set search_path = '' as $$
  with pts as (select mp.kind, mp.lat, mp.lng from public.meetup_points mp where mp.meetup_id = p_meetup),
  legs as (
    select case when p.kind = 'origin' then p.lat else p_lat end as f_lat, case when p.kind = 'origin' then p.lng else p_lng end as f_lng,
           case when p.kind = 'origin' then p_lat else p.lat end as t_lat, case when p.kind = 'origin' then p_lng else p.lng end as t_lng,
           case when p.kind = 'origin' then 2 else 3 end as f_digits, case when p.kind = 'origin' then 3 else 2 end as t_digits
    from pts p
    where not public.walk_only(p.lat, p.lng, p_lat, p_lng)
  )
  select distinct on (fc, tc) fc, tc, f_lat, f_lng, t_lat, t_lng
  from (select public.geo_cell(f_lat, f_lng, f_digits) fc, public.geo_cell(t_lat, t_lng, t_digits) tc, f_lat, f_lng, t_lat, t_lng from legs) x
  where not exists (select 1 from public.transit_legs tl where tl.from_cell = x.fc and tl.to_cell = x.tc)
$$;
revoke all on function public.meetup_point_transit_needs(uuid, double precision, double precision) from public, anon, authenticated;
grant execute on function public.meetup_point_transit_needs(uuid, double precision, double precision) to service_role;
