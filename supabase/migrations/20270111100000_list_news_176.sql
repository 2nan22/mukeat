-- 176 피드와 홈에 리스트 소식 (시안 결정 사용자 '추천대로' 2026-12-10)
-- 소식 두 종류 — 만들었어요(처음 전체 공개이면서 3곳 이상이 된 때 한 번) · 담았어요(전체 공개인 동안 직접 담은 곳, 리스트마다 한국 시간 하루 한 카드)
-- 팔로잉 소식만 · 내 소식 없음 · 차단 사이 없음 · 지금 전체 공개인 리스트만 · 별로예요 · 추천 제외(list_unrecommended) 리스트는 뺌

-- 만들었어요 시각 — 트리거만 씀, 한 번 정하면 공개를 껐다 켜도 그대로(다시 소식을 내지 않음)
alter table public.lists add column published_at timestamptz;

-- 담았어요로 셀 곳 — 담을 때 전체 공개였고 가져오기 · 새벽 새로 고침이 아닌 곳(가져오기 코드가 false 로 넣음)
-- 옛 행은 언제 공개였는지 몰라 false, 새 행 기본은 true 를 트리거가 공개 여부와 맞춤 · 고치는 정책 없음(사용자 update 불가)
alter table public.list_items add column news boolean not null default false;
alter table public.list_items alter column news set default true;
create index list_items_news_idx on public.list_items (list_id, added_at desc) where news;

create function public.on_list_item_news() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.news := new.news and exists (select 1 from public.lists l where l.id = new.list_id and l.visibility = 'public');
  return new;
end;
$$;
revoke execute on function public.on_list_item_news() from public, anon, authenticated;
create trigger list_items_news before insert on public.list_items for each row execute function public.on_list_item_news();

-- 3곳이 되는 순간(전체 공개 중) — 한 번에 여러 곳을 넣어도 문장 하나에 한 번
create function public.on_list_items_publish() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.lists l set published_at = now()
  where l.id in (select distinct n.list_id from new_items n)
    and l.published_at is null and l.visibility = 'public'
    and (select count(*) from public.list_items li where li.list_id = l.id) >= 3;
  return null;
end;
$$;
revoke execute on function public.on_list_items_publish() from public, anon, authenticated;
create trigger list_items_publish after insert on public.list_items
  referencing new table as new_items for each statement execute function public.on_list_items_publish();

-- 전체 공개로 바꾸는 순간(이미 3곳 이상)
create function public.on_list_publish() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.published_at is null and new.visibility = 'public'
     and (select count(*) from public.list_items li where li.list_id = new.id) >= 3 then
    new.published_at := now();
  end if;
  return new;
end;
$$;
revoke execute on function public.on_list_publish() from public, anon, authenticated;
create trigger lists_publish before update of visibility on public.lists for each row execute function public.on_list_publish();

-- 이미 전체 공개인 3곳 이상 리스트 — 만든 때를 만들었어요로 (배포 날 맨 위로 몰리지 않게 옛 시각)
update public.lists l set published_at = l.created_at
where l.visibility = 'public' and (select count(*) from public.list_items li where li.list_id = l.id) >= 3;

