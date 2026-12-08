# 175 취향 일치 새 식 — 평가 · 저장 · 리스트 반응

> 기획안: https://claude.ai/artifact/D5RrFGJT2A28LK4c3mM7te (사본 side-session-notes/…/identity/plan.md) · 결정 10개 사용자 '추천대로' 2026-12-08
> 먼저 읽기: `.claude/CLAUDE.md` · `vault/rules/coding/_common.md` · `nextjs.md` · `react.md` · `testing.md`

## 성공 기준
- 점수 = 1.0 × ln(1+평가 겹침) × 등급 유사도 + 0.6 × ln(1+저장 겹침) + 0.8 × ln(1+내가 좋아요한 그 사람 리스트 수) + 0.4 × ln(1+그 사람 리스트에서 내가 저장 · 담은 가게 수) — 가중치 상수 한 곳
- 별로예요를 누른 사람의 리스트 · 차단 사이는 0 · 가입 7일 미만 또는 저장 0곳 계정의 좋아요는 뺌 · 같은 사람 여러 리스트 좋아요는 log
- 이유 줄은 가장 큰 항 하나('같이 3숟가락 준 곳 4곳' · '내가 저장한 곳 12곳이 겹쳐요' · '이 사람 리스트를 3개 좋아했어요')
- qa-seed 로 순위 변화 확인 · 172 측정과 비교

## 꼭지
1. taste_matches · taste_with_many 반응 항 → pgTAP
2. 어뷰징 거르기 · 별로예요 빼기
3. 이유 줄 → 단위 시험 · 캡처

## 범위 밖
- 시안 B 한 장씩 넘기기
