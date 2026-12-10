"use client";

import { Sheet } from "@/components/ui/Sheet";
import { useState, useTransition } from "react";
import { ShareButton } from "@/components/ui/ShareButton";
import { setListVisibility } from "@/features/lists/actions";
import type { Visibility } from "@/features/lists/lists";
import { ListVisibilityOptions } from "@/features/lists/ListVisibilityOptions";
import { sharePath } from "@/features/share/shareLinks";

const SHARE_CLASS = "flex h-btn-l w-full items-center justify-center gap-1.5 rounded-btn-l bg-surface text-[16px] font-bold text-ink";
const SHAREABLE = ["link", "public"] as const satisfies readonly Visibility[];

// 가져오기 끝 '리스트 공유하기' — 비공개 리스트면 받은 사람이 못 여니 공개 범위 시트부터
export function ImportShareButton({ listId, title, visibility: initial }: { listId: string; title: string; visibility: Visibility }) {
  const [visibility, setVisibility] = useState(initial);
  const [open, setOpen] = useState(false);
  if (visibility !== "private" && !open) {
    return <ShareButton variant="wide" path={sharePath.list(listId)} title={title} text="리스트 공유하기" />;
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={SHARE_CLASS}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6" />
        </svg>
        리스트 공유하기
      </button>
      {open && <VisibilitySheet listId={listId} title={title} visibility={visibility} onSaved={setVisibility} onClose={() => setOpen(false)} />}
    </>
  );
}

// 고르면 바로 저장하고, 같은 시트에서 공유 — 저장을 기다린 뒤엔 휴대폰이 공유 창을 막을 수 있어 한 번 더 누르게
function VisibilitySheet({ listId, title, visibility, onSaved, onClose }: { listId: string; title: string; visibility: Visibility; onSaved: (v: Visibility) => void; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ready = visibility !== "private";

  function pick(v: Visibility) {
    start(async () => {
      const res = await setListVisibility(listId, v);
      if (res.error) return setError(res.error);
      setError(null);
      onSaved(v);
    });
  }

  return (
    <Sheet
      title="누가 볼 수 있게 할까요?"
      subtitle={ready ? "이제 링크를 보내면 열어 볼 수 있어요" : "지금은 나만 볼 수 있어서 링크를 받아도 못 열어요"}
      onClose={onClose}
      busy={pending}
      className="gap-3"
    >
      <ListVisibilityOptions options={SHAREABLE} value={visibility} disabled={pending} onPick={pick} />
      {error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
      {ready ? (
        <ShareButton variant="brand" path={sharePath.list(listId)} title={title} text="공유하기" />
      ) : (
        <span className="pt-1 text-center text-caption text-muted">리스트 화면에서 언제든 바꿀 수 있어요</span>
      )}
    </Sheet>
  );
}
