"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { loadListPicks, removePlaceFromList, savePlaceToList } from "./actions";

type Picks = { lists: { id: string; name: string }[]; inLists: string[] };

// 지도 가게 카드 · 가게 화면 '리스트에 담기' — 열 때 내 리스트를 받아 누르면 담고, 담긴 곳은 다시 누르면 뺀다
export function ListPickSheet({ placeId, placeName, onClose, onDone }: { placeId: string; placeName: string; onClose: () => void; onDone: (message: string) => void }) {
  const router = useRouter();
  const [picks, setPicks] = useState<Picks | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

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

  return (
    <Sheet title="어느 리스트에 담을까요?" subtitle={placeName} onClose={onClose} busy={pending || !picks} className="max-h-[80dvh] gap-3">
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
    </Sheet>
  );
}
