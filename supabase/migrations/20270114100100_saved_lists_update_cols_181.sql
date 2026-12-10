-- 저장한 리스트 고치기는 본 시각 · 지도 켜고 끄기 · 내 핀 칸만 (181)
-- 표 단위 update 권한이면 list_id 를 바꿔 can_save_list 확인을 건너뛸 수 있었음
revoke update on public.saved_lists from authenticated, anon;
grant update (last_seen_at, on_map, pin_color, pin_icon) on public.saved_lists to authenticated;
