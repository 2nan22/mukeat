"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { navStart } from "@/lib/nav/navStart";
import { useBackClose } from "@/lib/nav/useBackClose";
import { filterMask, ratingFilterHref, type RatingCounts, type RatingFilter } from "./ratingFilter";

// 시트에서 고르는 조건 — 사진은 도구 줄 체크 하나에서만(두 곳에서 켜면 어느 쪽인지 헷갈림)
const SHEET_ROWS: { value: RatingFilter; label: string; desc?: string }[] = [
  { value: "following", label: "팔로우한 사람만" },
  { value: "taste", label: "취향 일치한 사람만", desc: "내 평가와 겹치는 곳이 많은 사람" },
];

// 가게 화면 평가 도구 줄 — 왼쪽 '사진 있는 평가만' 체크 · 오른쪽 필터(무신사 리뷰 목록 틀, 170)
// 비회원은 팔로우 · 취향 일치를 계산할 수 없어 사진 체크만
export function RatingTools({ placeId, filters, from, counts, signedIn }: { placeId: string; filters: RatingFilter[]; from: string | null; counts: RatingCounts; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const media = filters.includes("media");
  const sheetOn = filters.filter((f) => f !== "media").length;
  const mediaHref = ratingFilterHref(placeId, media ? filters.filter((f) => f !== "media") : [...filters, "media"], from);
  return (
    <div className="flex items-center justify-between pt-2 pb-1">
      <Link href={mediaHref} replace scroll={false} role="checkbox" aria-checked={media} className="-ml-1 flex h-10 items-center gap-2 px-1 text-meta font-semibold text-ink">
        <CheckBox on={media} />
        사진 있는 평가만
      </Link>
      {signedIn && (
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="-mr-1 flex h-10 items-center gap-1.5 px-1 text-meta font-semibold text-ink">
          <FunnelIcon />
          필터
          {sheetOn > 0 && (
            <span aria-label={`${sheetOn}개 켜짐`} className="flex size-[18px] items-center justify-center rounded-full bg-ink text-[11px] font-bold text-white">
              {sheetOn}
            </span>
          )}
        </button>
      )}
      {open && <FilterSheet placeId={placeId} filters={filters} from={from} counts={counts} onClose={() => setOpen(false)} />}
    </div>
  );
}

function FilterSheet({ placeId, filters, from, counts, onClose }: { placeId: string; filters: RatingFilter[]; from: string | null; counts: RatingCounts; onClose: () => void }) {
  const router = useRouter();
  const sheet = useRef<HTMLElement>(null);
  const [draft, setDraft] = useState<RatingFilter[]>(() => filters.filter((f) => f !== "media"));
  useEffect(() => sheet.current?.focus(), []);
  useBackClose(true, onClose);

  const next: RatingFilter[] = [...draft, ...(filters.includes("media") ? (["media"] as const) : [])];
  const n = counts[String(filterMask(next))] ?? 0;
  const toggle = (f: RatingFilter) => setDraft((d) => (d.includes(f) ? d.filter((v) => v !== f) : [...d, f]));

  function apply() {
    const href = ratingFilterHref(placeId, next, from);
    if (filterMask(next) === filterMask(filters)) return onClose();
    // 시트가 쌓은 기록을 걷은(popstate) 뒤에 주소를 바꾼다 — 먼저 바꾸면 걷는 뒤로가기가 새 주소를 되돌림
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      removeEventListener("popstate", go);
      navStart(href);
      router.replace(href, { scroll: false });
    };
    addEventListener("popstate", go);
    setTimeout(go, 400);
    onClose();
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45" onClick={onClose}>
      <section
        ref={sheet}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rating-filter-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="flex w-full max-w-[480px] flex-col rounded-t-[20px] bg-white px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] outline-none"
      >
        <span aria-hidden="true" className="mx-auto block h-1 w-9 rounded-full bg-line-strong" />
        <h2 id="rating-filter-title" className="pt-4 pb-2 text-section font-bold tracking-[-0.02em]">
          필터
        </h2>
        <div className="flex flex-col">
          {SHEET_ROWS.map((r) => {
            const on = draft.includes(r.value);
            return (
              <button key={r.value} type="button" role="checkbox" aria-checked={on} onClick={() => toggle(r.value)} className="flex min-h-14 items-center gap-3 py-2 text-left">
                <CheckBox on={on} />
                <span className="flex flex-col">
                  <span className="text-body font-semibold">{r.label}</span>
                  {r.desc && <span className="text-meta text-muted">{r.desc}</span>}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-3 pt-4">
          <button type="button" onClick={() => setDraft([])} disabled={draft.length === 0} className="h-12 px-3 text-body font-semibold text-muted disabled:opacity-40">
            초기화
          </button>
          <button type="button" onClick={apply} disabled={n === 0} className="h-12 flex-1 rounded-[12px] bg-ink text-body font-bold text-white disabled:bg-line disabled:text-muted">
            {n === 0 ? "맞는 평가가 없어요" : `평가 ${n}개 보기`}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

// 여러 개를 함께 켤 수 있다는 게 보이게 네모 체크 · 켜면 검정
function CheckBox({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={`flex size-5 shrink-0 items-center justify-center rounded-[5px] ${on ? "bg-ink" : "border-[1.5px] border-line-strong bg-white"}`}>
      {on && (
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 8.5l3 3 6-7" />
        </svg>
      )}
    </span>
  );
}

function FunnelIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
      <path d="M3 4.5h14l-5.5 6.5v4.5l-3 1.5v-6L3 4.5z" />
    </svg>
  );
}
