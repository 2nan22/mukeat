"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

// 연말 결산 들어가는 줄 (70 · 94) — 12 · 1월, 그해 평가한 곳이 있을 때만 부르는 쪽에서 띄운다
// 내 기록 통계 줄은 늘 보임 · 홈은 탭바 위 배너(RecapFloat), 닫은 해는 기기에 기억
const key = (year: number) => `recap-hide-${year}`;
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
function isHidden(year: number): boolean {
  try {
    return localStorage.getItem(key(year)) === "1";
  } catch {
    return false;
  }
}

export function RecapBanner({ year, className = "" }: { year: number; className?: string }) {
  return (
    <Link href="/my/recap" className={`flex min-h-14 items-center justify-between gap-3 rounded-[16px] bg-[#17181c] py-3 pr-4 pl-4 text-white ${className}`}>
      <span className="flex min-w-0 flex-col">
        <span className="text-body font-bold">{year} 먹킷 결산</span>
        <span className="text-meta text-white/70">올해 다닌 곳을 카드로 돌아봐요</span>
      </span>
      <span className="shrink-0 text-meta font-bold">보기</span>
    </Link>
  );
}

// 홈 탭바 위 결산 배너 (128 · 183) — 한 줄 52px, 배너 전체를 누름 · 홈 순서는 일 년 내내 같게
// 홈을 내리면 숨어 리스트 카드를 덮지 않고, 맨 위로 오면 다시 · 닫거나 누르면 그해에는 다시 안 뜸
// 그 뒤로는 알림함 한 줄 · 내 기록 통계에서 들어간다
const TOP_SLACK = 24;
const subscribeScroll = (f: () => void) => {
  window.addEventListener("scroll", f, { passive: true });
  return () => window.removeEventListener("scroll", f);
};

export function RecapFloat({ year }: { year: number }) {
  const hidden = useSyncExternalStore(subscribe, () => isHidden(year), () => true);
  const scrolled = useSyncExternalStore(subscribeScroll, () => window.scrollY > TOP_SLACK, () => false);
  if (hidden) return null;
  const hide = () => {
    try {
      localStorage.setItem(key(year), "1");
    } catch {
      // 저장소를 못 쓰면 이번 화면에서만 닫히지 않는다
    }
    listeners.forEach((f) => f());
  };
  return (
    <div
      aria-hidden={scrolled || undefined}
      inert={scrolled}
      className={`transition-[opacity,transform] duration-200 motion-reduce:transition-none ${scrolled ? "pointer-events-none translate-y-3 opacity-0" : ""}`}
    >
      <div className="recap-float mx-3 mb-2.5 flex h-[52px] items-center rounded-[14px] bg-[#17181c] text-white shadow-[0_8px_20px_-8px_rgba(0,0,0,0.5)]">
        <Link href="/my/recap" onClick={hide} className="flex h-full min-w-0 flex-1 items-center gap-2 pl-4">
          <span className="min-w-0 flex-1 truncate text-[15px] font-bold tracking-[-0.015em]">{year} 먹킷 결산이 나왔어요</span>
          <span className="flex shrink-0 items-center gap-0.5 text-[14px] font-semibold">
            보기
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </span>
        </Link>
        <button type="button" aria-label="결산 배너 닫기" onClick={hide} className="flex size-11 shrink-0 items-center justify-center text-white/70">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </div>
  );
}

// 지난 결산 다시 보기 — 결산 철이 지나면 내 기록 통계 아래 한 줄
export function PastRecapLink({ year }: { year: number }) {
  return (
    <Link href={`/my/recap?year=${year}`} className="flex min-h-12 items-center justify-between rounded-[14px] border border-line px-4 text-body font-semibold text-ink">
      {year} 결산 다시 보기
      <span className="text-meta text-muted">보기</span>
    </Link>
  );
}
