# 139_profile_image — 프로필 이미지 고르기 · 사진 올리기 · 캐릭터 공개 정리

## 0. 진입 전 필수
- `.claude/vault/rules/coding/_common.md` · `react.md` · `nextjs.md` · `testing.md` · `git_workflow.md`
- `.claude/CLAUDE.md` 결정 기록 캐릭터 자리 (132 ~ 136) · 12-04 검토 https://claude.ai/artifact/LLQqEvvyEAStF2L788cmP4
- `dev` 에서 `feat/139_profile_image` 분기

## 1. 세션 목표 (성공 기준)
사용자 결정(2026-12-04): 안 고른 사람도 고른 사람과 같게 보임 · 누구나 설정에서 캐릭터 노출을 끌 수 있음 · 프로필 사진으로 바꿀 수 있음(사진 올리기 새로)

끝난 상태:
- 프로필 수정(/my/edit) 에 프로필 이미지 — 캐릭터 · 내 사진 · 이름 글자 셋 중 하나. 설정에 그 화면으로 가는 줄
- 내 사진은 기기에서 정사각 320px 로 줄여 올림(avatars 저장소, 내 폴더만), 바꾸면 옛 파일 지움, 탈퇴 때 지움
- profiles.avatar_url 은 `<내 id>/<이름>.webp` 경로만 받음(DB 제약) — 남의 주소 · 바깥 주소 금지
- 안 고른 사람도 평가 저장 때 레벨을 새로 씀(낡은 레벨 없앰) · 성장 화면 캐릭터 표시 스위치는 모두에게
- 채우기 방어(검토 C): 로그인한 요청에서만, profiles 에 있는 id 만, 프로필 화면은 사람 확인 뒤

## 2. 진행 현황
### 1. DB — avatars 저장소 · 정책 · avatar_url 제약 → 검증: db 시험
### 2. 서버 — 채우기 방어 · 낡은 레벨 · avatarLooks 사진 → 검증: vitest · tsc
### 3. 화면 — 프로필 이미지 고르기 · 사진 올리기 · 설정 줄 · Avatar 사진 → 검증: 캡처
### 4. 기록

## 3. 범위 밖
- 처리방침에 프로필 사진 항목(141 에서 약관 버전과 함께)
- 사진 신고 · 검수
