"use client";

import { useBackClose } from "@/lib/nav/useBackClose";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RATING_VISIBILITIES, type RatingVisibility } from "./ratingConst";

const CHOICE: Record<RatingVisibility, { label: string; desc: string; more?: string }> = {
  private: { label: "비공개", desc: "나만 봐요. 피드와 추천에 안 나가요" },
  followers: { label: "팔로워 공개", desc: "나를 팔로우하는 사람 피드와 가게 화면에" },
  public: { label: "전체 공개", desc: "프로필, 가게 화면, 공유 리스트에서 누구나", more: "로그인 안 한 사람도 봐요" },
};

// 첫 숟가락을 저장할 때 한 번 (164, D2) — 고른 값을 이 평가와 계정 기본값에 함께. 닫으면 아무것도 저장하지 않는다
export function FirstVisibilitySheet({ initial = "followers", pending = false, onSave, onClose }: { initial?: RatingVisibility; pending?: boolean; onSave: (v: RatingVisibility) => void; onClose: () => void }) {
  const [value, setValue] = useState<RatingVisibility>(initial);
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
        aria-labelledby="first-vis-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="flex w-full max-w-[480px] flex-col gap-2 rounded-t-[20px] bg-white px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] outline-none"
      >
        <span aria-hidden="true" className="mx-auto block h-1 w-9 rounded-full bg-line-strong" />
        <span className="flex flex-col gap-1 pt-2">
          <h2 id="first-vis-title" className="text-section font-bold">
            첫 평가예요. 누가 볼까요?
          </h2>
          <span className="text-meta text-muted">한 번만 물어요. 앞으로 저장하는 곳도 이렇게 보여요</span>
        </span>
        <div role="radiogroup" aria-labelledby="first-vis-title" className="flex flex-col gap-1.5 pt-2">
          {RATING_VISIBILITIES.map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={value === v}
              onClick={() => setValue(v)}
              className={`flex min-h-14 items-center justify-between gap-3 rounded-[12px] border px-4 py-2.5 text-left ${value === v ? "border-[1.5px] border-ink" : "border-line"}`}
            >
              <span className="flex flex-col">
                <span className="text-body font-semibold">{CHOICE[v].label}</span>
                <span className="text-meta text-muted">{CHOICE[v].desc}</span>
                {CHOICE[v].more && <span className="text-meta text-muted">{CHOICE[v].more}</span>}
              </span>
              <span aria-hidden="true" className={`size-5 shrink-0 rounded-full ${value === v ? "border-[6px] border-ink" : "border-[1.5px] border-line-strong"}`} />
            </button>
          ))}
        </div>
        <span className="pt-1 text-center text-caption text-muted">설정에서 언제든 바꿀 수 있어요</span>
        <button type="button" disabled={pending} onClick={() => onSave(value)} className="h-btn-l rounded-btn-l bg-brand text-[16px] font-bold text-white raised-brand disabled:opacity-60">
          이대로 저장
        </button>
      </section>
    </div>,
    document.body,
  );
}
