"use client";

import { Sheet } from "@/components/ui/Sheet";
import { RATING_VISIBILITIES, type NoteVisibility, type RatingVisibility } from "./ratingConst";

export const VISIBILITY: Record<RatingVisibility, { label: string; desc: string }> = {
  private: { label: "비공개", desc: "등급, 한 줄 평가, 사진, 메모 모두 나만" },
  followers: { label: "팔로워 공개", desc: "나를 팔로우하는 사람 피드와 가게 화면에" },
  public: { label: "전체 공개", desc: "프로필, 가게 화면, 공유 리스트에서 누구나" },
};

// 누가 볼 수 있어요? — 저장 버튼 위 한 줄에서 여는 시트 · noteVis: 메모가 있으면 메모 공개 범위
export function VisibilitySheet({ value, onPick, onClose, noteVis }: { value: RatingVisibility; onPick: (v: RatingVisibility) => void; onClose: () => void; noteVis?: NoteVisibility }) {
  return (
    <Sheet
      title="누가 볼 수 있어요?"
      subtitle={noteVis !== undefined && (noteVis === "same" ? "메모도 이 범위대로 보여요" : `메모는 ‘${VISIBILITY[noteVis].label}’로 따로 정했어요`)}
      onClose={onClose}
      className="gap-2"
    >
      <div role="radiogroup" aria-label="공개 범위" className="flex flex-col gap-1.5 pt-1">
        {RATING_VISIBILITIES.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onPick(v)}
            className={`flex min-h-14 items-center justify-between gap-3 rounded-[12px] border px-4 text-left ${value === v ? "border-[1.5px] border-ink" : "border-line"}`}
          >
            <span className="flex flex-col">
              <span className="text-body font-semibold">{VISIBILITY[v].label}</span>
              <span className="text-meta text-muted">{VISIBILITY[v].desc}</span>
            </span>
            <span aria-hidden="true" className={`size-5 shrink-0 rounded-full ${value === v ? "border-[6px] border-ink" : "border-[1.5px] border-line-strong"}`} />
          </button>
        ))}
      </div>
    </Sheet>
  );
}
