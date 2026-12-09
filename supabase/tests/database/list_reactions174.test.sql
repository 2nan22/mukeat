-- 리스트 좋아요 · 별로예요 (174) — 별로예요는 본인만 · 좋아한 사람은 주인만 · 남에게는 팔로잉만 · 누를 수 없는 곳 · 알림 · 푸시 · 추천 제외
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

insert into auth.users (id, email) values
  ('a174000a-0000-0000-0000-000000000000', 'lr174-o@test.local'),  -- 리스트 주인
  ('a174000b-0000-0000-0000-000000000000', 'lr174-a@test.local'),  -- 좋아요 누름
  ('a174000c-0000-0000-0000-000000000000', 'lr174-v@test.local'),  -- 별로예요 누름 · a 를 팔로우
  ('a174000d-0000-0000-0000-000000000000', 'lr174-x@test.local'),  -- 주인이 차단
  ('a174000e-0000-0000-0000-000000000000', 'lr174-y@test.local'),  -- 좋아요 누름 · 아무도 팔로우 안 함
  ('a174000f-0000-0000-0000-000000000000', 'lr174-w@test.local'),  -- 보는 사람 · 주인과 a 를 팔로우
  ('a1740010-0000-0000-0000-000000000000', 'lr174-r1@test.local'),
  ('a1740011-0000-0000-0000-000000000000', 'lr174-r2@test.local'),
  ('a1740012-0000-0000-0000-000000000000', 'lr174-r3@test.local');
insert into public.places (id, source, source_place_id, name, lat, lng, cuisine) values
  ('b1740000-0000-0000-0000-000000000001', 'naver', 'lr174-p1', '가', 37.5, 127.0, 'korean'),
  ('b1740000-0000-0000-0000-000000000002', 'naver', 'lr174-p2', '나', 37.5, 127.0, 'korean');
insert into public.lists (id, owner_id, name, visibility) values
  ('c1740000-0000-0000-0000-000000000001', 'a174000a-0000-0000-0000-000000000000', '공개', 'public'),
  ('c1740000-0000-0000-0000-000000000002', 'a174000a-0000-0000-0000-000000000000', '비공개', 'private'),
  ('c1740000-0000-0000-0000-000000000003', 'a174000a-0000-0000-0000-000000000000', '링크', 'link'),
  ('c1740000-0000-0000-0000-000000000004', 'a174000a-0000-0000-0000-000000000000', '협찬 섞임', 'public');
insert into public.user_places (user_id, place_id, tier, visibility, sponsored) values
  ('a174000a-0000-0000-0000-000000000000', 'b1740000-0000-0000-0000-000000000001', 'two', 'public', false),
  ('a174000a-0000-0000-0000-000000000000', 'b1740000-0000-0000-0000-000000000002', 'three', 'public', true);
insert into public.list_items (list_id, place_id) values
  ('c1740000-0000-0000-0000-000000000001', 'b1740000-0000-0000-0000-000000000001'),
  ('c1740000-0000-0000-0000-000000000004', 'b1740000-0000-0000-0000-000000000001'),
  ('c1740000-0000-0000-0000-000000000004', 'b1740000-0000-0000-0000-000000000002');
insert into public.follows (follower_id, followee_id) values
  ('a174000b-0000-0000-0000-000000000000', 'a174000a-0000-0000-0000-000000000000'),
  ('a174000c-0000-0000-0000-000000000000', 'a174000a-0000-0000-0000-000000000000'),
  ('a174000c-0000-0000-0000-000000000000', 'a174000b-0000-0000-0000-000000000000'),
  ('a174000f-0000-0000-0000-000000000000', 'a174000a-0000-0000-0000-000000000000'),
  ('a174000f-0000-0000-0000-000000000000', 'a174000b-0000-0000-0000-000000000000');
insert into public.blocks (blocker_id, blocked_id) values
  ('a174000a-0000-0000-0000-000000000000', 'a174000d-0000-0000-0000-000000000000');

set local role authenticated;

