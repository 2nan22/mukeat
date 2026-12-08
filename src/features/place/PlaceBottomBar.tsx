"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { PlaceIntent } from "@/features/auth/paths";
import { takeIntent } from "@/features/auth/resumeIntent";
import { rateNewPlace, removePlaceFromList, saveWantToGo, savePlaceToList } from "./actions";

// inLists: 이 장소가 이미 담긴 내 리스트 — 다시 누르면 뺀다
// intent: 로그인 안 했을 때 누른 버튼 — 로그인하고 돌아오면 이어서 한다 (117)
type Props = { placeId: string; saved: boolean; rated: boolean; lists: { id: string; name: string }[]; inLists: string[]; intent?: PlaceIntent | null };

export function PlaceBottomBar({ placeId, saved, rated, lists, inLists, intent = null }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function run(fn: () => Promise<{ error?: string }>, done: string) {
    start(async () => {
      const res = await fn();
      setMessage(res.error ?? done);
      setOpen(false);
      router.refresh();
    });
  }

  // 한 번만 — 주소의 intent 는 먼저 지워 새로 고침 · 뒤로가기에 되풀이되지 않게
  // 실행은 이 기기에서 로그인 시트를 거쳐 온 때만 — 남이 보낸 ?intent= 링크는 지우기만 (152, 3차 QA T01)
  const resumed = useRef(false);
  useEffect(() => {
    if (!intent || resumed.current) return;
    resumed.current = true;
    // replaceState 는 바로 반영 — router.replace 는 같은 틱의 이동(평가 화면)에 묻혀 주소에 남았다
    window.history.replaceState(window.history.state, "", `/p/${placeId}`);
    if (!takeIntent(placeId, intent)) return;
    if (intent === "list") start(() => setOpen(true));
    else if (intent === "save") {
      if (saved) start(() => setMessage("이미 내 장소에 있어요"));
      else run(() => saveWantToGo(placeId), "가고 싶은 곳에 저장했어요");
    } else if (intent === "rate") {
      if (saved) router.push(`/rate/${placeId}?next=/p/${placeId}`);
      else run(() => rateNewPlace(placeId), "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 그릴 때 한 번
  }, []);

  return (
    <div className="sticky bottom-0 flex flex-col gap-2 border-t border-line bg-white px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
      {message && (
        <p role="status" className="text-center text-meta text-ink-2">
          {message}
        </p>
      )}
      {open && (
        <ul className="max-h-60 overflow-y-auto rounded-btn-l border border-line">
          {lists.length === 0 && <li className="p-4 text-meta text-muted">아직 만든 리스트가 없어요.</li>}
          {lists.map((l) => {
            const inside = inLists.includes(l.id);
            return (
              <li key={l.id}>
                <button
                  type="button"
                  disabled={pending}
                  aria-pressed={inside}
                  onClick={() => (inside ? run(() => removePlaceFromList(placeId, l.id), `'${l.name}'에서 뺐어요`) : run(() => savePlaceToList(placeId, l.id), `'${l.name}'에 담았어요`))}
                  className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-line px-4 text-left text-body last:border-b-0"
                >
                  <span className="min-w-0 truncate">{l.name}</span>
                  {inside && (
                    <span className="flex shrink-0 items-center gap-1 text-meta font-semibold text-ink">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12l5 5 9-10" />
                      </svg>
                      담김
                    </span>
                  )}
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
      {/* 저장한 곳은 담기가 주황 · 평가는 회색 보조, 저장 안 한 곳은 한 번에 저장되는 '가고 싶은 곳 저장'이 주황 */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={saved ? "h-btn-l rounded-btn-l bg-brand text-[16px] font-bold text-white raised-brand" : "h-btn-l rounded-btn-l bg-surface text-[16px] font-bold text-ink"}
        >
          리스트에 담기
        </button>
        {saved ? (
          <Link href={`/rate/${placeId}?next=/p/${placeId}`} className="flex h-btn-l items-center justify-center rounded-btn-l bg-surface text-[16px] font-bold text-ink">
            {rated ? "평가 수정" : "평가하기"}
          </Link>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => saveWantToGo(placeId), "가고 싶은 곳에 저장했어요")}
            className="h-btn-l rounded-btn-l bg-brand text-[16px] font-bold text-white disabled:opacity-60 raised-brand"
          >
            가고 싶은 곳 저장
          </button>
        )}
      </div>
      {!saved && (
        <button type="button" disabled={pending} onClick={() => run(() => rateNewPlace(placeId), "")} className="h-11 text-meta font-semibold text-ink-2 disabled:opacity-60">
          다녀온 곳이면 기록하기
        </button>
      )}
    </div>
  );
}
