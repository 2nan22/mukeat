-- 취향 일치 새 식 (175) — 평가 · 저장에 리스트 반응을 더함 (기획안 identity/plan.md '취향 일치 계산 바꾸기' · '어뷰징', 사용자 '추천대로' 2026-12-08)
-- 점수 = 1.0 × 등급 비슷함 × ln(1 + 평가 겹침)          (172 taste_rating_term 그대로)
--      + 0.6 × ln(1 + 둘 다 저장한 곳)                   (172 taste_save_term 그대로)
--      + 0.8 × ln(1 + 내가 좋아요한 그 사람 리스트 수)     ← 새 항 taste_like_term
--      + 0.4 × ln(1 + 그 사람 리스트에서 내가 저장한 곳)   ← 새 항 taste_list_term
-- 가중치는 이 네 함수에만. 점수 · 이유 고르기도 아래 두 함수 한 곳(taste_score · taste_reason)
-- 0 이 되는 것 — 차단 사이 · 내가 별로예요를 누른 리스트의 주인(누른 쪽에서만, 주인 쪽 추천에는 영향 없음 — 별로예요가 새지 않게)
-- 좋아요 항은 가입 7일 미만이거나 저장 0곳인 계정이 누른 것을 뺌 (166 새 계정 조건의 '가입 7일' 틀 · 저장 기준)
-- 받은 좋아요 수는 여기서만 쓴다 — 공개 숫자 · 성장 점수에는 쓰지 않음

create function private.taste_like_term(p_liked int)
returns numeric language sql immutable set search_path = '' as $$
  select 0.8 * ln(1 + coalesce(p_liked, 0))
$$;

create function private.taste_list_term(p_list_saved int)
returns numeric language sql immutable set search_path = '' as $$
  select 0.4 * ln(1 + coalesce(p_list_saved, 0))
$$;

create function private.taste_score(p_overlap int, p_similarity numeric, p_save_overlap int, p_liked int, p_list_saved int)
returns numeric language sql immutable set search_path = '' as $$
  select private.taste_rating_term(p_overlap, p_similarity) + private.taste_save_term(p_save_overlap)
       + private.taste_like_term(p_liked) + private.taste_list_term(p_list_saved)
$$;

-- 큰 항 하나 — 같으면 평가 › 저장 › 좋아요 › 리스트에서 저장 (172 는 같으면 평가)
create function private.taste_reason(p_overlap int, p_similarity numeric, p_save_overlap int, p_liked int, p_list_saved int)
returns text language sql immutable set search_path = '' as $$
  with t as (
    select private.taste_rating_term(p_overlap, p_similarity) as r, private.taste_save_term(p_save_overlap) as s,
           private.taste_like_term(p_liked) as l, private.taste_list_term(p_list_saved) as ls
  )
  select case greatest(r, s, l, ls) when r then 'rating' when s then 'saved' when l then 'liked' else 'list_saved' end from t
$$;

-- 좋아요를 취향 계산에 쓰는 계정인가 — 가입 7일이 지났고 저장 1곳 이상
create function private.taste_likes_count(p_user uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.profiles pr where pr.id = p_user and pr.created_at <= now() - interval '7 days')
     and exists (select 1 from public.user_places up where up.user_id = p_user)
$$;

