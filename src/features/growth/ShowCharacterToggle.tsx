"use client";

import { useState, useTransition } from "react";
import { forgetAvatarLook } from "@/components/ui/Avatar";
import { setShowCharacter } from "./actions";

// '프로필에 캐릭터 표시' (134) — 켜면 프로필 사진 자리에 캐릭터, 프로필에 레벨. 끄면 둘 다 숨기고 내 사진이나 이름 글자 (139)
export function ShowCharacterToggle({ me, initial }: { me: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function toggle() {
    const next = !on;
    setOn(next);
    start(async () => {
      const res = await setShowCharacter(next);
      if (res.error) {
        setOn(!next);
        setError(res.error);
        return;
      }
      setError(null);
      forgetAvatarLook(me);
    });
  }
  return (
    <div className="flex flex-col gap-1">
      <button type="button" role="switch" aria-checked={on} disabled={pending} onClick={toggle} className="flex min-h-14 items-center justify-between gap-3 rounded-[12px] border border-line px-4 text-left">
        <span className="flex flex-col">
          <span className="text-body font-semibold">프로필에 캐릭터 표시</span>
          <span className="text-meta text-muted">끄면 내 사진이나 이름 글자가 보여요</span>
        </span>
        <span aria-hidden="true" className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-ink" : "bg-line-strong"}`}>
          <span className={`absolute top-1 size-5 rounded-full bg-white transition-all ${on ? "left-6" : "left-1"}`} />
        </span>
      </button>
      {error && <p role="alert" className="text-meta text-danger">{error}</p>}
    </div>
  );
}
