# 179 운영 안정 · 속도

> 177 전수 QA 항목 C01 · C02 · C03 · C04 · C06 (docs/qa/177/findings.json) · 결정 Q9 '모두 보여 주기' (사용자 '추천대로' 2026-12-10)
> 먼저 읽기: `.claude/CLAUDE.md` · `vault/rules/coding/_common.md` · `nextjs.md` · `react.md` · `testing.md`

## 성공 기준
- C03 새벽 크론 — 정리(약속 위치 · 알림 90일 · transit_legs 30일 · api_usage 90일)가 외부 확인보다 먼저 · 외부 확인은 시작부터 200초 예산, 넘으면 남은 곳은 건너뛰고 detail 에 수 · 건너뛴 곳은 확인 시각 그대로(다음 날 먼저)
- C02 프로필 가고 싶은 곳 — 1000곳 넘어도 모두 · 탭 숫자는 count head
- C01 · C06 — /map 등 첫 JS 에 zod · proj4 없음, /rate/[placeId] 에 supabase-js 없음 · 빌드 전후 묶음 크기 수치
- C04 — page.test.tsx 원인 고침 · vitest 20번 연속 통과

## 꼭지
1. C03 크론 순서 · 시간 예산 → 단위 시험 · db 시험(건너뛴 곳 시각 유지, 무동작 치환으로 실패 확인)
2. C02 가고 싶은 곳 모두 → db 시험 1000곳 넘김
3. C01 상수 · 링크 판별 작은 파일로 · C06 늦게 불러오기 → 빌드 묶음 비교
4. C04 시험 정리 → 20번 연속

## 범위 밖
- 178 악용 · 180 흐름 항목
