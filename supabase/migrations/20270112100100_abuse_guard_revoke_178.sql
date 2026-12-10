-- 178 권한 거두기 — 코드 배포 뒤 (20270112100000 이 먼저, 코드가 people_public · follow_counts · follow_people 과 서버 키 원본 기록 쓰기로 바뀐 뒤)
-- 코드가 먼저가 아니면: 비회원 프로필 · 팔로우 화면이 비고, 가져오기 · 새로 고침의 원본 기록 쓰기가 실패한다

-- S01 리스트 시각 칸은 사용자가 못 씀(트리거가 이미 막지만 권한도) — 쓰는 칸만 다시 줌
revoke insert, update on public.lists from anon, authenticated;
grant insert (owner_id, name, description, visibility, color, source, source_list_id) on public.lists to authenticated;
-- source · source_list_id 는 연결 끊기(disconnect_import_source, 부르는 사람 권한)가 비움
grant update (name, description, visibility, color, updated_at, source, source_list_id) on public.lists to authenticated;

-- S03 원본 기록(imported_items)은 서버만 쓴다 — 가짜 원본 줄로 성장 점수를 얻지 못하게. 지우기(연결 끊기)는 그대로
revoke insert, update on public.imported_items from anon, authenticated;
drop policy "본인 원본만 추가" on public.imported_items;
drop policy "본인 원본만 수정" on public.imported_items;

-- S05 비회원은 profiles · follows 를 직접 읽지 못한다 — 사람 단위 함수로만 (결정 Q8). 로그인은 그대로
revoke select on public.profiles from anon;
revoke all on public.follows from anon;

-- C05 부르는 곳 없는 옛 함수 — 별로예요 · 추천 제외 거르기가 없는 옛 기준
drop function public.recent_public_lists(integer);
