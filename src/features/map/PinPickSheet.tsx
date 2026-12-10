"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { tierIconSvg } from "@/components/ui/TierIcon";
import { LIST_COLOR_KEYS, LIST_COLORS, type ListColor } from "@/domain/listColor";
import { PIN_ICON_KEYS, PIN_ICONS, pinIconSvg, type PinIcon } from "@/domain/pinIcon";
import { DEFAULT_PIN_STYLE } from "@/domain/pinStyle";
import { useBackClose } from "@/lib/nav/useBackClose";
import { pinMarkup } from "./PlaceMap";

// 무엇의 핀인지 — list 내 리스트(꽉 찬 핀) · saved 저장한 리스트(테두리 핀) · want 가고 싶은 곳 · unrated 평가 전(모양만)
export type PinKind = "list" | "saved" | "want" | "unrated";

// 미리보기 셋(크게 · 지도에서 · 넓게 볼 때)을 같은 그리기(PlaceMap pinMarkup)로 — 시트와 지도가 다른 말을 하지 않게
export function pinPreview(kind: PinKind, color: ListColor | null, icon: PinIcon | null, wide = false): string {
  const c = color ? { bg: LIST_COLORS[color].hex, text: LIST_COLORS[color].text } : null;
  if (kind === "saved" && c) return pinMarkup({ tier: null, color: c, icon, saved: true }, false, DEFAULT_PIN_STYLE, wide);
  if (kind === "list" && c) return wide ? smallDot(c.bg) : pinMarkup({ tier: null, color: c, icon }, false);
  if (kind === "want") return wide ? smallDot(c?.bg ?? "#ffffff", c ? "#ffffff" : "#17181c") : pinMarkup({ tier: "wantToGo" }, false, { ...DEFAULT_PIN_STYLE, wantColor: color, wantIcon: icon });
  return wide ? smallDot("#ffffff", "#5b5f69") : pinMarkup({ tier: "unrated" }, false, { ...DEFAULT_PIN_STYLE, unratedIcon: icon });
}
function smallDot(bg: string, ring = "#ffffff"): string {
  return `<span style="display:block;width:9px;height:9px;border-radius:50%;background:${bg};box-shadow:0 0 0 1.5px ${ring}"></span>`;
}

// 모양 첫 칸 — 고른 게 없을 때(null)의 모습
const NONE_ICON: Record<PinKind, { label: string; svg: string }> = {
  list: { label: "없음", svg: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.6" fill="currentColor"/></svg>' },
  saved: { label: "없음", svg: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.6" fill="currentColor"/></svg>' },
  want: { label: "기본 깃발", svg: tierIconSvg("wantToGo", 20, "currentColor") },
  unrated: { label: "기본 빈 숟가락", svg: tierIconSvg("unrated", 22, "currentColor") },
};

// 지도 핀 고르기 — 고르면 바로 저장(버튼 없음). 색 칸은 색 이름을 같이 적어 색을 잘 못 가르는 사람도 고른다
// color null 이 고를 수 있는 건 가고 싶은 곳(기본 흰 바탕)뿐 · 평가 전은 색 없음
export function PinPickSheet({
  kind,
  title,
  subtitle,
  color,
  icon,
  iconNote,
  footNote = "고르면 지도에 바로 바뀌어요",
  onPick,
  onClose,
}: {
  kind: PinKind;
  title: string;
  subtitle?: string;
  color: ListColor | null;
  icon: PinIcon | null;
  // 모양 머리 옆 한 줄 — 저장한 리스트 '○○님 모양을 따라가요'
  iconNote?: string | null;
  footNote?: string;
  onPick: (next: { color: ListColor | null; icon: PinIcon | null }) => void;
  onClose: () => void;
}) {
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => sheet.current?.focus(), []);
  useBackClose(true, onClose);
  const colors: (ListColor | null)[] = kind === "want" ? [null, ...LIST_COLOR_KEYS] : LIST_COLOR_KEYS;
  const icons: (PinIcon | null)[] = [null, ...PIN_ICON_KEYS];
  const none = NONE_ICON[kind];

  return createPortal(
    // 포털 안 이벤트도 React 트리로 올라가니, 지도 카드 끌기에 닿지 않게 막는다
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45" onClick={onClose} onPointerDown={(e) => e.stopPropagation()}>
      <section
        ref={sheet}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pin-pick-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="flex max-h-[88dvh] w-full max-w-[480px] flex-col overflow-y-auto overscroll-contain rounded-t-[20px] bg-white px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] outline-none"
      >
        <span aria-hidden="true" className="mx-auto block h-1 w-9 shrink-0 rounded-full bg-line-strong" />
        <div className="flex items-center justify-between pt-1">
          <h2 id="pin-pick-title" className="text-section font-bold">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="-mr-2 flex size-11 items-center justify-center text-muted">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {subtitle && <p className="truncate text-meta text-muted">{subtitle}</p>}

        <div aria-hidden="true" className="mt-3 flex items-end justify-center gap-8 rounded-[14px] bg-map-land py-3">
          {(["크게", "지도에서", "넓게 볼 때"] as const).map((cap) => (
            <span key={cap} className="flex min-w-14 flex-col items-center gap-1.5 text-caption text-ink-2">
              <span className="flex h-10 items-center">
                <span className={cap === "크게" ? "scale-[1.6]" : ""} dangerouslySetInnerHTML={{ __html: pinPreview(kind, color, icon, cap === "넓게 볼 때") }} />
              </span>
              {cap}
            </span>
          ))}
        </div>

        {kind !== "unrated" && (
          <>
            <h3 className="mt-4 mb-1 text-meta font-bold">색</h3>
            <div role="radiogroup" aria-label="핀 색" className="grid grid-cols-4 gap-1">
              {colors.map((c) => {
                const on = c === color;
                return (
                  <button
                    key={c ?? "default"}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => onPick({ color: c, icon })}
                    className={`flex h-11 min-w-0 items-center gap-1.5 rounded-[10px] px-1.5 text-meta text-ink max-[359px]:gap-1 max-[359px]:px-1 max-[359px]:text-caption ${on ? "font-bold shadow-[inset_0_0_0_2px_var(--color-ink)]" : ""}`}
                  >
                    <span aria-hidden="true" className="size-[22px] shrink-0 rounded-full max-[359px]:size-[18px]" style={c ? { background: LIST_COLORS[c].hex } : { background: "#fff", boxShadow: "inset 0 0 0 2px #17181c" }} />
                    <span className="truncate">{c ? LIST_COLORS[c].label : "기본"}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        <div className="mt-4 mb-1 flex items-baseline justify-between gap-2">
          <h3 className="text-meta font-bold">모양</h3>
          {iconNote && <span className="truncate text-caption text-muted">{iconNote}</span>}
        </div>
        <div role="radiogroup" aria-label="핀 모양" className="grid grid-cols-6 gap-1">
          {icons.map((i) => {
            const on = i === icon;
            return (
              <button
                key={i ?? "none"}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={i ? PIN_ICONS[i].label : none.label}
                onClick={() => onPick({ color, icon: i })}
                className={`flex h-12 items-center justify-center rounded-[12px] max-[359px]:h-11 ${on ? "bg-ink text-white" : "text-ink"}`}
                dangerouslySetInnerHTML={{ __html: i ? pinIconSvg(i, 22, "currentColor") : none.svg }}
              />
            );
          })}
        </div>
        <p className="mt-3 text-center text-caption leading-normal text-muted">{footNote}</p>
      </section>
    </div>,
    document.body,
  );
}
