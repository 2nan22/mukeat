-- 181 저장한 리스트를 내 지도에 · 181-2 핀 모양 — 볼 수 있는 리스트의 가게만 · 핀 설정은 나만
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email) values
  ('18111111-1111-1111-1111-111111111111', 'pin181-me@test.local'),
  ('18112222-2222-2222-2222-222222222222', 'pin181-owner@test.local'),
  ('18113333-3333-3333-3333-333333333333', 'pin181-other@test.local');
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine)
  select ('f1810000-0000-0000-0000-00000000000' || n)::uuid, 'naver', 'pin181-' || n, '가게' || n, 37.5, 127.0, 'korean' from generate_series(1, 3) n;
insert into public.lists (id, owner_id, name, visibility, icon) values
  ('f1811000-0000-0000-0000-000000000001', '18112222-2222-2222-2222-222222222222', '전체 공개', 'public', 'coffee'),
  ('f1811000-0000-0000-0000-000000000002', '18112222-2222-2222-2222-222222222222', '링크 공개', 'link', null);
insert into public.list_items (list_id, place_id) values
  ('f1811000-0000-0000-0000-000000000001', 'f1810000-0000-0000-0000-000000000001'),
  ('f1811000-0000-0000-0000-000000000001', 'f1810000-0000-0000-0000-000000000002'),
  ('f1811000-0000-0000-0000-000000000002', 'f1810000-0000-0000-0000-000000000003');
-- 주인이 매긴 등급 — 지도 가게 줄에 실리면 안 됨
insert into public.user_places (user_id, place_id, tier, visibility, note) values
  ('18112222-2222-2222-2222-222222222222', 'f1810000-0000-0000-0000-000000000001', 'three', 'public', '주인 메모');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"18111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
insert into public.saved_lists (user_id, list_id) values
  ('18111111-1111-1111-1111-111111111111', 'f1811000-0000-0000-0000-000000000001'),
  ('18111111-1111-1111-1111-111111111111', 'f1811000-0000-0000-0000-000000000002');

-- 저장하면 켜진 채 · 링크 공개도 찍힘
select is((select bool_and(on_map) from public.my_saved_lists()), true, '저장하면 지도에 켜진 채');
select is((select count(*)::int from public.saved_list_places()), 3, '전체 공개 · 링크 공개 리스트 가게 모두');
select is((select owner_icon from public.my_saved_lists() where name = '전체 공개'), 'coffee', '주인 모양이 따라옴');
select ok(pg_get_function_result('public.saved_list_places()'::regprocedure) !~ '\m(tier|note|visibility)\M', '가게 줄에 주인 등급 · 메모 칸 없음');

-- 켜고 끄기 · 내 핀은 내 줄에만
update public.saved_lists set on_map = false, pin_color = 'navy', pin_icon = 'none' where list_id = 'f1811000-0000-0000-0000-000000000002';
select is((select on_map from public.my_saved_lists() where name = '링크 공개'), false, '끄면 꺼짐');
select is((select pin_icon from public.my_saved_lists() where name = '링크 공개'), 'none', '내가 고른 모양 없음');
select throws_ok($$update public.saved_lists set pin_color = 'red' where list_id = 'f1811000-0000-0000-0000-000000000001'$$, '23514', null, '등급 색은 못 고름');

-- 남은 내 저장을 못 봄
select set_config('request.jwt.claims', '{"sub":"18113333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is((select count(*)::int from public.saved_lists), 0, '남의 저장은 안 보임');
select is((select count(*)::int from public.saved_list_places()), 0, '남의 저장 가게도 안 보임');
update public.saved_lists set on_map = false where user_id = '18111111-1111-1111-1111-111111111111';

-- 리스트 모양 — 주인만, 정해진 것만
select set_config('request.jwt.claims', '{"sub":"18112222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select throws_ok($$update public.lists set icon = 'spoon' where id = 'f1811000-0000-0000-0000-000000000002'$$, '23514', null, '숟가락 · 깃발은 모양에 없음');
update public.lists set icon = 'night' where id = 'f1811000-0000-0000-0000-000000000002';
select is((select icon from public.list_meta('f1811000-0000-0000-0000-000000000002')), 'night', '주인은 모양을 바꿈');
reset role;
select is((select on_map from public.saved_lists where list_id = 'f1811000-0000-0000-0000-000000000001'), true, '남이 내 저장을 끄지 못함');
set local role authenticated;

-- 비회원도 /l 에서 주인 핀을 봄
set local role anon;
select is((select icon from public.list_meta('f1811000-0000-0000-0000-000000000001')), 'coffee', '비회원도 주인 모양');
set local role authenticated;

-- 등급 핀 설정 — 나만
select set_config('request.jwt.claims', '{"sub":"18111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select lives_ok($$select public.set_pin_style('{"tier":"spoon","want_color":"blue","want_icon":"heart"}')$$, '등급 핀 설정 저장');
select is(public.my_pin_style() ->> 'want_icon', 'heart', '내 설정을 읽음');
select throws_ok($$select public.set_pin_style('{"tier":"star"}')$$, '23514', null, '모르는 값은 거절');
select throws_ok($$select public.set_pin_style('{"three_color":"blue"}')$$, '23514', null, '모르는 칸은 거절');
select set_config('request.jwt.claims', '{"sub":"18113333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is(public.my_pin_style(), '{}'::jsonb, '남의 설정은 안 보임');

-- 주인이 비공개로 돌리면 가게는 빠지고 id 만 남음
reset role;
update public.lists set visibility = 'private' where id = 'f1811000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"18111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select count(*)::int from public.saved_list_places() where list_id = 'f1811000-0000-0000-0000-000000000001'), 0, '비공개로 돌린 리스트 가게는 빠짐');
select is((select array_agg(x) from public.my_hidden_saved_lists() x), array['f1811000-0000-0000-0000-000000000001'::uuid], '볼 수 없게 된 리스트는 id 만');

select * from finish();
rollback;
