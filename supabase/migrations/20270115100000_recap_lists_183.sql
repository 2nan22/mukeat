-- 연말 결산 리스트 카드 (183, 177 결정 Q3) — 평가 10곳 미만 결산의 리스트 쪽 숫자를 한 번에
-- 모두 그해(한국 시간) · 나만 부른다. 남이 내 리스트를 저장 · 좋아요한 것은 사람 수만(누가인지는 안 줌) · 차단한 사이는 뺀다
-- made: 올해 만든 내 리스트(가져온 원본 리스트 포함) · added: 내 리스트에 올해 담긴 곳(가져오기 · 새로 고침 포함)
-- saved_others: 올해 저장해 지금도 저장해 둔 남의 리스트 · savers · likers: 올해 내 리스트를 저장 · 좋아요한 사람 수
-- top_saved: 올해 가장 많은 사람이 저장한 내 리스트 이름 · filled: 올해 담은 곳 2곳 이상인 내 리스트 상위 3
create function public.my_recap_lists(p_year int)
returns table (made int, added int, saved_others int, savers int, likers int, top_saved text, filled jsonb)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id),
  span as (
    select make_timestamptz(p_year, 1, 1, 0, 0, 0, 'Asia/Seoul') as a, make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'Asia/Seoul') as b
  ),
  mine as (select l.id, l.name, l.visibility, l.created_at from public.lists l where l.owner_id = (select id from me)),
  saves as (
    select s.list_id, s.user_id from public.saved_lists s join mine m on m.id = s.list_id, span
    where s.saved_at >= span.a and s.saved_at < span.b and s.user_id <> (select id from me)
      and s.user_id not in (select private.block_ids())
  ),
  filled as (
    select m.id, m.name, m.visibility, count(*)::int as n
    from mine m join public.list_items li on li.list_id = m.id, span
    where li.added_at >= span.a and li.added_at < span.b
    group by m.id, m.name, m.visibility
  )
  select
    (select count(*)::int from mine, span where mine.created_at >= span.a and mine.created_at < span.b),
    (select coalesce(sum(n), 0)::int from filled),
    (select count(*)::int from public.saved_lists s, span
      where s.user_id = (select id from me) and s.saved_at >= span.a and s.saved_at < span.b),
    (select count(distinct user_id)::int from saves),
    (select count(distinct r.user_id)::int from public.list_reactions r join mine m on m.id = r.list_id, span
      where r.kind = 'like' and r.created_at >= span.a and r.created_at < span.b
        and r.user_id <> (select id from me) and r.user_id not in (select private.block_ids())),
    (select m.name from saves s join mine m on m.id = s.list_id group by m.id, m.name order by count(distinct s.user_id) desc, m.name limit 1),
    coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'count', f.n, 'public', f.visibility = 'public') order by f.n desc, f.name)
      from (select * from filled where n >= 2 order by n desc, name limit 3) f
    ), '[]'::jsonb)
  where (select id from me) is not null
$$;
revoke all on function public.my_recap_lists(int) from public, anon;
grant execute on function public.my_recap_lists(int) to authenticated;
