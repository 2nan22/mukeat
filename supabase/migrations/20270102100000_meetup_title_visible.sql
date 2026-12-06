-- 약속 이름에 보이는 글자가 하나는 있어야 (151, 96 QA P2) — 폭 없는 공백 · 채움 문자만으로 된 이름을 API 로 직접 넣던 것
-- 앱은 cleanMeetupTitle 이 이미 걸러 화면 동작은 그대로
alter table public.meetups
  add constraint meetups_title_visible check (title is null or title ~ '[^[:space:]​-‏⁠﻿ㅤᅟᅠ ]');
