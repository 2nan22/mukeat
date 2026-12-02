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

// 홈 탭바 위 결산 배너 (128, 사용자 결정 — 맨 위 줄 대신) — 홈 순서는 일 년 내내 같게
// 아래에서 올라와 떠 있고 화면을 덮지 않는다 · 닫거나 '보기'를 누르면 그해에는 다시 안 뜸(맨 위 줄과 같은 기억)
// 그 뒤로는 알림함 한 줄 · 내 기록 통계에서 들어간다
export function RecapFloat({ year }: { year: number }) {
  const hidden = useSyncExternalStore(subscribe, () => isHidden(year), () => true);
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
    <div className="recap-float mx-3 mb-2.5 flex items-center rounded-[16px] bg-[#17181c] text-white shadow-[0_8px_24px_rgba(0,0,0,0.28)]">
      <Link href="/my/recap" onClick={hide} className="flex min-w-0 flex-1 items-center justify-between gap-3 py-3 pl-4 pr-1">
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body font-bold tracking-[-0.015em]">{year} 먹킷 결산</span>
          <span className="truncate text-meta text-white/70">올해 다닌 곳을 카드로 돌아봐요</span>
        </span>
        <span className="flex h-8 shrink-0 items-center rounded-full bg-white px-3 text-meta font-bold text-ink">보기</span>
      </Link>
      <button type="button" aria-label="결산 배너 닫기" onClick={hide} className="flex size-11 shrink-0 items-center justify-center text-white/70">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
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
