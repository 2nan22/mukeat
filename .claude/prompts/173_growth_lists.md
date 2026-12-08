# 173 성장 점수 리스트 쪽으로

> 기획안: https://claude.ai/artifact/D5RrFGJT2A28LK4c3mM7te (사본 side-session-notes/…/identity/plan.md) · 결정 10개 사용자 '추천대로' 2026-12-08
> 먼저 읽기: `.claude/CLAUDE.md` · `vault/rules/coding/_common.md` · `nextjs.md` · `react.md` · `testing.md`

## 배경
- 지금 점수 대부분이 평가 · 사진 · 한 줄 평가 — 레벨이 평가를 밀어붙임 · 결정 9: 지금 레벨을 바닥으로 고정

## 성공 기준
- domain/growth.ts POINTS — 리스트 만들기 · 내 리스트가 남에게 저장됨 · 가져오기에 점수, 평가 · 사진 점수는 남기되 상한 낮춤
- 서버 집계(growth_of 등)에 리스트 항 · 앱 · 서버 같은 식
- 레벨 업 힌트(GrowthWatcher 등) 문구를 리스트 행동으로 — 문구는 사용자 검토 목록에 올림
- 기존 레벨이 내려가지 않음 — 지금 레벨 바닥 고정 · 운영 사용자 레벨 하락 0명 수 세기
- growth.test 통과

## 꼭지
1. 점수 식 · 바닥 고정 설계 → 단위 시험
2. 서버 집계 · growth_public 반영 → pgTAP · 로컬 수 세기
3. 힌트 문구 · 화면 → 캡처 · 사용자 검토

## 범위 밖
- 받은 좋아요 점수(174 뒤)
