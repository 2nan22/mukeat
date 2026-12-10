"use client";

import { useState } from "react";
import type { ListIntent } from "@/features/auth/paths";
import { forgetIntent, rememberIntent } from "@/features/auth/resumeIntent";
import { LoginSheet } from "@/features/onboarding/LoginSheet";
import { LOGIN_TITLE } from "@/features/place/PublicPlaceBar";
import { ReactionButtons } from "./ListLikes";

// 로그인 안 한 사람의 공유 리스트 아래 바 — [좋아요] [별로예요] [리스트 저장] (174 Q2)
// 누르면 하려던 일을 제목에 단 로그인 시트, 로그인 뒤 돌아와 그 일을 이어 한다
export function PublicListSaveBar({ listId, ownerNickname }: { listId: string; ownerNickname: string }) {
  const [intent, setIntentState] = useState<ListIntent | null>(null);
  // 시트를 연 일만 로그인 뒤 이어 한다 — 닫으면 지움 (가게 화면과 같은 규칙)
  const setIntent = (next: ListIntent | null) => {
    if (next) rememberIntent(listId, next);
    else forgetIntent();
    setIntentState(next);
  };
  return (
    <div className="fixed inset-x-0 bottom-0 mx-auto flex w-full max-w-[480px] flex-col gap-2 bg-white px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-sheet">
      <div className="flex items-center gap-2">
        <ReactionButtons mine={null} onPick={setIntent} />
        <button type="button" onClick={() => setIntent("savelist")} className="flex h-btn-l min-w-0 flex-1 items-center justify-center rounded-btn-l bg-brand text-[16px] font-bold text-white raised-brand">
          리스트 저장
        </button>
      </div>
      {/* 좁은 화면은 이름 없이 한 줄로 */}
      <span className="text-center text-caption text-muted">
        <span className="hidden min-[360px]:inline">저장하면 내 지도에 찍히고, {ownerNickname}님이 새로 담는 곳도 따라와요</span>
        <span className="min-[360px]:hidden">저장하면 내 지도에 찍히고 새로 담는 곳도 따라와요</span>
      </span>
      {intent && <LoginSheet title={LOGIN_TITLE[intent]} next={`/l/${listId}?intent=${intent}`} onClose={() => setIntent(null)} />}
    </div>
  );
}
