-- 팔로우할 사람 (182, 177 I07 · F6) — 가입 직후에도 비지 않게 이유가 있는 사람을 위에서부터
-- 1 가입할 때 본 리스트 · 프로필 주인(가입 콜백 쿠키 mk_ref, 리스트가 아직 링크 · 전체 공개일 때만)
-- 2 내가 저장한 리스트의 주인 › 내가 좋아요한 리스트의 주인
-- 3 취향 일치(taste_matches 순서 · 이유 그대로)
-- 4 요즘 많이 저장된 리스트의 주인 — 새 계정 저장은 셈에서 뺌(settled_rater), 30일 안 2명 이상일 때만 '많이'라 말함
-- 모두에서 뺌 — 나 · 이미 팔로우 · 차단 사이 · 내가 별로예요를 누른 리스트의 주인
create function public.follow_suggestions(p_ref_kind text default null, p_ref_id uuid default null, p_limit int default 10)
returns table (user_id uuid, nickname text, reason text, n int, list_name text)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id),
  ref as (
    select l.owner_id as user_id, 'ref_list'::text as reason
    from public.lists l
    where p_ref_kind = 'list' and l.id = p_ref_id and l.visibility in ('link', 'public')
    union all
    select p.id, 'ref_profile' from public.profiles p where p_ref_kind = 'profile' and p.id = p_ref_id
  ),
  saved as (
    select l.owner_id as user_id, count(*)::int as n
    from public.saved_lists s join public.lists l on l.id = s.list_id
    where s.user_id = (select id from me) and l.visibility in ('link', 'public')
    group by l.owner_id
  ),
  liked as (
    select l.owner_id as user_id, count(*)::int as n
    from public.list_reactions r join public.lists l on l.id = r.list_id
    where r.user_id = (select id from me) and r.kind = 'like' and l.visibility in ('link', 'public')
    group by l.owner_id
  ),
  owners as (
    select coalesce(s.user_id, k.user_id) as user_id, coalesce(s.n, 0) as saved_n, coalesce(k.n, 0) as liked_n
    from saved s full join liked k on k.user_id = s.user_id
  ),
  taste as (
    select t.user_id, t.rn,
           case when t.reason in ('saved', 'liked', 'list_saved') then t.reason
                when t.both_three > 0 then 'rating_three' else 'rating' end as reason,
           case t.reason when 'saved' then t.save_overlap when 'liked' then t.liked_lists when 'list_saved' then t.list_saved
                else case when t.both_three > 0 then t.both_three else t.overlap end end as n
    from public.taste_matches(30) with ordinality
      as t(user_id, nickname, overlap, both_three, similarity, three_ratio, save_overlap, liked_lists, list_saved, reason, rn)
  ),
  popular as (
    select l.owner_id as user_id, l.name,
           row_number() over (order by rs.recent desc, rs.total desc, l.updated_at desc, l.id) as rn
    from public.lists l
    cross join lateral (
      select count(*) filter (where s.saved_at > now() - interval '30 days')::int as recent, count(*)::int as total
      from public.saved_lists s where s.list_id = l.id and private.settled_rater(s.user_id)
    ) rs
    where l.visibility = 'public' and rs.recent >= 2
      and exists (select 1 from public.list_items li where li.list_id = l.id)
      and not private.list_unrecommended(l.id, l.owner_id)
  ),
  cand as (
    select r.user_id, 1 as tier, 0::bigint as ord, r.reason, null::int as n, null::text as list_name from ref r
    union all
    select o.user_id, 2, -(o.saved_n * 1000 + o.liked_n)::bigint,
           case when o.saved_n > 0 then 'saved_list' else 'liked' end,
           case when o.saved_n > 0 then o.saved_n else o.liked_n end, null
    from owners o
    union all
    select t.user_id, 3, t.rn, t.reason, t.n, null from taste t
    union all
    select p.user_id, 4, p.rn, 'popular', null, p.name from popular p
  ),
  best as (
    select distinct on (c.user_id) c.* from cand c order by c.user_id, c.tier, c.ord
  )
  select b.user_id, pr.nickname, b.reason, b.n, b.list_name
  from best b
  join public.profiles pr on pr.id = b.user_id
  where (select id from me) is not null
    and b.user_id <> (select id from me)
    and not exists (select 1 from public.follows f where f.follower_id = (select id from me) and f.followee_id = b.user_id)
    and not private.is_blocked((select id from me), b.user_id)
    and b.user_id not in (select private.taste_disliked_owners((select id from me)))
  order by b.tier, b.ord, b.user_id
  limit least(greatest(p_limit, 1), 20)
$$;
revoke all on function public.follow_suggestions(text, uuid, int) from public, anon;
grant execute on function public.follow_suggestions(text, uuid, int) to authenticated;
