"use client";

import { useEffect, useRef } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { TierBadge } from "@/components/ui/TierBadge";
import { TIER_MEANING, tierFromDb } from "@/domain/tier";
import { RATING_VISIBILITIES, type NoteVisibility, type RatingVisibility } from "@/features/rating/ratingConst";
import { VISIBILITY } from "@/features/rating/VisibilitySheet";
import { NoteVisibilityPicker } from "@/features/rating/NoteVisibilityPicker";
import { IMPORT_TIERS, modeToValue, type ImportMode } from "./importMode";

export type RowChoice = { mode: ImportMode; visibility?: RatingVisibility; noteVisibility?: NoteVisibility };

const RATED: string[] = ["three", "two", "one", "not_recommended"];
export const isRatedMode = (mode: ImportMode) => mode.kind === "tier" && RATED.includes(mode.tier);

const OPTION =
  "flex min-h-13 cursor-pointer items-center gap-3 rounded-[12px] border border-line px-3.5 py-2 has-checked:border-[1.5px] has-checked:border-ink has-focus-visible:ring-2 has-focus-visible:ring-ink has-focus-visible:ring-offset-2";

// 리스트 하나를 어떻게 가져올지 — 등급(아이콘 · 뜻)과, 다녀온 등급이면 공개 범위 · 메모까지 이 리스트만 (68-4)
// 고르면 바로 반영 · 닫기는 확인 · 바깥 · Esc 모두 같음 (공개 범위를 안 골랐으면 줄에 '공개 범위 고르기'가 남는다)
export function ImportModeSheet({ name, value, onChange, onClose }: { name: string; value: RowChoice; onChange: (v: RowChoice) => void; onClose: () => void }) {
  const body = useRef<HTMLDivElement>(null);
  // 시트가 먼저 자기에게 초점을 둔 뒤, 고른 칸이 있으면 그리로
  useEffect(() => body.current?.querySelector<HTMLInputElement>('input[name="import-mode"]:checked')?.focus(), []);
  const current = modeToValue(value.mode);
  const rated = isRatedMode(value.mode);
  // 다녀온 등급이 아니면 공개 범위 · 메모는 지운다 — 다시 등급으로 바꿨을 때 옛 값이 되살아나지 않게
  const pick = (mode: ImportMode) => onChange(isRatedMode(mode) ? { ...value, mode } : { mode });
  const option = (key: string, mode: ImportMode, badge: React.ReactNode, meaning: string) => (
    <label key={key} className={OPTION}>
      <input type="radio" name="import-mode" value={key} checked={current === key} onChange={() => pick(mode)} className="sr-only" />
      <span className="w-[92px] shrink-0">{badge}</span>
      <span className="flex-1 text-meta text-ink-2">{meaning}</span>
    </label>
  );
  return (
    <Sheet title="어떻게 가져올까요?" subtitle={name} onClose={onClose} flush className="max-h-[90dvh]">
      <div ref={body} className="flex flex-col gap-1.5 overflow-y-auto px-5 pt-3 pb-2">
        <fieldset className="flex flex-col gap-1.5">
          <legend className="sr-only">가져올 방식</legend>
          {option("plain", { kind: "plain" }, <TierBadge tier="unrated" />, "저장만 하고 이 이름으로 리스트를 만들어요")}
          <p className="pt-3 pb-0.5 text-caption font-semibold text-muted">이 리스트 전부 한 등급으로</p>
          {IMPORT_TIERS.map((t) => option(t, { kind: "tier", tier: t }, <TierBadge tier={tierFromDb(t)} />, TIER_MEANING[tierFromDb(t)]))}
        </fieldset>
        {rated && (
          <fieldset className="meet-rise mt-4 flex flex-col gap-2 border-t border-line pt-4">
            <legend className="float-left w-full pb-2 text-body font-semibold">누구에게 보여 줄까요?</legend>
            <div className="grid grid-cols-3 gap-1.5">
              {RATING_VISIBILITIES.map((v) => (
                <label key={v} className="flex h-11 cursor-pointer items-center justify-center rounded-[10px] bg-surface text-meta font-semibold text-ink-2 has-checked:bg-ink has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-ink has-focus-visible:ring-offset-2">
                  <input type="radio" name="row-visibility" value={v} checked={value.visibility === v} onChange={() => onChange({ ...value, visibility: v })} className="sr-only" />
                  {VISIBILITY[v].label}
                </label>
              ))}
            </div>
            <div className="pt-2">
              <NoteVisibilityPicker title="지도 앱 메모는 누가 볼까요?" value={value.noteVisibility ?? "same"} onChange={(v) => onChange({ ...value, noteVisibility: v })} rating={value.visibility ?? null} warn />
            </div>
          </fieldset>
        )}
      </div>
      <div className="px-5 pt-2">
        <button type="button" onClick={onClose} className="h-btn-l w-full rounded-btn-l bg-ink text-[16px] font-bold text-white">
          확인
        </button>
      </div>
    </Sheet>
  );
}
