"use client";

import { useState } from "react";
import { extraOffs, groupHours, type OpenDay, type OpenStatus, type WeeklyHours } from "@/domain/openHours";

const DOT: Record<OpenStatus["kind"], string> = { open: "bg-open", break: "bg-line-strong", before: "bg-line-strong", closed: "bg-line-strong", off: "bg-danger" };
const EXTRA_SHOWN = 3;

// 가게 상세 주소 아래 영업시간 한 줄 (143 · 145 A안, Fable 팀장 시안 https://claude.ai/artifact/K2a8AfPjCaRxAvUtkTvfBC)
// 글자는 검정, 상태 색은 앞의 작은 점에만(영업 중 초록 · 쉬는 중 회색 · 휴무 빨강) — 주황은 주 버튼 몫
// 펼치면 같은 시간 요일끼리 묶은 표 · 정기 휴무 · 이번 주만 쉬는 날 · 그 밖의 휴무 · 출처
export function HoursRow({ status, days, weekly, offInfo, url, today }: { status: OpenStatus | null; days: OpenDay[]; weekly: WeeklyHours[]; offInfo: string | null; url: string; today: { month: number; day: number } }) {
  const [open, setOpen] = useState(false);
  const [allOffs, setAllOffs] = useState(false);
  const { groups, dayOffs } = groupHours(weekly, days, today);
  const extras = extraOffs(offInfo);
  const shownExtras = allOffs ? extras : extras.slice(0, EXTRA_SHOWN);
  return (
    <div className="flex flex-col pt-1">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="-mx-1 flex min-h-11 items-center gap-2 px-1 text-left text-body">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="shrink-0 text-muted" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {status ? (
            <>
              <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${DOT[status.kind]}`} />
              <span className="shrink-0 font-bold text-ink">{status.label}</span>
              {status.info && (
                <>
                  <span aria-hidden="true" className="h-3 w-px shrink-0 bg-line-strong" />
                  <span className="sr-only">, </span>
                  <span className="truncate text-ink-2">{status.info}</span>
                </>
              )}
            </>
          ) : (
            <span className="font-semibold text-ink-2">영업시간 보기</span>
          )}
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-muted ${open ? "rotate-180" : ""}`} aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className="flex flex-col gap-3 pb-1 pl-6">
          <ul className="flex flex-col gap-2.5">
            {weekly.length > 0
              ? groups.map((g) => (
                  <Row key={g.label} label={g.label} today={g.today}>
                    {g.hours ? (
                      <>
                        <span>{g.hours}</span>
                        {g.breaks.map((b) => (
                          <span key={b} className="text-meta font-normal text-muted">
                            {b}
                          </span>
                        ))}
                      </>
                    ) : (
                      <span className="text-danger">정기 휴무</span>
                    )}
                  </Row>
                ))
              : // 기본 영업시간이 없는 곳은 날짜별 그대로
                days.map((d) => (
                  <Row key={`${d.month}-${d.day}`} label={`${d.month}/${d.day} (${d.weekday})`} today={d.month === today.month && d.day === today.day}>
                    {d.off ? <span className="text-danger">휴무</span> : <span>{d.hours ?? "정보 없음"}</span>}
                    {!d.off &&
                      d.breaks.map((b) => (
                        <span key={b} className="text-meta font-normal text-muted">
                          {b}
                        </span>
                      ))}
                  </Row>
                ))}
            {weekly.length > 0 &&
              dayOffs.map((d) => (
                <Row key={d.label} label={d.label} today={d.today}>
                  <span className="text-danger">이날만 휴무</span>
                </Row>
              ))}
          </ul>
          {extras.length > 0 && (
            <p className="text-meta leading-normal text-ink-2">
              휴무일 {shownExtras.join(", ")}
              {extras.length > EXTRA_SHOWN && !allOffs && (
                <>
                  {` 외 ${extras.length - EXTRA_SHOWN}일 `}
                  <button type="button" onClick={() => setAllOffs(true)} className="underline underline-offset-2">
                    모두 보기
                  </button>
                </>
              )}
            </p>
          )}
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

function Row({ label, today, children }: { label: string; today: boolean; children: React.ReactNode }) {
  return (
    <li className={`grid grid-cols-[6.5rem_1fr] gap-2 text-meta tabular-nums ${today ? "font-bold text-ink" : "text-ink-2"}`}>
      <span className="flex items-center gap-1.5">
        {label}
        {today && <span className="rounded-[6px] bg-ink px-1.5 text-[11px] leading-[18px] font-bold text-white">오늘</span>}
      </span>
      <span className="flex flex-col gap-0.5">{children}</span>
    </li>
  );
}
