"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useBackClose } from "@/lib/nav/useBackClose";

// 시트 머리 — 손잡이 · 제목 왼쪽 · 닫기 X(44px) · 회색 설명 한 줄. 두 줄 제목도 X 와 위가 맞게 위 정렬
// action: 제목 줄 오른쪽 X 앞 글자 버튼(초기화 등)
export function SheetHead({ id, title, subtitle, action, onClose, className = "" }: { id: string; title: ReactNode; subtitle?: ReactNode; action?: ReactNode; onClose: () => void; className?: string }) {
  return (
    <div className={`flex shrink-0 flex-col ${className}`}>
      <span aria-hidden="true" className="mx-auto block h-1 w-9 rounded-full bg-line-strong" />
      <div className="flex items-start justify-between gap-2 pt-1">
        <h2 id={id} className="min-w-0 pt-2 text-[20px] leading-[1.4] font-bold tracking-[-0.02em] whitespace-pre-line">
          {title}
        </h2>
        <span className="flex shrink-0 items-center">
          {action}
          <button type="button" onClick={onClose} aria-label="닫기" className="-mr-2 flex size-11 shrink-0 items-center justify-center text-muted">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </span>
      </div>
      {subtitle && <p className="line-clamp-2 text-meta text-muted">{subtitle}</p>}
    </div>
  );
}

// 아래에서 올라오는 시트 — Esc · 바깥 누르기 · X · 폰 뒤로가기로 닫힘, 제목 id 를 aria-labelledby 로
// flush: 안쪽이 가장자리까지 닿는 목록(댓글 · 좋아한 사람)이면 좌우 여백을 머리에만 · focusKey: 단계가 바뀌면 다시 시트에 초점
// backClose false: 닫으면서 화면을 떠나는 시트 — 쌓은 기록을 걷는 뒤로가기가 떠나는 이동과 겹치지 않게
export function Sheet({
  title,
  subtitle,
  action,
  onClose,
  children,
  className = "",
  flush = false,
  busy,
  focusKey,
  backClose = true,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  flush?: boolean;
  busy?: boolean;
  focusKey?: string;
  backClose?: boolean;
}) {
  const id = useId();
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => sheet.current?.focus({ preventScroll: true }), [focusKey]);
  useBackClose(backClose, onClose);
  return createPortal(
    // 포털 안 이벤트도 React 트리로 올라가니, 지도 카드 끌기에 닿지 않게 막는다
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45" onClick={onClose} onPointerDown={(e) => e.stopPropagation()}>
      <section
        ref={sheet}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        aria-busy={busy}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          // 시트 안에서 연 시트(댓글 › 신고)면 바깥 시트까지 닫히지 않게
          if (e.key !== "Escape") return;
          e.stopPropagation();
          onClose();
        }}
        className={`flex w-full max-w-[480px] flex-col rounded-t-[20px] bg-white pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] outline-none ${flush ? "" : "px-5"} ${className}`}
      >
        <SheetHead id={id} title={title} subtitle={subtitle} action={action} onClose={onClose} className={flush ? "px-5" : ""} />
        {children}
      </section>
    </div>,
    document.body,
  );
}
