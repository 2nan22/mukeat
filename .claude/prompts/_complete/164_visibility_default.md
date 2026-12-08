# 164 공개 범위 시작값

> 근거: 사용자 결정 2026-12-07 D2 · D3 · 시안 검토 질문 4 ~ 7 '추천대로'(2026-12-08)
> 시안 https://claude.ai/artifact/KUUWomes7DDdxu2dS6yFeT (s164) · 사양 사본 design163/spec.md 164 절 · review.md
> 먼저 읽기: `.claude/CLAUDE.md` · `vault/rules/coding/_common.md` · `nextjs.md` · `react.md` · `testing.md`

## 목표
첫 숟가락 때 한 번 묻고(팔로워 공개 미리 고름) 기본값으로 남긴다 · 가고 싶은 곳은 켠 사람만 팔로워에게.
- 성공 기준: 기본값이 없는 계정이 3 · 2 · 1숟가락 · 추천 안 함을 처음 저장하면 시트 › '이대로 저장' 한 번에 그 평가와 기본값 · 닫으면 저장 안 함 · 기본값이 있으면 안 뜸
- 가고 싶은 곳: 설정 스위치(기본 꺼짐) · 켠 사람 + 팔로워만 프로필 탭 · 평가 전은 어떤 경우에도 안 나감 · 가게 화면엔 없음

## 추상화
- 시트 하나 `FirstVisibilitySheet` — 평가 화면(저장 누를 때) · 빠르게 평가하기 · 163 숟가락 칸(등급 누를 때)이 같이 씀
- 저장은 기존 경로에 `makeDefault` 만 더함(saveRating · setTier · 163 rateImported)
- 가고 싶은 곳 읽기는 security definer `profile_wishlist(p_owner)` 한 곳 — 칸 `profiles.wishlist_shown` 은 공개 칸이 아님

## 꼭지
1. 첫 숟가락 시트 — RatingForm · QuickRate · VisibilitySheet 문구 맞춤 · 단위 시험
2. 가고 싶은 곳 공개 — 마이그레이션(칸 · 함수) · pgTAP(팔로워 아님 · 차단 · 끔 · 평가 전) · 설정 줄 · 프로필 탭
    - 검증: eslint · tsc · 375px 캡처

## 범위 밖
- 가게 화면에 가고 싶은 곳 이름 줄(질문 7 A: 프로필 탭만)
