"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ListThumb } from "@/components/ui/ListThumb";
import { MetaLine } from "@/components/ui/MetaLine";
import { Toast } from "@/components/ui/Toast";
import { setListSaved, setSavedListsOnMap } from "./actions";
import type { ListThumb as Thumb } from "@/features/lists/lists";
import type { SavedList } from "./savedLists";

// 리스트 탭 저장한 리스트 — 줄마다 지도 아이콘(켜면 검정 · 끄면 사선 회색)으로 지도에 보일지 (181 Q2, 지도 칩 시트와 같은 값)
// hidden: 볼 수 없게 된 리스트(비공개로 바뀜 · 차단) — 이름 없이 회색 줄 · 지우기 (181 8절, 두 경우를 가르지 않는다)
export function SavedListRows({ saved, hidden, thumbs }: { saved: SavedList[]; hidden: string[]; thumbs: Record<string, Thumb> }) {
  const [onMap, setOnMap] = useState(() => Object.fromEntries(saved.map((l) => [l.id, l.onMap])));
  const [gone, setGone] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const shownOnMap = saved.filter((l) => onMap[l.id]).length;

  function toggle(id: string) {
    const next = !onMap[id];
    setOnMap((m) => ({ ...m, [id]: next }));
    start(async () => {
      const res = await setSavedListsOnMap([id], next);
      if (!res.error) return;
      setOnMap((m) => ({ ...m, [id]: !next }));
      setError(res.error);
    });
  }
  function drop(id: string) {
    setGone((g) => [...g, id]);
    start(async () => {
      const res = await setListSaved(id, false);
      if (!res.error) return;
      setGone((g) => g.filter((x) => x !== id));
      setError(res.error);
    });
  }

  return (
    <section className="flex flex-col">
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="text-[16px] font-bold">저장한 리스트</h2>
        {saved.length > 0 && <span className="text-meta text-muted">지도에 {shownOnMap}개</span>}
      </div>
      {saved.map((l) => (
        <div key={l.id} className="flex min-h-20 items-center gap-1 border-b border-line last:border-b-0">
          <Link href={`/l/${l.id}`} className="flex min-w-0 flex-1 items-center gap-3.5 py-3">
            <ListThumb photos={thumbs[l.id]?.photos ?? []} cuisines={thumbs[l.id]?.cuisines ?? l.cuisines} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-body font-semibold">{l.name}</span>
              {/* 'N곳 | 주인' — 긴 닉네임만 잘리게 주인은 끝 (184 D2) */}
              <MetaLine items={[`${l.count}곳`, l.ownerNickname]} />
              {l.newCount > 0 && (
                <span className="flex items-center gap-1 text-meta font-bold text-ink">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-ink" />
                  새로 담긴 곳 {l.newCount}
                </span>
              )}
            </span>
          </Link>
          <button
            type="button"
            role="switch"
            aria-checked={onMap[l.id]}
            aria-label={`${l.name} 지도에 보이기`}
            onClick={() => toggle(l.id)}
            className={`-mr-2 flex size-11 shrink-0 items-center justify-center ${onMap[l.id] ? "text-ink" : "text-subtle"}`}
          >
            <MapIcon off={!onMap[l.id]} />
          </button>
        </div>
      ))}
      {hidden
        .filter((id) => !gone.includes(id))
        .map((id) => (
          <div key={id} className="flex min-h-16 items-center gap-3 border-b border-line py-2 last:border-b-0">
            <span aria-hidden="true" className="flex size-16 shrink-0 items-center justify-center rounded-[10px] bg-surface text-subtle">
              <MapIcon off />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-body text-muted">볼 수 없게 된 리스트예요</span>
              <span className="text-meta text-subtle">지도에서도 빠졌어요</span>
            </span>
            <button type="button" onClick={() => drop(id)} className="h-11 shrink-0 px-1 text-meta font-semibold text-ink-2">
              지우기
            </button>
          </div>
        ))}
      {saved.length === 0 && hidden.length === 0 && <p className="py-4 text-meta text-muted">공유받은 리스트에서 &lsquo;리스트 저장&rsquo;을 누르면 여기에 모이고 내 지도에도 찍혀요.</p>}
      {error && <Toast message={error} place="top" duration={2500} onClose={() => setError(null)} />}
    </section>
  );
}

// 접은 지도 — 끄면 사선
function MapIcon({ off = false }: { off?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z" />
      <path d="M9 4v13.5M15 6.5V20" />
      {off && <path d="M3.5 3.5l17 17" strokeWidth="2.2" />}
    </svg>
  );
}