-- 리스트 소식 — 시각 › 사람 › key 순, 앞 쪽 마지막 소식 다음부터(p_before*)
-- kind: created(만들었어요) · added(담았어요) · bundle(같은 사람 같은 날 만들었어요 셋 이상, '리스트 N개를 공개했어요')
-- places: created 는 담긴 곳 앞 3곳, added 는 그날 담은 곳 3곳 · points: 사진 고를 곳(added 는 그날 담은 곳 먼저) 12곳
-- 숫자: total 담긴 곳 · added 그날 담아 지금도 남은 곳 · saves 저장 수 · following_likes 좋아한 팔로잉(차단 제외)
create function public.list_news(p_before timestamptz default null, p_limit int default 20, p_before_owner uuid default null, p_before_key text default null)
returns table (kind text, at timestamptz, key text, owner_id uuid, owner_nickname text, list_id uuid, list_name text,
               total int, added int, saves int, saved boolean, following_likes int, liked_faces uuid[], places jsonb, points jsonb, lists jsonb)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id),
  v as (
    select l.id, l.owner_id, l.name, l.published_at,
           (l.published_at at time zone 'Asia/Seoul')::date as day0
    from public.lists l
    join public.follows f on f.followee_id = l.owner_id and f.follower_id = (select id from me)
    where l.visibility = 'public' and l.published_at is not null
      and not private.is_blocked((select id from me), l.owner_id)
      and not private.list_unrecommended(l.id, l.owner_id)
  ),
  created as (
    select v.id, v.owner_id, v.day0,
           greatest(v.published_at, coalesce((
             select max(li.added_at) from public.list_items li
             where li.list_id = v.id and li.news and li.added_at >= v.published_at
               and (li.added_at at time zone 'Asia/Seoul')::date = v.day0), v.published_at)) as at
    from v
  ),
  heavy as (
    select c.owner_id, c.day0 from created c group by c.owner_id, c.day0 having count(*) >= 3
  ),
  added as (
    select li.list_id as id, v.owner_id, (li.added_at at time zone 'Asia/Seoul')::date as day, max(li.added_at) as at, count(*)::int as n
    from public.list_items li join v on v.id = li.list_id
    where li.news and (li.added_at at time zone 'Asia/Seoul')::date > v.day0
    group by li.list_id, v.owner_id, (li.added_at at time zone 'Asia/Seoul')::date
  ),
  events as (
    select 'created'::text as kind, c.at, 'c:' || c.id::text as key, c.owner_id, c.id as list_id, null::date as day, 0 as n
    from created c where not exists (select 1 from heavy h where h.owner_id = c.owner_id and h.day0 = c.day0)
    union all
    select 'bundle', max(c.at), 'b:' || c.day0::text, c.owner_id, null, c.day0, count(*)::int
    from created c join heavy h on h.owner_id = c.owner_id and h.day0 = c.day0
    group by c.owner_id, c.day0
    union all
    select 'added', a.at, 'a:' || a.id::text || ':' || a.day::text, a.owner_id, a.id, a.day, a.n from added a
  ),
  page as (
    select e.* from events e
    where p_before is null
       or (e.at, e.owner_id, e.key collate "C")
          < (p_before, coalesce(p_before_owner, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid), coalesce(p_before_key, '~') collate "C")
    order by e.at desc, e.owner_id desc, e.key collate "C" desc
    limit greatest(least(p_limit, 50), 0)
  )
  select p.kind, p.at, p.key, p.owner_id, pr.nickname, p.list_id, l.name,
         (select count(*)::int from public.list_items li where li.list_id = p.list_id),
         p.n,
         (select count(*)::int from public.saved_lists s where s.list_id = p.list_id),
         exists (select 1 from public.saved_lists s where s.list_id = p.list_id and s.user_id = (select id from me)),
         (select count(*)::int from public.list_reactions lr
          join public.follows f on f.followee_id = lr.user_id and f.follower_id = (select id from me)
          where lr.list_id = p.list_id and lr.kind = 'like' and lr.user_id not in (select private.block_ids())),
         coalesce((select array_agg(x.user_id order by x.created_at desc) from (
           select lr.user_id, lr.created_at from public.list_reactions lr
           join public.follows f on f.followee_id = lr.user_id and f.follower_id = (select id from me)
           where lr.list_id = p.list_id and lr.kind = 'like' and lr.user_id not in (select private.block_ids())
           order by lr.created_at desc limit 3) x), '{}'),
         coalesce((
           select jsonb_agg(jsonb_build_object('placeId', pl.id, 'name', pl.name, 'cuisine', pl.cuisine, 'foodKind', pl.food_kind) order by x.added_at desc, x.place_id)
           from (select li.place_id, li.added_at from public.list_items li
                 where li.list_id = p.list_id
                   and (p.kind = 'created' or (li.news and (li.added_at at time zone 'Asia/Seoul')::date = p.day))
                 order by li.added_at desc, li.place_id limit 3) x
           join public.places pl on pl.id = x.place_id), '[]'::jsonb),
         coalesce((
           select jsonb_agg(jsonb_build_object('placeId', pl.id, 'cuisine', pl.cuisine) order by x.first desc, x.added_at desc, x.place_id)
           from (select li.place_id, li.added_at,
                        (p.kind = 'added' and li.news and (li.added_at at time zone 'Asia/Seoul')::date = p.day) as first
                 from public.list_items li where li.list_id = p.list_id
                 order by 3 desc, li.added_at desc, li.place_id limit 12) x
           join public.places pl on pl.id = x.place_id), '[]'::jsonb),
         case when p.kind = 'bundle' then (
           select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name,
                    'count', (select count(*)::int from public.list_items li where li.list_id = v.id)) order by c.at desc, v.id)
           from created c join v on v.id = c.id where c.owner_id = p.owner_id and c.day0 = p.day) end
  from page p
  join public.profiles pr on pr.id = p.owner_id
  left join public.lists l on l.id = p.list_id
  order by p.at desc, p.owner_id desc, p.key collate "C" desc
$$;
revoke execute on function public.list_news(timestamptz, int, uuid, text) from public, anon;
grant execute on function public.list_news(timestamptz, int, uuid, text) to authenticated;
