# 178 악용 막기 · 권한

> 먼저 읽기: `.claude/CLAUDE.md` · `vault/rules/coding/_common.md` · `nextjs.md` · `react.md` · `testing.md` · `git_workflow.md`
> 항목 원문 `docs/qa/177/findings.json` (S01 · I10 · S03 · S04 · S05 · C05, S02 는 I10 의 also) · 결정 Q7 · Q8 (사용자 '추천대로' 2026-12-10)

## 성공 기준
- 전에는 되던 악용이 이제 거절 — 항목마다 pgTAP 한 묶음(`supabase/tests/database/abuse_guard178.test.sql`)
    - S01 주인이 lists.published_at · created_at 직접 쓰기 거절 · 미래 updated_at · list_items.added_at 은 지금으로
    - I10 · S02 새 계정(가입 7일 미만 또는 평가 5곳 미만) 평가는 팔로우 안 한 사람의 뭐 먹지 raters 에서 빠짐 · 많이 저장된 리스트 저장 수에서 빠짐
    - S03 사용자 키로 imported_items insert · update 거절(지우기는 그대로)
    - S04 차단하면 서로의 리스트에 단 좋아요 · 별로예요 지움 · 푸시 '외 N명'도 차단 사이 뺌
    - S05 비회원 키로 profiles · follows 직접 select 거절, 사람 단위 함수로는 됨 · 비회원 /u · /u/follows · /l · /p 화면 그대로(캡처)
    - C05 recent_public_lists 없음 · 앱 죽은 함수 셋 없음
- `next typegen` 뒤 tsc · eslint · vitest · pgTAP 통과

## 꼭지
1. 마이그레이션 A(코드보다 먼저) — 시각 트리거 · 새 계정 한 곳(private.settled_rater) · eat_candidates · popular_public_lists · after_block · 사람 단위 함수 → 검증: pgTAP
2. 코드 — imported_items 쓰기 서버 키 · restorePlaces 시각 · 좋아요 푸시 수 · 프로필 · 팔로우 조회 함수로 · 죽은 함수 정리 → 검증: tsc · vitest · 비로그인 캡처
3. 마이그레이션 B(코드 뒤) — 권한 거두기(lists 칸 · imported_items · anon profiles · follows) · recent_public_lists 지움 → 검증: pgTAP
4. 기록 — CLAUDE.md 마일스톤 · SESSION_LOG

## 범위 밖
- 166 의 네 함수(place_ratings · place_covers · my_rater_standing · onboarding_people)를 새 계정 한 곳 함수로 바꾸기 — 같은 글 그대로 둠
- growth_public anon 쓰기 권한(RLS 로 막힘) · dev 머지 · 운영 반영
