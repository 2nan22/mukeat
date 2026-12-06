-- 3차 QA 153 — 프로필 사진은 서버만 쓰기(T04) · 차단 사이 레벨 줄 숨김(T06)
-- 권한을 거두는 변경이라 운영은 코드 먼저, 그 뒤 이 마이그레이션 (57 순서 규칙)

-- T04 프로필 사진 — 사용자 키로 avatars 에 직접 올리거나 avatar_url · photo_path 를 직접 지정하면
-- 기기 줄이기(정사각 320px JPEG, 위치 정보 없음)와 서버 확인을 건너뛰었다. 올리기 · 두 칸 쓰기는 서버(서비스 키)만
-- 내 폴더 읽기 · 지우기 정책은 그대로 (탈퇴 때 찾아 지우기)
drop policy "프로필 사진 올리기는 내 폴더에만" on storage.objects;
revoke update (avatar_url, photo_path) on public.profiles from authenticated;

-- T06 레벨 공개 줄 — profiles 처럼 나를 차단한 사람의 줄은 안 보이게. 비회원 · 차단 없는 사이는 그대로
drop policy "보이기로 둔 캐릭터는 누구나" on public.growth_public;
create policy "보이기로 둔 캐릭터는 비회원도" on public.growth_public for select to anon using (shown);
create policy "보이는 캐릭터는 나를 차단한 사람 것 빼고" on public.growth_public for select to authenticated
  using (shown and not private.hidden_from_me(user_id));
