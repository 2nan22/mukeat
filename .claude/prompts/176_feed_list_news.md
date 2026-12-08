# 176 피드와 홈에 리스트 소식

> 기획안: https://claude.ai/artifact/D5RrFGJT2A28LK4c3mM7te (사본 side-session-notes/…/identity/plan.md) · 결정 10개 사용자 '추천대로' 2026-12-08
> 먼저 읽기: `.claude/CLAUDE.md` · `vault/rules/coding/_common.md` · `nextjs.md` · `react.md` · `testing.md`

## 배경
- 결정 10: 168 출시 준비 앞 — 정체성이 바뀐 것이 피드에서 보여야 함

## 성공 기준
- '팔로잉 새 평가' › '팔로잉 새 소식' — '○○님이 리스트를 만들었어요' · '3곳을 담았어요' · 평가와 섞어 시간순
- 링크 · 비공개 리스트는 소식 없음 · 차단 사이 없음 · 담기 여러 번은 하루 한 묶음
- 홈 얼굴 줄 · 피드 탭 모두

## 꼭지
1. 시안 › 디자인팀 › 사용자 검토 · 답 전 구현 안 함
2. 소식 데이터(list_items 기반 함수) → pgTAP
3. 피드 카드 · 홈 섹션 → 캡처

## 범위 밖
- 가게 단위 리스트 수 · 좋아요 순 순위