-- 누를 수 있는 곳 · 없는 곳
select set_config('request.jwt.claims', '{"sub":"a174000b-0000-0000-0000-000000000000","role":"authenticated"}', true);
select lives_ok($$select public.set_list_reaction('c1740000-0000-0000-0000-000000000001', 'like')$$, '공개 리스트에 좋아요');
select lives_ok($$select public.set_list_reaction('c1740000-0000-0000-0000-000000000003', 'like')$$, '링크 리스트에 좋아요');
select throws_ok($$select public.set_list_reaction('c1740000-0000-0000-0000-000000000002', 'like')$$, '42501', null, '못 보는(비공개) 리스트엔 못 누름');
select throws_ok($$insert into public.list_reactions (user_id, list_id, kind) values ('a174000b-0000-0000-0000-000000000000', 'c1740000-0000-0000-0000-000000000002', 'like')$$, '42501', null, '표에 직접 쓰지 못함');
select set_config('request.jwt.claims', '{"sub":"a174000a-0000-0000-0000-000000000000","role":"authenticated"}', true);
select throws_ok($$select public.set_list_reaction('c1740000-0000-0000-0000-000000000001', 'like')$$, '42501', null, '내 리스트엔 못 누름');
select set_config('request.jwt.claims', '{"sub":"a174000d-0000-0000-0000-000000000000","role":"authenticated"}', true);
select throws_ok($$select public.set_list_reaction('c1740000-0000-0000-0000-000000000001', 'like')$$, '42501', null, '차단 사이는 못 누름');

select set_config('request.jwt.claims', '{"sub":"a174000e-0000-0000-0000-000000000000","role":"authenticated"}', true);
select public.set_list_reaction('c1740000-0000-0000-0000-000000000001', 'like');
select set_config('request.jwt.claims', '{"sub":"a174000c-0000-0000-0000-000000000000","role":"authenticated"}', true);
select lives_ok($$select public.set_list_reaction('c1740000-0000-0000-0000-000000000001', 'dislike')$$, '별로예요');
select is((select kind from public.list_reactions where list_id = 'c1740000-0000-0000-0000-000000000001'), 'dislike', '내 반응은 내가 읽음');

