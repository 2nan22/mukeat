"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useBackClose } from "@/lib/nav/useBackClose";
import { loadListPicks, removePlaceFromList, savePlaceToList } from "./actions";

type Picks = { lists: { id: string; name: string }[]; inLists: string[] };

// 지도 가게 카드 '리스트에 담기' — 열 때 내 리스트를 받아 누르면 담고, 담긴 곳은 다시 누르면 뺀다
export function ListPickSheet({ placeId, placeName, onClose, onDone }: { placeId: string; placeName: string; onClose: () => void; onDone: (message: string) => void }) {
  const router = useRouter();
  const [picks, setPicks] = useState<Picks | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => sheet.current?.focus(), []);
  useBackClose(true, onClose);

  useEffect(() => {
    let live = true;
    loadListPicks(placeId).then((got) => {
      if (!live) return;
      if ("error" in got) setError(got.error);
      else setPicks(got);
    });
    return () => {
      live = false;
    };
  }, [placeId]);

  function toggle(list: { id: string; name: string }, inside: boolean) {
    start(async () => {
      const res = inside ? await removePlaceFromList(placeId, list.id) : await savePlaceToList(placeId, list.id);
      if (res.error) return setError(res.error);
      onDone(inside ? `'${list.name}'에서 뺐어요` : `'${list.name}'에 담았어요`);
      router.refresh();
    });
  }

  return createPortal(
    // 포털 안 이벤트도 React 트리로 올라가니, 지도 카드 끌기에 닿지 않게 막는다
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45" onClick={onClose} onPointerDown={(e) => e.stopPropagation()}>
      <section
        ref={sheet}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="list-pick-title"
        aria-busy={pending || !picks}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="flex max-h-[80dvh] w-full max-w-[480px] flex-col gap-3 rounded-t-[20px] bg-white px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] outline-none"
      >
        <span aria-hidden="true" className="mx-auto block h-1 w-9 rounded-full bg-line-strong" />
        <span className="flex flex-col gap-1 pt-2">
          <h2 id="list-pick-title" className="text-section font-bold">
            어느 리스트에 담을까요?
          </h2>
          <span className="truncate text-meta text-muted">{placeName}</span>
        </span>
        {error && (
          <p role="alert" className="text-meta text-danger">
            {error}
          </p>
        )}
        {!picks && !error && <p className="py-4 text-center text-meta text-muted">불러오는 중</p>}
        {picks && (
          <ul className="min-h-0 overflow-y-auto rounded-btn-l border border-line">
            {picks.lists.length === 0 && <li className="p-4 text-meta text-muted">아직 만든 리스트가 없어요.</li>}
            {picks.lists.map((l) => {
              const inside = picks.inLists.includes(l.id);
              return (
                <li key={l.id}>
                  <button
                    type="button"
                    disabled={pending}
                    aria-pressed={inside}
                    onClick={() => toggle(l, inside)}
                    className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-line px-4 text-left text-body last:border-b-0"
                  >
                    <span className="min-w-0 truncate">{l.name}</span>
                    {inside && <span className="shrink-0 text-meta font-semibold text-ink">담김</span>}
                  </button>
                </li>
              );
            })}
            <li>
              <Link href={`/lists/new?add=${placeId}`} className="flex min-h-12 items-center px-4 text-meta text-ink-2">
                새 리스트 만들기
              </Link>
            </li>
          </ul>
        )}
      </section>
    </div>,
    document.body,
  );
}
