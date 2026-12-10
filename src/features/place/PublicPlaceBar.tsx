"use client";

import { useState } from "react";
import type { PlaceIntent, ResumeIntent } from "@/features/auth/paths";
import { forgetIntent, rememberIntent } from "@/features/auth/resumeIntent";
import { LoginSheet } from "@/features/onboarding/LoginSheet";

// 로그인 시트 제목 — 하려던 일 (공유 리스트 저장 바도 이 표를 쓴다)
export const LOGIN_TITLE: Record<ResumeIntent, string> = {
  list: "로그인하고 리스트에 담아요",
  save: "로그인하고 이 가게를 저장해요",
  rate: "로그인하고 평가를 남겨요",
  savelist: "로그인하고 이 리스트를\n내 지도에 저장해요",
  like: "로그인하고 이 리스트를 좋아해요",
  dislike: "로그인하고 이런 리스트 덜 보기",
};

// 로그인 안 한 사람의 가게 아래 버튼 (117) — 로그인 사람과 같은 자리 · 누르면 하려던 일을 제목에 단 로그인 시트

export function PublicPlaceBar({ placeId }: { placeId: string }) {
  const [intent, setOpenIntent] = useState<PlaceIntent | null>(null);
  // 시트를 연 일만 로그인 뒤 이어 한다 — 닫으면 지움 (152, 3차 QA T01)
  const setIntent = (next: PlaceIntent | null) => {
    if (next) rememberIntent(placeId, next);
    else forgetIntent();
    setOpenIntent(next);
  };
  return (
    <div className="sticky bottom-0 flex flex-col gap-2 border-t border-line bg-white px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setIntent("list")} className="h-btn-l rounded-btn-l bg-surface text-[16px] font-bold text-ink">
          리스트에 담기
        </button>
        <button type="button" onClick={() => setIntent("save")} className="h-btn-l rounded-btn-l bg-brand text-[16px] font-bold text-white raised-brand">
          가고 싶은 곳 저장
        </button>
      </div>
      <button type="button" onClick={() => setIntent("rate")} className="h-11 text-meta font-semibold text-ink-2">
        다녀왔다면 바로 평가하기
      </button>
      {intent && <LoginSheet title={LOGIN_TITLE[intent]} next={`/p/${placeId}?intent=${intent}`} onClose={() => setIntent(null)} />}
    </div>
  );
}
