-- 180 같은 가게 방문을 약속마다 따로 (177 결정 Q10 '약속마다 따로 남김')
-- 지금까지: 한 사람 한 가게에 방문 하나라 단골집을 다른 약속으로 또 가면 옛 방문에 합쳐져 날짜 · 약속 · 새 태그 알림이 어긋났다
-- 바꿈: 같은 약속 안 같은 가게만 하나. 약속 없는 방문(평가 화면 함께 간 사람)은 앱이 가게마다 하나를 고쳐 씀
--      약속 없는 방문을 DB 로 막지 않는 까닭 — 약속이 지워지면 meetup_id 가 비어(set null) 그 약속의 방문과 부딪혀 탈퇴가 막힘
alter table public.visits drop constraint visits_created_by_place_id_key;
alter table public.visits add constraint visits_created_by_place_id_meetup_id_key unique (created_by, place_id, meetup_id);
