"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useBackClose } from "@/lib/nav/useBackClose";
import { LoginButtons } from "./LoginButtons";

// 로그인 안 한 사람이 저장 · 평가를 누르면 그 자리에 뜨는 시트 (117) — 닫으면 보던 화면 그대로, 로그인 뒤엔 next 로 돌아와 이어서
export function LoginSheet({ title, next, onClose }: { title: string; next: string; onClose: () => void }) {
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => sheet.current?.focus(), []);
  useBackClose(true, onClose);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45" onClick={onClose}>
      <section
        ref={sheet}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-sheet-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="relative flex w-full max-w-[480px] flex-col gap-3 rounded-t-[20px] bg-white px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] outline-none"
      >
        <span aria-hidden="true" className="mx-auto block h-1 w-9 rounded-full bg-line-strong" />
        <button type="button" onClick={onClose} aria-label="닫기" className="absolute top-2 right-2 flex size-11 items-center justify-center text-muted">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <span className="flex flex-col gap-1 pt-3">
          <h2 id="login-sheet-title" className="text-[20px] font-bold tracking-[-0.02em] whitespace-pre-line">{title}</h2>
          <span className="text-meta text-muted">처음이면 자동으로 가입돼요</span>
        </span>
        <div className="flex flex-col gap-2.5 pt-2">
          <LoginButtons next={next} />
        </div>
      </section>
    </div>,
    document.body,
  );
}
