"use client";

import { TierIcon } from "@/components/ui/TierIcon";
import { TIER_LABEL, type Tier } from "@/domain/tier";

const RATED: Tier[] = ["three", "two", "one", "notRecommended"];

// 다녀온 등급 네 칸 한 줄 — 누르면 바로 고름 (163 가져오기 끝 '다녀온 곳이 있나요?')
export function TierCells({ label, disabled = false, onPick }: { label: string; disabled?: boolean; onPick: (tier: Tier) => void }) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-4 gap-1.5">
      {RATED.map((t) => (
        <button
          key={t}
          type="button"
          disabled={disabled}
          onClick={() => onPick(t)}
          className="flex h-10 min-w-0 items-center justify-center gap-1 rounded-[10px] border border-line px-1 text-caption font-semibold text-ink-2 active:bg-surface disabled:opacity-50"
        >
          <TierIcon tier={t} height={13} />
          <span className="truncate">{TIER_LABEL[t]}</span>
        </button>
      ))}
    </div>
  );
}
