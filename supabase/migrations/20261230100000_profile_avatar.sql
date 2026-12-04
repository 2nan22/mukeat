-- 프로필 사진 (139) — 캐릭터 대신 내 사진을 프로필 이미지로
-- 경로 '<사용자>/<파일>.webp' · 기기에서 정사각 320px 로 줄여 올린다 · 누구나 보는 프로필이라 공개 버킷

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 512 * 1024, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

create policy "프로필 사진 올리기는 내 폴더에만" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "프로필 사진 지우기는 내 것만" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- 공개 버킷이라 주소로는 누구나 보지만, 목록(옛 사진 · 탈퇴 때 찾아 지우기)은 내 폴더만
create policy "프로필 사진 내 폴더는 내가 봄" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- avatar_url 은 내 폴더의 사진 경로만 — 바깥 주소(추적 그림 등) · 남의 사진을 못 넣게
alter table public.profiles
  add constraint profiles_avatar_path check (avatar_url is null or avatar_url ~ ('^' || id::text || '/[A-Za-z0-9_-]{1,40}\.(webp|jpg)$'));
