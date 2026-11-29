# 97 서비스 전체 QA · QC 와 남은 P2

> **QA 완료 2026-11-29** — 보고서 https://claude.ai/artifact/9NXoU1KUrkMZ4JrAbRXAhn · 목록 docs/qa/97/findings.json · P0 0 · P1 7 · P2 43
> 고칠 순서: 98 보안 · 공개 범위(R01 로그인 뒤 외부 이동 · R02 공유 리스트 비공개 등급 · R03 원본 공유 id 등 10건) › 99 P1 기능(R04 협찬 표시 · R05 동의 체크 · R06 폐업 확인 순서 · R07 결산 알림 주소) › 100 약속 흐름(아래 96 P2 포함) › 101 큰 데이터 · 속도 › 102 디자인 · 문구

> 2026-11-28 세션에서 넘김 — 토큰이 모자라 전체 QA 를 중간에 멈춤. 다음 세션에서 이어서 한다.
> 먼저 읽기: `.claude/CLAUDE.md` · `vault/rules/coding/_common.md` · `nextjs.md` · `react.md` · `testing.md`

## 목표
1. 서비스 전체 QA · QC — 발견 목록 `docs/qa/97/findings.json`(56 과 같은 형식) · 보고서 아티팩트
2. 아래 P2 중 고칠 것 고치기 → dev → 사용자 요청 시 운영

## 1. 전체 QA (멈춘 상태에서 다시)
- 범위: 전 화면 · 기능 (CLAUDE.md 마일스톤 · 결정 기록이 기대 동작). 56 결과(docs/qa/56/findings.json, https://claude.ai/artifact/2crd8N8pfXchmANpiLxhKA) 회귀도 함께
- 팀: 보안 · 데이터 / 기능 흐름 / 디자인 · 문구 / 성능 · 코드 — 병렬, 팀장이 걸러 P0 · P1 · P2
- 멈춘 시점 중간물(git 밖): `.playwright-mcp/qa97/`
    - 디자인 375px 캡처 약 180장 · `des-sweep-1~4.json`(화면별 점검 결과, 아직 안 걸러짐)
    - 기능 흐름 스크립트 `flow-*.js` — 세션 · 환경 파일은 지움, 쓰려면 shot2.js 첫 7줄로 다시
    - 이어서 할 때 des-sweep json 을 먼저 걸러 발견으로 옮기고 나머지 팀만 돌린다
- 지킬 것: 코드 수정 없이 발견만 · 외부 전송(카카오 공유 · 실제 가져오기 · 푸시) 금지 · db reset 금지 · 세션 값 파일에 남기지 않기

## 2. 96 QA 에서 남긴 P2 (팀장 보고 2026-11-28)
- [ ] 끝난 약속도 이름 바꾸기 가능 — 막을지 사용자 결정 (meet/[meetupId]/page.tsx editable, RLS 상태 조건 없음)
- [ ] 같은 약속 자동 이름이 홈 · 상세 · 목록에서 다름 — homeMeetup.homeTiles · MeetupCalendar.title() · 상세 title 한 곳으로
- [ ] 홈 미니 지도 첫 자리와 지도 탭 첫 자리가 다름 — HomeMiniMap 링크에 좌표(at) 넘기기
- [ ] 홈 미니 지도 묶음 핀이 위 가장자리 · 동네 이름표에 가림
- [ ] 많이 저장된 리스트 카드 'N곳' 배지가 썸네일 아이콘과 겹침 (ListThumb card)
- [ ] 지도 '이 화면에 N곳'이 새로 고침 앞뒤로 다름 — 원인 미확인 (qa96/map-3-zoomed*.png)
- [ ] 지도 마지막 자리가 계정과 안 묶임 — 키에 사용자 id
- [ ] DB 제약이 폭 없는 공백뿐인 약속 이름을 못 막음(API 직접 호출 때만)
- [ ] 오늘 변경 밖: 약속 목록 시간 '오후 7:00'(다른 화면 '저녁') · MeetupResults key 경고 · 링크 복사 뒤 반응 안 보임
- [ ] 정리: domain/meetup.ts 주석 위치 · MyHomeSections MyMap 설명 주석 · HomeSections 빈 줄
- [ ] 시험 빠진 곳: renameMeetup 액션 · getHomeMeetup 고르기 · readLastView 와 /map?list= 첫 자리

## 완료 기준
- findings.json · 보고서 아티팩트 · 사용자 검토
- 고친 P2 마다 커밋 · 단위 / DB 시험 통과(closure 1건은 원래 실패)

## 후보 작업 (사용자 요청 2026-11-28, 97 이후 별도 세션 가능)
- [ ] 약속 코스에 내 장소 밖의 가게도 담기
    - 지금: 코스 후보가 내 장소(가고 싶은 곳 · 다녀온 곳)와 추천 가게뿐
    - 바라는 것: 그 밖의 가게도 검색해 코스에 넣기
    - 실마리
        - 장소 만들기는 지금처럼 서버가 카카오에 다시 찾아 같은 가게일 때만 (upsertPlaces, 32) · 업종 FD6 · CE7
        - 약속 화면에는 이미 searchMeetupPlace(만날 곳 검색)가 있음 — 같은 검색 재사용 검토
        - set_meetup_course 의 장소 조건(내 장소 여부 등) 확인, 참여자 아무나 넣을 수 있게 할지
        - 담은 가게를 내 장소에 자동 저장할지는 사용자 결정 (기본은 저장 안 함 제안)
    - 화면: 코스 카드 · /meet/[id]/course 에 '가게 검색해서 담기' · 최대 5곳 규칙 그대로

## 98 결과 (2026-11-29)
- 고침: R01 · R02 · R03 · R09(닉네임 글자) · R11 · R13 · R14 · R15 — 마이그레이션 20261221100000_security_98 · 시험 safety/security98.db.test.ts
- 남김 (설계 필요)
    - [ ] R08 차단당한 쪽이 my_block_ids · is_blocked 로 차단 사실을 알 수 있음 — 앱 거르기가 이 함수를 써서 거르기를 서버 함수 안으로 옮겨야 함
    - [ ] R09 나머지 — nickname_set_at · terms_* 를 함수로만 쓰게(지금 앱이 사용자 클라이언트로 씀)
    - [ ] R12 import_sources 상태 칸(fail_count · last_synced_at) 직접 쓰기 — 새로 고침 쓰기를 서버 함수 · 서비스 키로

## 99 결과 (2026-11-29)
- 고침: R04 · R05 · R06 · R07 — 마이그레이션 20261222100000_sponsored_badge
- 남김: [ ] R37 폐업 확인 네이버 리스트 고르기를 imported_items 통째 읽기 대신 import_sources 에서 (옛 원본은 import_sources 기록이 없어 빠질 수 있음 — 판단 필요)

## 100 결과 (2026-11-29)
- 고침: R16 · R17 · R18 · R19 · R21 · R29
- 남김: [ ] R20 시트가 열린 채 폰 뒤로가기면 화면을 떠남(공용 시트에 기록 하나 쌓기, M) · [ ] R32 약속 화면 조회 5 ~ 6단 차례 대기 · 취향 기준 두 번 · 위 96 QA 약속 P2(자동 이름 통일 · 끝난 약속 이름 바꾸기 결정 · 목록 '오후 7:00' · MeetupResults key 경고 · 링크 복사 반응)
