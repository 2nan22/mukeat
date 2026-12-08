-- 저장 기반 사람 추천 (172) — 평가 0곳이어도 같은 가게를 저장한 사람끼리 추천이 나오게
-- 점수 = 평가 항 + 저장 항. 가중치는 아래 두 함수에만 (기획안 identity/plan.md 3절 '취향 일치 계산 바꾸기', 숫자는 시작값)
--   · 평가 항 1.0 × 등급 비슷함 × ln(1 + 둘 다 평가한 곳) — 평가한 사람끼리는 지금처럼 가장 셈
--   · 저장 항 0.6 × ln(1 + 둘 다 저장한 곳) — 등급 상관없음(평가 전 · 가고 싶은 곳 포함)
-- 저장도 평가와 같은 규칙으로만 센다: 그 사람의 user_places 줄을 내가 볼 수 있을 때(can_view_rating — 차단 · 신고 숨김 · 공개 범위) · 협찬 표시 제외
-- 'private' 줄은 남에게 늘 안 보이므로(can_view_rating 은 내 줄만 예외) 먼저 걸러 함수 부르는 줄을 줄인다 — 규칙은 같다
-- reason 은 큰 항 하나(rating · saved) — 화면 이유 줄(peopleReason)이 가중치를 다시 적지 않게

create function private.taste_rating_term(p_overlap int, p_similarity numeric)
returns numeric language sql immutable set search_path = '' as $$
  select 1.0 * coalesce(p_similarity, 0) * ln(1 + coalesce(p_overlap, 0))
$$;

create function private.taste_save_term(p_save_overlap int)
returns numeric language sql immutable set search_path = '' as $$
  select 0.6 * ln(1 + coalesce(p_save_overlap, 0))
$$;

revoke all on function private.taste_rating_term(int, numeric) from public, anon;
revoke all on function private.taste_save_term(int) from public, anon;

-- 아직 팔로우하지 않은 사람 — 둘 다 저장한 곳 2곳 이상(평가 겹침 2곳 이상이면 늘 들어감). 앞 칸은 그대로, 뒤에 save_overlap · reason
drop function public.taste_matches(int);
create function public.taste_matches(p_limit int default 10)
returns table (user_id uuid, nickname text, overlap int, both_three int, similarity numeric, three_ratio int, save_overlap int, reason text)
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
      and not exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followee_id = theirs.user_id)
    group by theirs.user_id
    having count(*) >= 2
  ),
  scored as (
    select p.*,
           private.taste_rating_term(p.overlap::int, p.similarity) as rating_term,
           private.taste_save_term(p.save_overlap::int) as save_term
    from pairs p
  )
  select p.user_id, pr.nickname, p.overlap::int, p.both_three::int, coalesce(round(p.similarity, 3), 0),
         coalesce(round(100.0 * s.three / nullif(s.three + s.two + s.one + s.not_recommended, 0))::int, 0),
         p.save_overlap::int,
         case when p.save_term > p.rating_term then 'saved' else 'rating' end
  from scored p
  join public.profiles pr on pr.id = p.user_id
  cross join lateral public.profile_stats(p.user_id) s
  order by p.rating_term + p.save_term desc, p.overlap desc, p.save_overlap desc, p.user_id
  limit least(p_limit, 30)
$$;
revoke all on function public.taste_matches(int) from public, anon;
grant execute on function public.taste_matches(int) to authenticated;

-- 나와 여러 사람 — 앞 칸(평가 겹침)은 그대로 · 저장만 겹친 사람도 줄이 생김(overlap 0, similarity null)
-- place_ratings(166) 의 '취향 일치' 거르기는 overlap > 0 그대로라 결과가 바뀌지 않는다
drop function public.taste_with_many(uuid[]);
create function public.taste_with_many(p_others uuid[])
returns table (user_id uuid, overlap int, both_three int, similarity numeric, save_overlap int, reason text)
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
  )
  select p.user_id, p.overlap::int, p.both_three::int, round(p.similarity, 3), p.save_overlap::int,
         case when private.taste_save_term(p.save_overlap::int) > private.taste_rating_term(p.overlap::int, p.similarity)
              then 'saved' else 'rating' end
  from pairs p
$$;
revoke all on function public.taste_with_many(uuid[]) from public, anon;
grant execute on function public.taste_with_many(uuid[]) to authenticated;
