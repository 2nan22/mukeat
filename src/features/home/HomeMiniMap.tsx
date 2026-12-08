"use client";

import { locationGranted } from "@/lib/geo/permission";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { densestFocus, nearMeFocus, type MapFocus } from "@/domain/mapFocus";
import { PlaceMap, type MapViewport, type MyLocation, type Pin } from "@/features/map/PlaceMap";
import { Chevron } from "./HomeE2";
import type { HomePoint } from "./myHome";

// 아래 흰 이름표(40px)에 핀이 가리지 않게 아래 여백을 크게
const PADDING = [12, 24, 56, 24] as const;
const noop = () => {};

// 홈 위쪽 회색 줄 아래 내 지도 144px — 제목 없이 이름표 '내 지도 N곳'. 화면에 들어올 때만 지도를 띄우고(SDK · 쿼터 아끼기),
// inert 로 만지거나 포커스가 들어가지 않게 — 띠 전체를 덮은 링크가 지금 보이는 자리 그대로 지도 탭으로
// 처음 보이는 곳: 위치 권한을 이미 줬고 둘레 3km 에 내 장소가 있으면 지금 위치, 아니면 장소가 가장 많이 모인 동네
export function HomeMapStrip({ points }: { points: HomePoint[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [me, setMe] = useState<MyLocation | null>(null);
  const [view, setView] = useState<MapViewport | null>(null);
  const pins: Pin[] = useMemo(() => points.map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, tier: p.tier })), [points]);

  useEffect(() => {
    const el = box.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        setFocus(densestFocus(points, el.clientWidth));
        setSeen(true);
        // 권한을 묻지는 않는다 — 이미 허용한 경우만
        void locationGranted().then((ok) => {
          if (!ok) return;
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
              const near = nearMeFocus(here, points, el.clientWidth);
              if (!near) return;
              setMe({ ...here, accuracy: pos.coords.accuracy });
              setFocus(near);
            },
            () => undefined,
            { maximumAge: 10 * 60 * 1000, timeout: 5000 },
          );
        });
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen, points]);

  // 첫 위치로 옮기기 전(SDK 기본 위치)에 오는 멈춤은 버린다
  const settled = useRef(false);
  const onView = useCallback(
    (v: MapViewport) => {
      if (!settled.current) {
        if (!focus || Math.abs(v.center.lat - focus.lat) > 0.002 || Math.abs(v.center.lng - focus.lng) > 0.002) return;
        settled.current = true;
      }
      setView(v);
    },
    [focus],
  );

  const count = `${points.length.toLocaleString("ko-KR")}곳`;
  return (
    <div className="relative mx-5 h-36 overflow-hidden rounded-[16px] bg-map-land">
      <div ref={box} inert aria-hidden="true" className="absolute inset-0 isolate">
        {seen && <PlaceMap pins={pins} selectedId={null} onSelect={noop} padding={PADDING} cluster focus={focus} refit="hidden" me={me} quiet onViewChange={onView} />}
      </div>
      <span aria-hidden="true" className="absolute right-3 bottom-2.5 left-3 z-10 flex h-10 items-center justify-between rounded-[10px] bg-white px-3 shadow-float">
        <span className="text-[16px] font-semibold tracking-[-0.015em]">내 지도</span>
        <span className="flex items-center gap-1 text-meta text-muted">
          {count}
          <Chevron />
        </span>
      </span>
      <Link href={view ? `/map?at=${view.center.lat.toFixed(5)},${view.center.lng.toFixed(5)},${view.level}` : "/map"} aria-label={`내 지도 열기, 저장 ${count}`} className="absolute inset-0 z-20" />
    </div>
  );
}
