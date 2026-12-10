"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { LIST_COLORS } from "@/domain/listColor";
import { MetaLine } from "@/components/ui/MetaLine";
import { useBackClose } from "@/lib/nav/useBackClose";
import { pinPreview } from "./PinPickSheet";
import type { SavedMapList } from "./savedOnMap";

// 지도 칩 '저장한 리스트 N' 시트 — 모두 · 리스트마다 켜고 끄기 (181 Q2). 줄 앞 핀을 누르면 색 · 모양 (181-2 5절)
// 하나라도 끄면 '모두 보이기'도 꺼짐 (181 디자인 검토)
export function SavedListsSheet({
  lists,
  onToggle,
  onEditPin,
  onClose,
}: {
  lists: SavedMapList[];
  onToggle: (ids: string[], on: boolean) => void;
  onEditPin: (list: SavedMapList) => void;
  onClose: () => void;
}) {
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => sheet.current?.focus(), []);
  useBackClose(true, onClose);
  const allOn = lists.every((l) => l.onMap);

  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/30" onClick={onClose} onPointerDown={(e) => e.stopPropagation()}>
      <section
        ref={sheet}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="saved-lists-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="flex max-h-[80dvh] w-full max-w-[480px] flex-col rounded-t-[20px] bg-white px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] outline-none"
      >
        <span aria-hidden="true" className="mx-auto block h-1 w-9 shrink-0 rounded-full bg-line-strong" />
        <h2 id="saved-lists-title" className="pt-3 text-section font-bold">
          지도에 보일 저장한 리스트
        </h2>
        <div className="mt-2 flex flex-col gap-1.5 text-meta text-muted">
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="flex w-6 shrink-0 justify-center" dangerouslySetInnerHTML={{ __html: pinPreview("list", "green", null) }} />
            꽉 찬 핀은 내 장소
          </span>
          <span className="flex items-start gap-2">
            <span aria-hidden="true" className="flex w-6 shrink-0 justify-center" dangerouslySetInnerHTML={{ __html: pinPreview("saved", "blue", null) }} />
            <span className="leading-snug">테두리 핀은 저장한 리스트, 줄 앞 핀을 누르면 색과 모양을 바꿔요</span>
          </span>
        </div>
        <Toggle label="모두 보이기" bold on={allOn} onChange={(on) => onToggle(lists.map((l) => l.id), on)} className="mt-3 border-b border-line" />
        <ul className="-mx-5 overflow-y-auto overscroll-contain px-5">
          {lists.map((l) => (
            <li key={l.id} className="flex min-h-14 items-center gap-2 border-b border-line last:border-b-0">
              <button
                type="button"
                onClick={() => onEditPin(l)}
                aria-label={`${l.name} 핀 바꾸기, 지금 ${LIST_COLORS[l.color].label}`}
                className="-ml-2.5 flex size-11 shrink-0 items-center justify-center"
                dangerouslySetInnerHTML={{ __html: pinPreview("saved", l.color, l.icon) }}
              />
              <Toggle
                label={l.name}
                sub={<MetaLine items={[l.ownerNickname, `${l.count}곳`]} />}
                on={l.onMap}
                onChange={(on) => onToggle([l.id], on)}
                className="min-w-0 flex-1"
              />
            </li>
          ))}
        </ul>
        <p className="pt-3 text-caption text-muted">끈 리스트도 리스트 탭에 그대로 있어요</p>
      </section>
    </div>,
    document.body,
  );
}

// 줄 전체가 스위치 — 켜짐은 검정
function Toggle({ label, sub, on, onChange, bold = false, className = "" }: { label: string; sub?: React.ReactNode; on: boolean; onChange: (on: boolean) => void; bold?: boolean; className?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className={`flex min-h-14 items-center gap-3 text-left ${className}`}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={`truncate text-body ${bold ? "font-bold" : "font-semibold"}`}>{label}</span>
        {sub}
      </span>
      <span aria-hidden="true" className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-ink" : "bg-line-strong"}`}>
        <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-[left] ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