-- 별로예요는 남이 못 읽음 — 주인도
select set_config('request.jwt.claims', '{"sub":"a174000a-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select count(*)::int from public.list_reactions), 0, '주인도 반응 줄을 직접 못 읽음');
select is((select array_agg(nickname is not null order by liked_at) from public.list_likers('c1740000-0000-0000-0000-000000000001')), array[true, true], '좋아한 사람은 좋아요 둘만 (별로예요 없음)');
select ok(not exists (select 1 from public.list_likers('c1740000-0000-0000-0000-000000000001') where user_id = 'a174000c-0000-0000-0000-000000000000'), '별로예요 누른 사람은 좋아한 사람 목록에 없음');
select is((select likes from public.list_reaction_summary('c1740000-0000-0000-0000-000000000001')), 2, '주인에게는 좋아요 수');
select set_config('request.jwt.claims', '{"sub":"a174000b-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select count(*)::int from public.list_reactions where user_id = 'a174000c-0000-0000-0000-000000000000'), 0, '남의 별로예요 못 읽음');
select is((select count(*)::int from public.list_likers('c1740000-0000-0000-0000-000000000001')), 0, '좋아한 사람 목록은 주인만');

-- 남에게는 팔로잉만 — 숫자는 좋아한 팔로잉 수 (전체 좋아요 2 중 팔로잉 a 하나)
select set_config('request.jwt.claims', '{"sub":"a174000c-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select row(mine, following_likes, faces, likes)::text from public.list_reaction_summary('c1740000-0000-0000-0000-000000000001')),
  '(dislike,1,{a174000b-0000-0000-0000-000000000000},)', '남에게는 내 반응 · 좋아한 팔로잉 수 · 얼굴만, 전체 수 없음');
select set_config('request.jwt.claims', '{"sub":"a174000f-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select liked_following from public.following_public_lists() where id = 'c1740000-0000-0000-0000-000000000001'), 1, '홈 카드 좋아한 팔로잉 수');
select is((select liked_faces from public.following_public_lists() where id = 'c1740000-0000-0000-0000-000000000001'), array['a174000b-0000-0000-0000-000000000000'::uuid], '홈 카드 얼굴은 좋아한 팔로잉만');

-- 추천 제외 — 별로예요 누른 리스트 · 협찬 섞인 리스트
select is((select array_agg(name) from public.following_public_lists()), array['공개'], '협찬 평가가 섞인 리스트는 팔로잉의 리스트에서 뺌');
select is((select count(*)::int from public.popular_public_lists(40) where id = 'c1740000-0000-0000-0000-000000000004'), 0, '협찬 섞인 리스트는 많이 저장된 리스트에서 뺌');
select set_config('request.jwt.claims', '{"sub":"a174000c-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select count(*)::int from public.following_public_lists()), 0, '별로예요 누른 리스트는 팔로잉의 리스트에서 뺌');
select is((select count(*)::int from public.popular_public_lists(40) where id = 'c1740000-0000-0000-0000-000000000001'), 0, '별로예요 누른 리스트는 많이 저장된 리스트에서 뺌');

-- 알림 — 좋아요만, 다시 눌러도 한 줄 · 풀리면 목록에서 빠짐
reset role;
select is((select count(*)::int from public.notifications where kind = 'list_like' and user_id = 'a174000a-0000-0000-0000-000000000000'), 3, '좋아요 셋(공개 둘 · 링크 하나)만 알림, 별로예요는 없음');
select ok(public.claim_list_like_push('a174000b-0000-0000-0000-000000000000', 'a174000a-0000-0000-0000-000000000000', 'c1740000-0000-0000-0000-000000000001'), '첫 푸시는 보냄');
select ok(not public.claim_list_like_push('a174000e-0000-0000-0000-000000000000', 'a174000a-0000-0000-0000-000000000000', 'c1740000-0000-0000-0000-000000000001'), '같은 리스트는 30분 안에 다시 안 보냄');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a174000b-0000-0000-0000-000000000000","role":"authenticated"}', true);
select public.set_list_reaction('c1740000-0000-0000-0000-000000000001', 'dislike');
select set_config('request.jwt.claims', '{"sub":"a174000a-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select count(*)::int from public.my_notifications() where kind = 'list_like' and list_name = '공개'), 1, '별로예요로 바꾸면 그 좋아요 알림은 빠짐');
select set_config('request.jwt.claims', '{"sub":"a174000b-0000-0000-0000-000000000000","role":"authenticated"}', true);
select public.set_list_reaction('c1740000-0000-0000-0000-000000000001', 'like');
reset role;
select is((select count(*)::int from public.notifications where kind = 'list_like' and actor_id = 'a174000b-0000-0000-0000-000000000000' and list_id = 'c1740000-0000-0000-0000-000000000001'), 1, '취소 뒤 다시 눌러도 알림 줄은 하나');
update public.lists set visibility = 'private' where id = 'c1740000-0000-0000-0000-000000000003';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a174000a-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select count(*)::int from public.my_notifications() where kind = 'list_like' and list_name = '링크'), 0, '비공개로 바꾼 리스트의 알림은 빠짐');

-- 광고 리스트 신고 — 못 보는 리스트 · 주인이 다른 신고는 막음, 서로 다른 3명이면 추천에서만 빠짐
select set_config('request.jwt.claims', '{"sub":"a1740010-0000-0000-0000-000000000000","role":"authenticated"}', true);
select throws_ok($$insert into public.reports (reporter_id, target_user, target_list, reason) values ('a1740010-0000-0000-0000-000000000000', 'a174000a-0000-0000-0000-000000000000', 'c1740000-0000-0000-0000-000000000002', 'list_ad')$$, '42501', null, '못 보는 리스트는 신고 못 함');
select throws_ok($$insert into public.reports (reporter_id, target_user, target_list, reason) values ('a1740010-0000-0000-0000-000000000000', 'a174000b-0000-0000-0000-000000000000', 'c1740000-0000-0000-0000-000000000001', 'list_ad')$$, '42501', null, '주인이 아닌 사람으로 신고 못 함');
insert into public.reports (reporter_id, target_user, target_list, reason) values ('a1740010-0000-0000-0000-000000000000', 'a174000a-0000-0000-0000-000000000000', 'c1740000-0000-0000-0000-000000000001', 'list_ad');
select set_config('request.jwt.claims', '{"sub":"a1740011-0000-0000-0000-000000000000","role":"authenticated"}', true);
insert into public.reports (reporter_id, target_user, target_list, reason) values ('a1740011-0000-0000-0000-000000000000', 'a174000a-0000-0000-0000-000000000000', 'c1740000-0000-0000-0000-000000000001', 'list_ad');
select set_config('request.jwt.claims', '{"sub":"a174000f-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select array_agg(name) from public.following_public_lists()), array['공개'], '신고 둘이면 그대로');
select set_config('request.jwt.claims', '{"sub":"a1740012-0000-0000-0000-000000000000","role":"authenticated"}', true);
insert into public.reports (reporter_id, target_user, target_list, reason) values ('a1740012-0000-0000-0000-000000000000', 'a174000a-0000-0000-0000-000000000000', 'c1740000-0000-0000-0000-000000000001', 'other');
select set_config('request.jwt.claims', '{"sub":"a174000f-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select count(*)::int from public.following_public_lists()), 0, '서로 다른 3명이 신고하면 팔로잉의 리스트에서 뺌');
select is((select count(*)::int from public.popular_public_lists(40) where id = 'c1740000-0000-0000-0000-000000000001'), 0, '많이 저장된 리스트에서도 뺌');
select is((select count(distinct list_name)::int from public.public_list('c1740000-0000-0000-0000-000000000001')), 1, '링크로는 그대로 열림');

select * from finish();
rollback;
