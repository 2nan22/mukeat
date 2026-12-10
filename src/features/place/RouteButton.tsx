"use client";

import { Sheet } from "@/components/ui/Sheet";
import { useState } from "react";
import { SourceMark } from "@/components/brand/BrandLogo";
import { MapAppLink } from "@/components/ui/MapAppLink";
import type { MapLink, RouteApp } from "@/domain/mapLinks";

// 길찾기 — 어느 지도 앱으로 갈지 고른다 (75). 마지막으로 고른 앱을 맨 위에(기기에 기억)
const APPS: { app: RouteApp; label: string }[] = [
  { app: "kakao", label: "카카오맵" },
  { app: "naver", label: "네이버 지도" },
  { app: "google", label: "구글 지도" },
];
const LAST_KEY = "mk_route_app";

function readLast(): RouteApp | null {
  try {
    const v = localStorage.getItem(LAST_KEY);
    return v === "kakao" || v === "naver" || v === "google" ? v : null;
  } catch {
    return null;
  }
}

export function RouteButton({ links, className, label, children }: { links: Record<RouteApp, MapLink>; className?: string; label?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState<RouteApp | null>(null);
  const pick = (app: RouteApp) => {
    try {
      localStorage.setItem(LAST_KEY, app);
    } catch {}
    setOpen(false);
  };
  const ordered = last ? [...APPS].sort((a, b) => Number(b.app === last) - Number(a.app === last)) : APPS;
  return (
    <>
      <button
        type="button"
        aria-label={label}
        onClick={() => {
          setLast(readLast());
          setOpen(true);
        }}
        className={className}
      >
        {children}
      </button>
      {open && (
        <Sheet title="어떤 앱으로 길찾기 할까요?" onClose={() => setOpen(false)} className="gap-1">
          {ordered.map(({ app, label }) => (
            <div key={app} onClickCapture={() => pick(app)}>
              <MapAppLink link={links[app]} className="flex min-h-14 items-center gap-3 text-body font-semibold text-ink">
                <SourceMark source={app} size={24} />
                <span className="flex-1">{label}</span>
                {app === last && <span className="text-meta font-normal text-muted">최근 사용</span>}
              </MapAppLink>
            </div>
          ))}
        </Sheet>
      )}
    </>
  );
}
