# 138_search_snippet — 구글 검색 결과 설명 다듬기

## 0. 진입 전 필수
- `.claude/vault/rules/coding/_common.md` · `nextjs.md` · `git_workflow.md` 를 먼저 읽는다.
- `.claude/CLAUDE.md` 결정 기록 중 태그라인 · 한 줄 소개 (120 · 121) · 도메인 mukeat.com · Search Console (127) · 공유 미리보기 (115) 를 확인한다.
- `dev` 에서 `fix/138_search_snippet` 분기.

## 1. 세션 목표 (성공 기준)
사용자 피드백(2026-12-04): 구글에서 검색했을 때 나오는 설명이 별로다.

끝난 상태:
- 지금 구글 결과(제목 · 설명 · 사이트 이름)를 캡처하고, 왜 그렇게 나오는지 짚는다. 지금 `layout.tsx` 는 title '먹킷' · description ONE_LINER 하나뿐이고, 시작 화면 · 공개 화면마다 따로 정하지 않았다
- 상용 서비스(캐치테이블 · 다이닝코드 · 망고플레이트 · 당근 등) 검색 결과 문구를 조사해 제목 · 설명 후보 2 ~ 3개 + 추천을 시안으로 보이고, 사용자가 고른 뒤 넣는다
- 사이트 이름(WebSite 구조화 데이터) · 시작 화면 제목 · 설명 · 공개 화면(/p · /u · /l)의 제목 형식을 맞춘다
- Search Console 에서 다시 읽어 가도록 요청하는 방법을 사용자에게 안내한다(반영은 구글이 정함)

## 2. 추상화 전략
- 문구는 `components/brand/Wordmark.tsx` 의 이름 · 태그라인 · 한 줄 소개 상수에서 가져온다. 화면별 metadata 는 각 page 의 `generateMetadata`.

## 3. 진행 현황
### 1. 지금 결과 · 원인 → 검증: 캡처 · 원인 한 줄
### 2. 문구 후보 · 시안 → 검증: 사용자 선택
### 3. metadata · 구조화 데이터 → 검증: 빌드 결과 HTML 의 title · meta · JSON-LD 확인
### 4. 검토 아티팩트 · SESSION_LOG · CLAUDE.md

## 4. 범위 밖
- 광고 · 유료 검색
- 운영 배포 (사용자가 '배포해' 할 때)
