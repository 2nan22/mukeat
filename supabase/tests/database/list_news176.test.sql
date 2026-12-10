-- 리스트 소식 (176) — 만들었어요 한 번 · 3곳 미만 없음 · 비공개 때 담은 곳 · 하루 묶음 · 뺀 곳 · 셋 이상 묶음 · 가져오기
-- · 링크로 바꾸면 사라짐 · 차단 · 별로예요 · 내 소식 없음 · 좋아한 팔로잉에서 차단 제외
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (id, email) values
  ('a1760001-0000-0000-0000-000000000000', 'ln176-o@test.local'),  -- 리스트 주인
  ('a1760002-0000-0000-0000-000000000000', 'ln176-b@test.local'),  -- 같은 날 셋 공개
  ('a1760003-0000-0000-0000-000000000000', 'ln176-w@test.local'),  -- 보는 사람 · o b z k 팔로우
  ('a1760004-0000-0000-0000-000000000000', 'ln176-k@test.local'),  -- 좋아요 누름 · 나중에 w 가 차단
  ('a1760005-0000-0000-0000-000000000000', 'ln176-z@test.local');  -- 같은 날 둘 공개 · 나중에 w 가 차단
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine)
select ('b1760000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid, 'naver', 'ln176-p' || i, '가게' || i, 37.5, 127.0, 'korean'
from generate_series(1, 12) i;
insert into public.follows (follower_id, followee_id) values
  ('a1760003-0000-0000-0000-000000000000', 'a1760001-0000-0000-0000-000000000000'),
  ('a1760003-0000-0000-0000-000000000000', 'a1760002-0000-0000-0000-000000000000'),
  ('a1760003-0000-0000-0000-000000000000', 'a1760004-0000-0000-0000-000000000000'),
  ('a1760003-0000-0000-0000-000000000000', 'a1760005-0000-0000-0000-000000000000'),
  ('a1760001-0000-0000-0000-000000000000', 'a1760003-0000-0000-0000-000000000000');
insert into public.lists (id, owner_id, name, visibility) values
  ('c1760000-0000-0000-0000-000000000001', 'a1760001-0000-0000-0000-000000000000', '공개', 'public'),
  ('c1760000-0000-0000-0000-000000000002', 'a1760001-0000-0000-0000-000000000000', '비공개', 'private'),
  ('c1760000-0000-0000-0000-000000000003', 'a1760001-0000-0000-0000-000000000000', '두 곳', 'public'),
  ('c1760000-0000-0000-0000-000000000011', 'a1760002-0000-0000-0000-000000000000', '묶음1', 'private'),
  ('c1760000-0000-0000-0000-000000000012', 'a1760002-0000-0000-0000-000000000000', '묶음2', 'private'),
  ('c1760000-0000-0000-0000-000000000013', 'a1760002-0000-0000-0000-000000000000', '묶음3', 'private'),
  ('c1760000-0000-0000-0000-000000000021', 'a1760005-0000-0000-0000-000000000000', '둘1', 'public'),
  ('c1760000-0000-0000-0000-000000000022', 'a1760005-0000-0000-0000-000000000000', '둘2', 'public'),
  ('c1760000-0000-0000-0000-000000000031', 'a1760003-0000-0000-0000-000000000000', '내 것', 'public');

-- 공개 리스트 — 두 곳까지는 소식 없음, 세 번째에 만들었어요
insert into public.list_items (list_id, place_id) values
  ('c1760000-0000-0000-0000-000000000001', 'b1760000-0000-0000-0000-000000000001'),
  ('c1760000-0000-0000-0000-000000000001', 'b1760000-0000-0000-0000-000000000002'),
  ('c1760000-0000-0000-0000-000000000003', 'b1760000-0000-0000-0000-000000000001'),
  ('c1760000-0000-0000-0000-000000000003', 'b1760000-0000-0000-0000-000000000002');
select is((select published_at from public.lists where id = 'c1760000-0000-0000-0000-000000000001'), null, '두 곳일 땐 만들었어요 시각 없음');
insert into public.list_items (list_id, place_id) values ('c1760000-0000-0000-0000-000000000001', 'b1760000-0000-0000-0000-000000000003');
select isnt((select published_at from public.lists where id = 'c1760000-0000-0000-0000-000000000001'), null, '세 번째 곳에서 만들었어요 시각');

-- 비공개 때 담은 곳은 셈하지 않음 · 공개로 바꾸면 만들었어요
insert into public.list_items (list_id, place_id)
select 'c1760000-0000-0000-0000-000000000002', ('b1760000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid from generate_series(1, 4) i;
select is((select count(*)::int from public.list_items where list_id = 'c1760000-0000-0000-0000-000000000002' and news), 0, '비공개 때 담은 곳은 소식 아님');
update public.lists set visibility = 'public' where id = 'c1760000-0000-0000-0000-000000000002';
select isnt((select published_at from public.lists where id = 'c1760000-0000-0000-0000-000000000002'), null, '3곳 넘은 비공개를 전체 공개로 바꾸면 만들었어요');

-- 껐다 켜도 다시 안 냄
update public.lists set published_at = now() - interval '3 days' where id = 'c1760000-0000-0000-0000-000000000001';
update public.list_items set added_at = now() - interval '3 days' where list_id = 'c1760000-0000-0000-0000-000000000001';
update public.lists set visibility = 'private' where id = 'c1760000-0000-0000-0000-000000000001';
update public.lists set visibility = 'public' where id = 'c1760000-0000-0000-0000-000000000001';
select is((select published_at from public.lists where id = 'c1760000-0000-0000-0000-000000000001'), now() - interval '3 days', '공개를 껐다 켜도 만들었어요 시각 그대로');

-- 하루 묶음 — 어제 세 번 담기(오전 둘 · 저녁 하나), 그제 하나, 가져오기로 담긴 곳(news false)
insert into public.list_items (list_id, place_id, added_at) values
  ('c1760000-0000-0000-0000-000000000001', 'b1760000-0000-0000-0000-000000000004', ((now() at time zone 'Asia/Seoul')::date - 1 + time '10:00') at time zone 'Asia/Seoul'),
  ('c1760000-0000-0000-0000-000000000001', 'b1760000-0000-0000-0000-000000000005', ((now() at time zone 'Asia/Seoul')::date - 1 + time '10:01') at time zone 'Asia/Seoul');
insert into public.list_items (list_id, place_id, added_at) values
  ('c1760000-0000-0000-0000-000000000001', 'b1760000-0000-0000-0000-000000000006', ((now() at time zone 'Asia/Seoul')::date - 1 + time '23:50') at time zone 'Asia/Seoul'),
  ('c1760000-0000-0000-0000-000000000001', 'b1760000-0000-0000-0000-000000000007', ((now() at time zone 'Asia/Seoul')::date - 2 + time '09:00') at time zone 'Asia/Seoul');
insert into public.list_items (list_id, place_id, news) values
  ('c1760000-0000-0000-0000-000000000001', 'b1760000-0000-0000-0000-000000000008', false);

-- 묶음 — b 가 같은 날 셋 공개 · z 는 둘
insert into public.list_items (list_id, place_id)
select l, ('b1760000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid
from unnest(array['c1760000-0000-0000-0000-000000000011', 'c1760000-0000-0000-0000-000000000012', 'c1760000-0000-0000-0000-000000000013',
                  'c1760000-0000-0000-0000-000000000021', 'c1760000-0000-0000-0000-000000000022', 'c1760000-0000-0000-0000-000000000031']::uuid[]) l,
     generate_series(1, 3) i;
update public.lists set visibility = 'public' where owner_id = 'a1760002-0000-0000-0000-000000000000';
insert into public.list_reactions (user_id, list_id, kind) values
  ('a1760004-0000-0000-0000-000000000000', 'c1760000-0000-0000-0000-000000000002', 'like');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1760003-0000-0000-0000-000000000000","role":"authenticated"}', true);

select is((select count(*)::int from public.list_news() where list_id = 'c1760000-0000-0000-0000-000000000003'), 0, '3곳 미만 리스트는 소식 없음');
select is((select count(*)::int from public.list_news() where list_id = 'c1760000-0000-0000-0000-000000000001' and kind = 'created'), 1, '만들었어요는 한 번');
select is((select array_agg(added order by at desc) from public.list_news() where list_id = 'c1760000-0000-0000-0000-000000000001' and kind = 'added'),
  array[3, 1], '담았어요는 하루 한 카드(어제 3곳 · 그제 1곳), 가져오기로 담긴 곳은 안 셈');
select is((select at from public.list_news() where list_id = 'c1760000-0000-0000-0000-000000000001' and kind = 'added' order by at desc limit 1),
  ((now() at time zone 'Asia/Seoul')::date - 1 + time '23:50') at time zone 'Asia/Seoul', '카드 자리는 그날 마지막으로 담은 때');
select is((select jsonb_array_length(places) from public.list_news() where list_id = 'c1760000-0000-0000-0000-000000000001' and kind = 'added' order by at desc limit 1),
  3, '새로 담긴 곳 3곳');
select is((select points -> 0 ->> 'placeId' from public.list_news() where list_id = 'c1760000-0000-0000-0000-000000000001' and kind = 'added' order by at limit 1),
  'b1760000-0000-0000-0000-000000000007', '사진은 이번에 담긴 곳 먼저');
select is((select count(*)::int from public.list_news() where list_id = 'c1760000-0000-0000-0000-000000000002' and kind = 'added'), 0, '비공개 때 담은 곳은 담았어요 카드 없음');
select is((select row(kind, jsonb_array_length(lists))::text from public.list_news() where owner_id = 'a1760002-0000-0000-0000-000000000000'),
  '(bundle,3)', '같은 날 셋 공개는 한 카드로 묶음');
select is((select count(*)::int from public.list_news() where owner_id = 'a1760005-0000-0000-0000-000000000000' and kind = 'created'), 2, '둘은 묶지 않음');
select is((select count(*)::int from public.list_news() where owner_id = 'a1760003-0000-0000-0000-000000000000'), 0, '내 리스트 소식은 내 피드에 없음');
select is((select following_likes from public.list_news() where list_id = 'c1760000-0000-0000-0000-000000000002'), 1, '좋아한 팔로잉 수');

-- 이어 받기 — 앞 쪽 마지막 소식 다음부터 겹치지 않게
select is((select count(*)::int from public.list_news(null, 3)) + (select count(*)::int from public.list_news(
  (select at from public.list_news(null, 3) order by at limit 1), 50,
  (select owner_id from public.list_news(null, 3) order by at, owner_id, key collate "C" limit 1),
  (select key from public.list_news(null, 3) order by at, owner_id, key collate "C" limit 1))),
  (select count(*)::int from public.list_news()), '쪽을 나눠 받아도 빠지거나 겹치지 않음');

-- 뺀 곳은 빼고 셈 · 모두 빼면 카드 없음
reset role;
delete from public.list_items where list_id = 'c1760000-0000-0000-0000-000000000001' and place_id = 'b1760000-0000-0000-0000-000000000005';
delete from public.list_items where list_id = 'c1760000-0000-0000-0000-000000000001' and place_id = 'b1760000-0000-0000-0000-000000000007';
set local role authenticated;
select is((select array_agg(added order by at desc) from public.list_news() where list_id = 'c1760000-0000-0000-0000-000000000001' and kind = 'added'),
  array[2], '뺀 곳은 빼고 세고, 다 뺀 날은 카드 없음');

-- 좋아한 팔로잉에서 차단한 사람 빼기
reset role;
insert into public.blocks (blocker_id, blocked_id) values ('a1760003-0000-0000-0000-000000000000', 'a1760004-0000-0000-0000-000000000000');
set local role authenticated;
select is((select following_likes from public.list_news() where list_id = 'c1760000-0000-0000-0000-000000000002'), 0, '차단한 사람의 좋아요는 안 셈');
select is((select liked_faces from public.list_news() where list_id = 'c1760000-0000-0000-0000-000000000002'), '{}'::uuid[], '차단한 사람 얼굴 없음');

-- 차단 사이 — 팔로우가 남아 있어도 소식 없음 (양쪽 모두)
reset role;
insert into public.blocks (blocker_id, blocked_id) values ('a1760005-0000-0000-0000-000000000000', 'a1760003-0000-0000-0000-000000000000');
set local role authenticated;
select is((select count(*)::int from public.list_news() where owner_id = 'a1760005-0000-0000-0000-000000000000'), 0, '나를 차단한 사람 소식 없음');

-- 링크로 바꾸면 사라짐
reset role;
update public.lists set visibility = 'link' where id = 'c1760000-0000-0000-0000-000000000002';
set local role authenticated;
select is((select count(*)::int from public.list_news() where list_id = 'c1760000-0000-0000-0000-000000000002'), 0, '링크로 바꾸면 소식이 사라짐');

-- 별로예요 누른 리스트는 뺌
select public.set_list_reaction('c1760000-0000-0000-0000-000000000001', 'dislike');
select is((select count(*)::int from public.list_news() where list_id = 'c1760000-0000-0000-0000-000000000001'), 0, '별로예요 누른 리스트는 소식 없음');

-- 남(팔로우 안 한 사람)에겐 없음 · 소식 함수는 로그인만
select set_config('request.jwt.claims', '{"sub":"a1760004-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select count(*)::int from public.list_news()), 0, '팔로우하지 않은 사람 소식은 없음');
reset role;
set local role anon;
select throws_ok($$select * from public.list_news()$$, '42501', null, '비회원은 못 부름');

select * from finish();
rollback;
