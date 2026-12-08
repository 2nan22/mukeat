-- 가고 싶은 곳 공개 (164) — 켠 사람 · 팔로워 · 차단 아님일 때만, 가고 싶은 곳만, 칸 자체는 공개 읽기 불가
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- 주인 O · 팔로워 F · 남 N · 차단된 팔로워 B
insert into auth.users (id, email) values
  ('c164a000-0000-0000-0000-000000000164', 'wl-o@test.local'),
  ('c164b000-0000-0000-0000-000000000164', 'wl-f@test.local'),
  ('c164c000-0000-0000-0000-000000000164', 'wl-n@test.local'),
  ('c164d000-0000-0000-0000-000000000164', 'wl-b@test.local');

insert into public.places (id, source, source_place_id, name, lat, lng, address, cuisine)
select ('e1640000-0000-0000-0000-00000000000' || i)::uuid, 'naver', 'wl164-' || i, '가게' || i, 37.5, 127.0, '서울 성동구 성수이로 ' || i, 'korean'
from generate_series(1, 4) i;

-- 1 · 2 가고 싶은 곳 · 3 평가 전 · 4 2숟가락 — F 는 1 을 이미 저장
insert into public.user_places (user_id, place_id, tier) values
  ('c164a000-0000-0000-0000-000000000164', 'e1640000-0000-0000-0000-000000000001', 'want_to_go'),
  ('c164a000-0000-0000-0000-000000000164', 'e1640000-0000-0000-0000-000000000002', 'want_to_go'),
  ('c164a000-0000-0000-0000-000000000164', 'e1640000-0000-0000-0000-000000000003', 'unrated'),
  ('c164b000-0000-0000-0000-000000000164', 'e1640000-0000-0000-0000-000000000001', 'two');
insert into public.user_places (user_id, place_id, tier, visibility) values
  ('c164a000-0000-0000-0000-000000000164', 'e1640000-0000-0000-0000-000000000004', 'two', 'public');
insert into public.follows (follower_id, followee_id) values
  ('c164b000-0000-0000-0000-000000000164', 'c164a000-0000-0000-0000-000000000164'),
  ('c164d000-0000-0000-0000-000000000164', 'c164a000-0000-0000-0000-000000000164');
insert into public.blocks (blocker_id, blocked_id) values ('c164a000-0000-0000-0000-000000000164', 'c164d000-0000-0000-0000-000000000164');

create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', u || '-0000-0000-0000-000000000164', 'role', 'authenticated')::text, true)
$$;
create function pg_temp.seen() returns int language sql as $$
  select count(*)::int from public.profile_wishlist('c164a000-0000-0000-0000-000000000164')
$$;

set local role authenticated;

select pg_temp.as_user('c164b000');
select is(pg_temp.seen(), 0, '끈 사람의 가고 싶은 곳은 팔로워도 못 봄');
select pg_temp.as_user('c164a000');
select is(public.my_wishlist_shown(), false, '기본은 꺼짐');
select is(pg_temp.seen(), 2, '본인은 꺼도 자기 가고 싶은 곳을 봄');
select public.set_wishlist_shown(true);
select is(public.my_wishlist_shown(), true, '켜기는 본인 줄에');

select pg_temp.as_user('c164b000');
select results_eq($$select place_id::text, my_tier from public.profile_wishlist('c164a000-0000-0000-0000-000000000164') order by place_id$$,
  $$values ('e1640000-0000-0000-0000-000000000001', 'two'), ('e1640000-0000-0000-0000-000000000002', null::text)$$,
  '팔로워는 가고 싶은 곳만(평가 전 · 평가한 곳 없음) + 내 등급');
select pg_temp.as_user('c164c000');
select is(pg_temp.seen(), 0, '팔로워가 아니면 빈 결과');
select pg_temp.as_user('c164d000');
select is(pg_temp.seen(), 0, '차단 사이면 팔로우가 남아 있어도 빈 결과');

select pg_temp.as_user('c164b000');
select throws_ok($$select wishlist_shown from public.profiles where id = 'c164a000-0000-0000-0000-000000000164'$$, '42501', null, '켬 여부는 남이 직접 못 읽음');
select public.set_wishlist_shown(false);
select pg_temp.as_user('c164a000');
select is(public.my_wishlist_shown(), true, '남이 부른 끄기는 자기 줄만 바꿈');

reset role;
set local role anon;
select throws_ok($$select * from public.profile_wishlist('c164a000-0000-0000-0000-000000000164')$$, '42501', null, '비로그인은 부를 수 없음');

select * from finish();
rollback;
