"use client";

import { useState } from "react";
import type { OpenDay, OpenStatus } from "@/domain/openHours";

// 가게 상세 주소 아래 영업시간 한 줄 (143) — 지금 상태 + 오늘 시간, 누르면 7일 · 정기 휴무 · 출처
// 카카오맵 · 네이버 지도 장소 화면처럼 상태 글자를 먼저, 열려 있으면 초록 대신 검정 굵게(브랜드 색은 주 버튼 몫)
export function HoursRow({ status, days, offInfo, url, today }: { status: OpenStatus | null; days: OpenDay[]; offInfo: string | null; url: string; today: { month: number; day: number } }) {
  const [open, setOpen] = useState(false);
  const todayRow = days.find((d) => d.month === today.month && d.day === today.day);
  const todayText = todayRow ? (todayRow.off ? null : todayRow.hours) : null;
  return (
    <div className="flex flex-col pt-1">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="-mx-1 flex min-h-11 items-center gap-2 px-1 text-left text-body">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="shrink-0 text-muted" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
          {status ? <span className={status.open ? "font-bold text-ink" : "font-bold text-ink-2"}>{status.label}</span> : <span className="font-bold text-ink-2">영업시간</span>}
          {status?.info ? <span className="text-ink-2">{status.info}</span> : todayText && <span className="text-ink-2">오늘 {todayText}</span>}
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-muted ${open ? "rotate-180" : ""}`} aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className="flex flex-col gap-3 pb-1 pl-6">
          <ul className="flex flex-col gap-2">
            {days.map((d) => {
              const isToday = d.month === today.month && d.day === today.day;
              return (
                <li key={`${d.month}-${d.day}`} className={`grid grid-cols-[4.5rem_1fr] gap-2 text-meta ${isToday ? "font-semibold text-ink" : "text-ink-2"}`}>
                  <span className="tabular-nums">
                    {d.weekday} {d.month}/{d.day}
                  </span>
                  <span className="flex flex-col gap-0.5">
                    {d.off ? <span className="text-danger">휴무</span> : <span className="tabular-nums">{d.hours ?? "정보 없음"}</span>}
                    {d.breaks.map((b) => (
                      <span key={b} className="font-normal text-muted tabular-nums">
                        {b}
                      </span>
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
          {offInfo && <p className="text-meta leading-normal text-ink-2">정기 휴무 {offInfo}</p>}
          <p className="text-caption leading-normal text-muted">
            카카오맵 기준이라 실제와 다를 수 있어요.{" "}
            <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
              카카오맵에서 보기
            </a>
          </p>
        </div>
      )}
    </div>
  );
}