-- 나와 리스트 주인 사이의 리스트 반응 두 항 — p_others 가 null 이면 모든 주인
--   liked: 내가 좋아요한 그 사람 리스트 수(지금도 링크 · 전체 공개인 것만)
--   list_saved: 그 사람 리스트에 담긴 뒤 내가 저장한 곳 수 — 볼 수 있던 리스트만(전체 공개, 링크는 내가 저장 · 반응한 것)
-- 차단 사이 · 내 리스트는 뺀다. 별로예요를 누른 주인은 부르는 쪽이 taste_disliked_owners 로 뺀다(평가 · 저장 항까지)
create function private.taste_list_signals(p_me uuid, p_others uuid[] default null)
returns table (user_id uuid, liked int, list_saved int)
language sql stable set search_path = '' as $$
  with blocked as (
    select case when b.blocker_id = p_me then b.blocked_id else b.blocker_id end as id
    from public.blocks b where b.blocker_id = p_me or b.blocked_id = p_me
  ),
  liked as (
    select l.owner_id, count(*)::int as n
    from public.list_reactions r join public.lists l on l.id = r.list_id
    where r.user_id = p_me and r.kind = 'like' and l.visibility in ('link', 'public')
      and private.taste_likes_count(p_me)
      and (p_others is null or l.owner_id = any (p_others))
    group by l.owner_id
  ),
  seen as (
    select l.id, l.owner_id from public.lists l
    where l.visibility in ('link', 'public')
      and (p_others is null or l.owner_id = any (p_others))
      and (l.visibility = 'public'
           or exists (select 1 from public.saved_lists s where s.user_id = p_me and s.list_id = l.id)
           or exists (select 1 from public.list_reactions r where r.user_id = p_me and r.list_id = l.id))
  ),
  list_saved as (
    select seen.owner_id, count(distinct mine.place_id)::int as n
    from public.user_places mine
    join public.list_items li on li.place_id = mine.place_id
    join seen on seen.id = li.list_id
    where mine.user_id = p_me and mine.saved_at >= li.added_at
    group by seen.owner_id
  )
  select coalesce(a.owner_id, b.owner_id), coalesce(a.n, 0), coalesce(b.n, 0)
  from liked a full join list_saved b on b.owner_id = a.owner_id
  where coalesce(a.owner_id, b.owner_id) <> p_me
    and coalesce(a.owner_id, b.owner_id) not in (select id from blocked)
$$;

-- 내가 별로예요를 누른 리스트의 주인 — 평가 · 저장 항까지 0
create function private.taste_disliked_owners(p_me uuid)
returns setof uuid language sql stable set search_path = '' as $$
  select distinct l.owner_id from public.list_reactions r join public.lists l on l.id = r.list_id
  where r.user_id = p_me and r.kind = 'dislike'
$$;

revoke all on function private.taste_like_term(int) from public, anon;
revoke all on function private.taste_list_term(int) from public, anon;
revoke all on function private.taste_score(int, numeric, int, int, int) from public, anon;
revoke all on function private.taste_reason(int, numeric, int, int, int) from public, anon;
revoke all on function private.taste_likes_count(uuid) from public, anon;
revoke all on function private.taste_list_signals(uuid, uuid[]) from public, anon;
revoke all on function private.taste_disliked_owners(uuid) from public, anon;

-- 아직 팔로우하지 않은 사람 — 후보 문턱: 저장 겹침 2곳 이상(평가 겹침 2곳 포함, 172 그대로) 또는 좋아요한 리스트 1개 이상
-- 또는 그 사람 리스트에서 저장한 곳 2곳 이상. 좋아요는 직접 누른 신호라 1개로도 후보(0.8 × ln2 ≈ 0.55, 저장 2곳 0.66 과 비슷)
-- 칸은 172 뒤에 liked_lists · list_saved 를 더함 · reason 에 liked · list_saved
drop function public.taste_matches(int);
create function public.taste_matches(p_limit int default 10)
returns table (user_id uuid, nickname text, overlap int, both_three int, similarity numeric, three_ratio int, save_overlap int, liked_lists int, list_saved int, reason text)
language sql stable security definer set search_path = '' as $$
  with pairs as (
    select theirs.user_id,
           count(*) filter (where r.rated) as overlap,
           count(*) filter (where mine.tier = 'three' and theirs.tier = 'three') as both_three,
           avg(1 - abs(public.tier_score(mine.tier) - public.tier_score(theirs.tier)) / 3.0) filter (where r.rated) as similarity,
           count(*) as save_overlap
    from public.user_places mine
    join public.user_places theirs on theirs.place_id = mine.place_id and theirs.user_id <> mine.user_id
    cross join lateral (
      select mine.tier in ('three', 'two', 'one', 'not_recommended') and theirs.tier in ('three', 'two', 'one', 'not_recommended') as rated
    ) r
    where mine.user_id = (select auth.uid())
      and not mine.sponsored and not theirs.sponsored
      and theirs.visibility <> 'private'
      and public.can_view_rating(theirs.user_id, theirs.place_id)
    group by theirs.user_id
  ),
  joined as (
    select coalesce(p.user_id, s.user_id) as user_id,
           coalesce(p.overlap, 0)::int as overlap, coalesce(p.both_three, 0)::int as both_three, p.similarity,
           coalesce(p.save_overlap, 0)::int as save_overlap, coalesce(s.liked, 0) as liked, coalesce(s.list_saved, 0) as list_saved
    from pairs p
    full join private.taste_list_signals((select auth.uid())) s on s.user_id = p.user_id
  ),
  scored as (
    select j.*,
           private.taste_score(j.overlap, j.similarity, j.save_overlap, j.liked, j.list_saved) as score,
           private.taste_reason(j.overlap, j.similarity, j.save_overlap, j.liked, j.list_saved) as reason
    from joined j
    where (j.save_overlap >= 2 or j.liked >= 1 or j.list_saved >= 2)
      and j.user_id not in (select private.taste_disliked_owners((select auth.uid())))
      and not exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followee_id = j.user_id)
  )
  select p.user_id, pr.nickname, p.overlap, p.both_three, coalesce(round(p.similarity, 3), 0),
         coalesce(round(100.0 * s.three / nullif(s.three + s.two + s.one + s.not_recommended, 0))::int, 0),
         p.save_overlap, p.liked, p.list_saved, p.reason
  from scored p
  join public.profiles pr on pr.id = p.user_id
  cross join lateral public.profile_stats(p.user_id) s
  order by p.score desc, p.overlap desc, p.save_overlap desc, p.liked desc, p.user_id
  limit least(p_limit, 30)
