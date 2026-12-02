"use client";

import { useState } from "react";
import type { PlaceIntent } from "@/features/auth/paths";
import { LoginSheet } from "@/features/onboarding/LoginSheet";

// 로그인 안 한 사람의 가게 아래 버튼 (117) — 로그인 사람과 같은 자리 · 누르면 하려던 일을 제목에 단 로그인 시트
const TITLE: Record<PlaceIntent, string> = {
  list: "로그인하고 리스트에 담아요",
  save: "로그인하고 이 가게를 저장해요",
  rate: "로그인하고 평가를 남겨요",
};

export function PublicPlaceBar({ placeId }: { placeId: string }) {
  const [intent, setIntent] = useState<PlaceIntent | null>(null);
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
      {intent && <LoginSheet title={TITLE[intent]} next={`/p/${placeId}?intent=${intent}`} onClose={() => setIntent(null)} />}
    </div>
  );
}
