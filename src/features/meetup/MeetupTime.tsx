"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { kstInputParts, kstRangeToIso, meetWhen } from "@/domain/meetTime";
import { updateMeetupTime } from "./actions";

// 약속 날짜 · 시간 — 참여자는 '바꾸기'로 고친다 (사용자 피드백 2026-11-29, 만든 뒤 바꿀 길이 없었음)
export function MeetupTime({ meetupId, startsAt, endsAt, editable }: { meetupId: string; startsAt: string | null; endsAt: string | null; editable: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const start0 = startsAt ? kstInputParts(startsAt) : null;
  const end0 = endsAt ? kstInputParts(endsAt) : null;
  const [date, setDate] = useState(start0?.date ?? "");
  const [start, setStart] = useState(start0?.time ?? "19:00");
  const [end, setEnd] = useState(end0?.time ?? "21:30");
  const [error, setError] = useState<string | null>(null);
  const [pending, run] = useTransition();

  function save() {
    const range = kstRangeToIso(date, start, end);
    if (!range) return setError("날짜와 시간을 모두 골라 주세요");
    run(async () => {
      const res = await updateMeetupTime({ meetupId, ...range });
      if (res?.error) return setError(res.error);
      setError(null);
      setEditing(false);
      router.refresh();
    });
  }

  if (!editing) {
    return (
      <div className="flex items-center justify-between gap-2">
        <span className="text-meta text-muted">{meetWhen(startsAt, endsAt)}</span>
        {editable && (
          <button type="button" onClick={() => setEditing(true)} className="-mr-2 flex h-9 shrink-0 items-center px-2 text-meta font-semibold text-ink">
            바꾸기
          </button>
        )}
      </div>
    );
  }

  const field = "h-12 w-full rounded-[12px] border border-transparent bg-surface px-3 text-body outline-none focus:border-ink";
  return (
    <form
      className="flex flex-col gap-2 pt-1 pb-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-meta font-semibold text-ink-2">날짜</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-meta font-semibold text-ink-2">만나는 시간</span>
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} step={600} className={field} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-meta font-semibold text-ink-2">헤어지는 시간</span>
          <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} step={600} className={field} />
        </label>
      </div>
      <span className="text-caption text-muted">함께하는 사람 모두에게 바뀐 시간이 보여요</span>
      {error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => (setEditing(false), setError(null))} disabled={pending} className="h-11 rounded-btn-m bg-surface text-body font-medium text-ink">
          취소
        </button>
        <button type="submit" disabled={pending} className="h-11 rounded-btn-m bg-ink text-body font-bold text-white disabled:opacity-60">
          {pending ? "저장하는 중" : "저장"}
        </button>
      </div>
    </form>
  );
}