$$;
revoke all on function public.taste_matches(int) from public, anon;
grant execute on function public.taste_matches(int) to authenticated;

-- 나와 여러 사람 — 앞 칸(평가 · 저장 겹침)은 그대로 · 리스트 반응만 있는 사람도 줄이 생김(overlap 0)
-- 별로예요를 누른 주인은 줄 없음 — place_ratings(166) '취향 일치' 거르기 · 표시에서도 빠짐(누른 사람 화면만)
drop function public.taste_with_many(uuid[]);
create function public.taste_with_many(p_others uuid[])
returns table (user_id uuid, overlap int, both_three int, similarity numeric, save_overlap int, liked_lists int, list_saved int, reason text)
language sql stable security definer set search_path = '' as $$
  with pairs as (
    select theirs.user_id,
           count(*) filter (where r.rated) as overlap,
           count(*) filter (where mine.tier = 'three' and theirs.tier = 'three') as both_three,
           avg(1 - abs(public.tier_score(mine.tier) - public.tier_score(theirs.tier)) / 3.0) filter (where r.rated) as similarity,
           count(*) as save_overlap
    from public.user_places mine
    join public.user_places theirs on theirs.place_id = mine.place_id
    cross join lateral (
      select mine.tier in ('three', 'two', 'one', 'not_recommended') and theirs.tier in ('three', 'two', 'one', 'not_recommended') as rated
    ) r
    where mine.user_id = (select auth.uid())
      and theirs.user_id = any (p_others)
      and theirs.user_id <> (select auth.uid())
      and not mine.sponsored and not theirs.sponsored
      and theirs.visibility <> 'private'
      and public.can_view_rating(theirs.user_id, theirs.place_id)
    group by theirs.user_id
  ),
  joined as (
    select coalesce(p.user_id, s.user_id) as user_id,
           coalesce(p.overlap, 0)::int as overlap, coalesce(p.both_three, 0)::int as both_three, p.similarity,
           coalesce(p.save_overlap, 0)::int as save_overlap, coalesce(s.liked, 0) as liked, coalesce(s.list_saved, 0) as list_saved
    from pairs p
    full join private.taste_list_signals((select auth.uid()), p_others) s on s.user_id = p.user_id
  )
  select j.user_id, j.overlap, j.both_three, round(j.similarity, 3), j.save_overlap, j.liked, j.list_saved,
         private.taste_reason(j.overlap, j.similarity, j.save_overlap, j.liked, j.list_saved)
  from joined j
  where j.user_id not in (select private.taste_disliked_owners((select auth.uid())))
$$;
revoke all on function public.taste_with_many(uuid[]) from public, anon;
grant execute on function public.taste_with_many(uuid[]) to authenticated;
