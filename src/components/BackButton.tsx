"use client";

import { useLeave } from "@/lib/nav/useLeave";

export function BackButton({ fallback, kind = "back", className = "" }: { fallback: string; kind?: "back" | "close"; className?: string }) {
  const leave = useLeave(fallback);
  return (
    <button type="button" onClick={leave} aria-label={kind === "back" ? "뒤로" : "닫기"} className={`flex size-11 shrink-0 items-center justify-center ${className}`}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {kind === "back" ? <path d="M15 5l-7 7 7 7" /> : <path d="M6 6l12 12M18 6L6 18" />}
      </svg>
    </button>
  );
}

// 글자 버튼 모양의 뒤로 — 왔던 화면이 있으면 뒤로 가 같은 화면이 기록에 두 번 쌓이지 않게
export function LeaveTextButton({ fallback, className, children }: { fallback: string; className?: string; children: React.ReactNode }) {
  const leave = useLeave(fallback);
  return (
    <button type="button" onClick={leave} className={className}>
      {children}
    </button>
  );
}
