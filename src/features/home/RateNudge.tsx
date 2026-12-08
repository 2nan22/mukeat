"use client";

import Link from "next/link";
import { useState } from "react";
import { Chevron } from "./HomeE2";
import { RATE_NUDGE_COOKIE, RATE_NUDGE_HIDE_S } from "./rateNudgeCookie";

// '다녀온 곳 기록하기' 회색 줄 — 평가는 권하기만, X 면 2주 숨김 (서버가 쿠키를 읽어 처음부터 안 그림)
export function RateNudge({ unrated }: { unrated: number }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const hide = () => {
    document.cookie = `${RATE_NUDGE_COOKIE}=1; Max-Age=${RATE_NUDGE_HIDE_S}; Path=/; SameSite=Lax`;
    setHidden(true);
  };
  return (
    <div className="mx-5 flex min-h-[52px] items-center rounded-[14px] bg-surface">
      <Link href="/rate" className="flex min-h-[52px] min-w-0 flex-1 items-center gap-2 pl-4">
        <span className="min-w-0 flex-1 truncate text-[16px] font-semibold tracking-[-0.015em]">다녀온 곳 기록하기</span>
        {/* 320px 에서는 숫자를 빼야 한 줄 */}
        <span className="shrink-0 text-meta text-muted max-[359px]:hidden">평가 전 {unrated.toLocaleString("ko-KR")}곳</span>
        <Chevron />
      </Link>
      <button type="button" onClick={hide} aria-label="다녀온 곳 기록하기 2주 동안 숨기기" className="flex size-11 shrink-0 items-center justify-center text-muted">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
