"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { respondInvite } from "./actions";

// 받은 초대 — 수락하면 위치를 넣고 함께 정하기
export function InviteAnswer({ meetupId, title = null, hostNickname, purposeLabel, when }: { meetupId: string; title?: string | null; hostNickname: string; purposeLabel: string; when: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function answer(accept: boolean) {
    start(async () => {
      const res = await respondInvite(meetupId, accept);
      if (res?.error) return setError(res.error);
      router.refresh();
    });
  }
  return (
    <section className="flex flex-col gap-3 rounded-[16px] bg-brand-soft p-5">
      <span className="text-[18px] font-bold leading-snug tracking-[-0.02em]">
        {/* 참여자 누구나 초대할 수 있어 초대한 사람이 만든 사람이 아닐 수 있다 — 누구의 약속인지로 */}
        {title ? `${hostNickname}님의 약속에 초대받았어요` : `${hostNickname}님의 ${purposeLabel} 약속에 초대받았어요`}
      </span>
      {title && <span className="text-body font-semibold break-keep">{title}</span>}
      <span className="text-meta text-ink-2">{when}</span>
      <span className="text-meta leading-normal text-ink-2">참여하면 출발지를 넣고 모두 오가기 편한 곳을 함께 봐요. 위치는 다른 분에게 보이지 않아요.</span>
      {error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
      <div className="grid grid-cols-[1fr_2fr] gap-2 pt-1">
        <button type="button" disabled={pending} onClick={() => answer(false)} className="h-btn-m rounded-btn-m bg-white text-body font-medium text-ink">
          못 가요
        </button>
        <button type="button" disabled={pending} onClick={() => answer(true)} className="h-btn-m rounded-btn-m bg-brand text-body font-bold text-white raised-brand disabled:opacity-60">
          참여하기
        </button>
      </div>
    </section>
  );
}
