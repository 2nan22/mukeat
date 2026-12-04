-- 올린 프로필 사진 남겨 두기 (144, 사용자 '사진은 남겨두고') — 이름 글자 · 캐릭터를 골라도 사진은 지우지 않는다
-- photo_path 는 올린 사진(본인만 봄), avatar_url 은 지금 보이는 사진(공개 칸 그대로) — 사진을 고르면 둘이 같다
alter table public.profiles add column photo_path text;
alter table public.profiles
  add constraint profiles_photo_path check (photo_path is null or photo_path ~ ('^' || id::text || '/[A-Za-z0-9_-]{1,40}\.(webp|jpg)$'));
update public.profiles set photo_path = avatar_url where avatar_url is not null;

-- 공개 칸(20261203120000)에 넣지 않아 남은 직접 못 읽는다 — 본인 것만 이 함수로
create function public.my_photo_path() returns text
  language sql stable security definer set search_path = ''
  as $$ select photo_path from public.profiles where id = (select auth.uid()) $$;
revoke execute on function public.my_photo_path() from public, anon;
grant execute on function public.my_photo_path() to authenticated;
