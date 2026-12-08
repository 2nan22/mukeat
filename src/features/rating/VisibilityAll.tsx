"use client";

import { useState, useTransition } from "react";
import { setAllRatingVisibility } from "./actions";
import type { RatingVisibility } from "./rating";

const OPTIONS: { v: RatingVisibility; label: string; desc: string }[] = [
  { v: "private", label: "비공개", desc: "등급, 한 줄 평가, 사진 모두 나만" },
  { v: "followers", label: "팔로워 공개", desc: "나를 팔로우하는 사람 피드와 가게 화면에" },
  { v: "public", label: "전체 공개", desc: "프로필, 가게 화면, 공유 리스트에서 누구나" },
];

// 지금보다 넓게 보이게 되는 곳 수 — 비공개로 가면 0
export function widenedCount(now: Record<RatingVisibility, number>, to: RatingVisibility | null): number {
  if (to === "public") return now.private + now.followers;
  if (to === "followers") return now.private;
  return 0;
}

// 설정 › 평가 공개 범위 (68) — 지금까지 평가한 곳을 한 번에. 고르고 '모두 바꾸기'를 눌러야 바뀐다
export function VisibilityAll({ counts }: { counts: Record<RatingVisibility, number> }) {
  const total = counts.private + counts.followers + counts.public;
  const [picked, setPicked] = useState<RatingVisibility | null>(null);
  const [now, setNow] = useState(counts);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // 더 넓게 바꿀 때만 한 번 더 묻는다 — 비공개로 둔 평가가 한 번에 드러나고 되돌릴 수 없어서 (97 R23)
  const [confirming, setConfirming] = useState(false);
  const label = (v: RatingVisibility) => OPTIONS.find((o) => o.v === v)!.label;
  // 이미 모두 그 범위면 바꿀 게 없다
  const nothing = !picked || now[picked] === total;

  const widened = widenedCount(now, picked);

  function apply() {
    if (!picked) return;
    if (widened > 0 && !confirming) return setConfirming(true);
    setConfirming(false);
    start(async () => {
      const res = await setAllRatingVisibility(picked);
      if (res.error) return setMessage(res.error);
      setNow({ private: 0, followers: 0, public: 0, [picked]: total });
      setMessage(`평가한 ${total}곳을 '${label(picked)}'로 바꿨어요`);
    });
  }

  return (
    <div className="flex flex-col gap-4 border-t-8 border-surface px-5 pt-6 pb-8">
      <fieldset className="flex flex-col gap-1.5">
        <legend className="pb-3 text-section font-bold tracking-[-0.02em]">지금까지 평가한 {total}곳</legend>
        {OPTIONS.map((o) => (
          <label
            key={o.v}
            className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-line px-4 has-checked:border-[1.5px] has-checked:border-ink has-focus-visible:ring-2 has-focus-visible:ring-ink"
          >
            <input type="radio" name="visibility-all" value={o.v} checked={picked === o.v} onChange={() => (setPicked(o.v), setMessage(null), setConfirming(false))} className="sr-only" />
            <span className="flex flex-col">
              <span className="text-body font-semibold">{o.label}</span>
              <span className="text-meta text-muted">{o.desc}</span>
            </span>
            <span className="text-meta text-muted">{now[o.v]}곳</span>
          </label>
        ))}
      </fieldset>
      <p className="flex flex-col text-caption leading-normal text-muted">
        <span>곳마다 따로 정한 공개 범위도 모두 바뀌어요</span>
        <span>기본 공개 범위도 같이 바뀌어요</span>
      </p>
      {message && (
        <p role="status" className="text-meta text-ink-2">
          {message}
        </p>
      )}
      {confirming && picked ? (
        <div role="alertdialog" aria-label="공개 범위 넓히기 확인" className="flex flex-col gap-3 rounded-[12px] border border-line-strong p-4">
          <p className="flex flex-col gap-1 text-body text-ink">
            <span>
              <b>{widened.toLocaleString("ko-KR")}곳</b>이 지금보다 더 많은 사람에게 보여요
            </span>
            <span className="text-meta text-muted">바꾼 뒤에는 곳마다 정했던 범위로 되돌릴 수 없어요</span>
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirming(false)} className="h-btn-l rounded-btn-l border border-line-strong text-body text-ink">
              취소
            </button>
            <button type="button" onClick={apply} className="h-btn-l rounded-btn-l bg-brand text-[16px] font-bold text-white raised-brand">
              {label(picked)}로 바꾸기
            </button>
          </div>
        </div>
      ) : (
        <button type="button" disabled={nothing || pending || total === 0} onClick={apply} className="h-btn-l rounded-btn-l bg-brand text-[16px] font-bold text-white disabled:opacity-40 raised-brand">
          {pending ? "바꾸는 중" : "모두 바꾸기"}
        </button>
      )}
    </div>
  );
}
