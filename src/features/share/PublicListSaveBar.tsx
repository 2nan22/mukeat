"use client";

import { useState } from "react";
import { forgetIntent, rememberIntent } from "@/features/auth/resumeIntent";
import { LoginSheet } from "@/features/onboarding/LoginSheet";
import { LOGIN_TITLE } from "@/features/place/PublicPlaceBar";

// 로그인 안 한 사람의 공유 리스트 아래 버튼 — 누르면 로그인 시트, 로그인 뒤 돌아와 저장을 이어 한다
export function PublicListSaveBar({ listId, ownerNickname }: { listId: string; ownerNickname: string }) {
  const [open, setOpenSheet] = useState(false);
  // 시트를 연 일만 로그인 뒤 이어 한다 — 닫으면 지움 (가게 화면과 같은 규칙)
  const setOpen = (on: boolean) => {
    if (on) rememberIntent(listId, "savelist");
    else forgetIntent();
    setOpenSheet(on);
  };
  return (
    <div className="fixed inset-x-0 bottom-0 mx-auto flex w-full max-w-[480px] flex-col gap-2 bg-white px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-sheet">
      <button type="button" onClick={() => setOpen(true)} className="flex h-btn-l items-center justify-center rounded-btn-l bg-brand text-[16px] font-bold text-white raised-brand">
        이 리스트 저장
      </button>
      <span className="text-center text-caption text-muted">저장하면 {ownerNickname}님이 새로 담는 곳도 따라와요</span>
      {open && <LoginSheet title={LOGIN_TITLE.savelist} next={`/l/${listId}?intent=savelist`} onClose={() => setOpen(false)} />}
    </div>
  );
}
