-- 전체 QA 97 남은 것 (150) — 사용자 키로 직접 쓰면 규칙을 건너뛰던 칸을 서버만 쓰게

-- R09 가입 단계 · 약관 칸(nickname_set_at · terms_agreed_at · terms_version)
-- 직접 채우면 닉네임 정하기 · 약관 동의 화면 없이 통과됐다. 쓰기는 서버 동작(로그인 확인 뒤 서비스 키)만
-- 줄 만들기는 가입 트리거(handle_new_user, security definer)가 하므로 insert 도 거둔다
revoke insert, update on public.profiles from anon, authenticated;
grant update (nickname, bio, avatar_url, photo_path, push_off, growth_character, feed_open_at, feed_visit_at, feed_seen_at, default_visibility)
  on public.profiles to authenticated;

-- R12 가져온 원본 기록 — 읽은 때 · 실패 횟수 · 상태를 되돌려 새벽 새로 고침 몫(하루 60개)을 차지하던 것
-- 기록 · 고치기는 서버(가져오기 · 새로 고침 · 새벽 작업)만. 지우기(연결 끊기 · 리스트 지우기)는 그대로 내 줄만
revoke insert, update on public.import_sources from anon, authenticated;
drop policy "가져온 리스트 기록은 내가 씀" on public.import_sources;
drop policy "가져온 리스트 기록은 내가 고침" on public.import_sources;
