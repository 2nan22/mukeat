"use client";

import { useListSort } from "@/features/lists/ListSortBar";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BackButton } from "@/components/BackButton";
import { PlaceRow } from "@/components/ui/PlaceRow";
import { CUISINE_LABEL } from "@/domain/cuisine";
import { regionOf } from "@/domain/region";
import { PlaceMap } from "@/features/map/PlaceMap";
import { addToWantToGo, setListSaved } from "./actions";
import type { PublicList } from "./publicList";
import { ShareButton } from "@/components/ui/ShareButton";
import { sharePath } from "./shareLinks";
import { Toast } from "@/components/ui/Toast";
import { takeIntent } from "@/features/auth/resumeIntent";
import type { ListIntent } from "@/features/auth/paths";
import { SafetyMenu } from "@/features/safety/SafetyMenu";
import { placeFromList } from "./listOrigin";
import { ReactionButtons, useListReaction } from "./ListLikes";
import type { ListReaction } from "./listReactions";
import { setListReaction } from "./reactionActions";
import { LIST_COLORS, type ListColor } from "@/domain/listColor";
import type { PinIcon } from "@/domain/pinIcon";
import { honor } from "@/domain/honor";

// save: 로그인한 남의 리스트일 때 — 리스트 저장 · 가게를 가고 싶은 곳으로 담기
// seenAt: 저장해 둔 리스트를 마지막으로 본 때 — 그 뒤 담긴 곳에 '새로 추가'
type Save = { saved: boolean; savedPlaceIds: string[]; seenAt: string | null };

// 아래 목록 시트가 없는 지도 — 위는 뒤로 버튼 자리만
const SHARE_MAP_PADDING = [64, 36, 36, 36] as const;

// resume: 주소의 ?intent= (savelist · like · dislike) — 로그인 시트를 거쳐 돌아온 때만 이어 한다
// owner: 로그인한 남의 리스트일 때 신고 ⋯ (174)
export function PublicListView({
  list,
  signedIn = false,
  covers = {},
  save = null,
  resume = null,
  owner = null,
  pin = null,
}: {
  // 주인이 고른 지도 핀 — 지도 미리보기를 주인 색 · 모양으로 (181-2)
  pin?: { color: ListColor; icon: PinIcon | null } | null;
  list: PublicList;
  signedIn?: boolean;
  covers?: Record<string, string>;
  save?: Save | null;
  resume?: ListIntent | null;
  owner?: { id: string; nickname: string } | null;
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { shown, bar, distanceOf } = useListSort(list.places);
  // 지도도 거른 곳만 — 거르면 남은 곳에 맞춰 다시 맞춘다 · 주인 평가가 안 보이는 곳은 등급 없는 흰 핀
  const pins = useMemo(
    () => shown.map((p) => ({ id: p.placeId, lat: p.lat, lng: p.lng, tier: p.tier, ...(pin ? { color: { bg: LIST_COLORS[pin.color].hex, text: LIST_COLORS[pin.color].text }, icon: pin.icon } : {}) })),
    [shown, pin],
  );
  const [saved, setSaved] = useState(save?.saved ?? false);
  const [mine, setMine] = useState<string[]>(save?.savedPlaceIds ?? []);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean; undo?: boolean } | null>(null);
  // view: '지도 보기' — 저장한 리스트만 띄운 지도로 (181 Q5)
  const [toast, setToast] = useState<{ text: string; view?: boolean; undo?: boolean } | null>(null);
  const savedToast = { text: `내 지도에 ${list.places.length}곳이 찍혔어요`, view: true };
  const [pending, start] = useTransition();
  // 좋아요 · 별로예요 — 머리 줄과 같은 값 (ListReactionProvider)
  const reaction = useListReaction();
  const myReaction = reaction?.mine ?? null;
  const [reacting, startReact] = useTransition();

  // 같은 것을 다시 누르면 취소 · 좋아요와 별로예요는 하나만. 별로예요는 위쪽 알림 5초(되돌리기 = 다시 누르기)
  function react(kind: ListReaction, from: ListReaction | null = myReaction) {
    if (!reaction) return;
    const next = from === kind ? null : kind;
    reaction.setMine(next);
    setMessage(null);
    startReact(async () => {
      const res = await setListReaction(list.id, next);
      if (res.error) {
        reaction.setMine(from);
        return setMessage({ text: res.error, error: true });
      }
      setToast(next === "dislike" ? { text: "이런 리스트는 덜 보여 드릴게요", undo: true } : null);
    });
  }

  // 한 번만 — 주소의 intent 는 먼저 지워 새로 고침 · 뒤로가기에 되풀이되지 않게. 남이 보낸 ?intent= 링크는 지우기만
  const resumed = useRef(false);
  useEffect(() => {
    if (!resume || resumed.current) return;
    resumed.current = true;
    window.history.replaceState(window.history.state, "", `/l/${list.id}`);
    if (!signedIn || !takeIntent(list.id, resume)) return;
    // 좋아요 · 별로예요 — 내 리스트(save 없음)면 버림, 이미 그 반응이면 그대로
    if (resume !== "savelist") {
      if (save && myReaction !== resume) start(() => react(resume, myReaction));
      return;
    }
    // 내 리스트(save 없음)거나 이미 저장했으면 알림만
    if (!save || save.saved) return start(() => setToast({ text: "이미 저장한 리스트예요" }));
    start(async () => {
      const res = await setListSaved(list.id, true);
      if (res.error) return setMessage({ text: res.error, error: true });
      setSaved(true);
      setToast(savedToast);
      // 저장(서버 액션) 뒤 라우터가 옛 주소(?intent=)를 되살린다 — 라우터로 한 번 더 지움
      router.replace(`/l/${list.id}`, { scroll: false });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 그릴 때 한 번
  }, []);
  const remaining = list.places.filter((p) => !mine.includes(p.placeId));

  function add(ids: string[], key: string) {
    setBusy(key);
    setMessage(null);
    start(async () => {
      const res = await addToWantToGo(list.id, ids);
      setBusy(null);
      if (res.error) return setMessage({ text: res.error, error: true });
      setMine((m) => [...new Set([...m, ...ids])]);
      setMessage({ text: ids.length === 1 ? "가고 싶은 곳으로 저장했어요" : `${res.added ?? ids.length}곳을 가고 싶은 곳으로 저장했어요` });
    });
  }
  function toggleSave() {
    const on = !saved;
    setSaved(on);
    setMessage(null);
    start(async () => {
      const res = await setListSaved(list.id, on);
      if (res.error) {
        setSaved(!on);
        setMessage({ text: res.error, error: true });
      } else if (on) setToast(savedToast);
      else setMessage({ text: "저장을 풀었어요", undo: true });
    });
  }

  return (
    <>
      <div className="relative h-[42dvh] shrink-0">
        <div className="absolute inset-0">
          <PlaceMap pins={pins} selectedId={selectedId} onSelect={setSelectedId} padding={SHARE_MAP_PADDING} />
        </div>
        <BackButton fallback="/" className="absolute top-3 left-3 z-10 rounded-full bg-white shadow-float" />
        {/* 링크 공유 리스트는 받은 사람만 보는 약속이라 다시 보내는 버튼을 두지 않는다 */}
        <div className="absolute top-3 right-3 z-10 flex gap-2">
          {list.visibility === "public" && <ShareButton variant="float" path={sharePath.list(list.id)} title={list.name} label="리스트 공유" />}
          {owner && <SafetyMenu userId={owner.id} nickname={owner.nickname} listId={list.id} triggerClassName="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-ink shadow-float" />}
        </div>
      </div>
      {save && remaining.length > 0 && (
        <div className="flex items-center justify-between px-5 pt-3">
          <span className="text-meta text-muted">내 장소에 없는 곳 {remaining.length}곳</span>
          <button type="button" disabled={pending} onClick={() => add(remaining.map((p) => p.placeId), "all")} className="h-11 text-meta font-semibold text-ink disabled:opacity-50">
            {busy === "all" ? "저장 중" : "모두 가고 싶은 곳으로 저장"}
          </button>
        </div>
      )}
      {list.places.length > 1 && <div className="px-5 pt-3">{bar()}</div>}
      <ul className="flex flex-col px-5 pt-2">
        {shown.map((p) => (
          <li key={p.placeId}>
            <PlaceRow
              // 로그인 없이도 가게 화면까지 — 리스트에서 왔다는 표시로 주인 평가를 맨 위에
              href={placeFromList(p.placeId, list.id)}
              thumb={covers[p.placeId]}
              selected={p.placeId === selectedId}
              name={p.name}
              cuisine={p.cuisine}
              tier={p.tier}
              meta={[distanceOf(p), CUISINE_LABEL[p.cuisine], p.categoryName, regionOf(p.address)].filter((v, i, a) => v && v !== "음식점" && a.indexOf(v) === i)}
              note={save?.seenAt && p.addedAt && new Date(p.addedAt) > new Date(save.seenAt) ? <span className="font-bold text-ink">새로 추가</span> : undefined}
              action={
                !save ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="shrink-0 text-subtle" aria-hidden="true">
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                ) : (mine.includes(p.placeId) ? (
                  // 이미 내 장소에 있음 — 누를 수 없는 표시
                  <span role="img" aria-label="내 장소에 있음" className="flex size-11 shrink-0 items-center justify-center text-ink">
                    {flag(true)}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => add([p.placeId], p.placeId)}
                    aria-label={`${p.name} 가고 싶은 곳으로 저장`}
                    aria-busy={busy === p.placeId}
                    className="flex size-11 shrink-0 items-center justify-center text-muted disabled:opacity-50"
                  >
                    {flag(false)}
                  </button>
                ))
              }
            />
          </li>
        ))}
      </ul>

      {save && (
        <div className="fixed inset-x-0 bottom-0 mx-auto flex w-full max-w-[480px] flex-col gap-1 bg-white px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-sheet">
          <div role={message?.error ? "alert" : "status"} className={message ? "flex min-h-9 items-center justify-center gap-2 text-meta" : "sr-only"}>
            <span className={message?.error ? "text-danger" : "text-ink-2"}>{message?.text ?? ""}</span>
            {message?.undo && (
              <button type="button" onClick={toggleSave} className="h-9 font-semibold text-ink underline underline-offset-[3px]">
                되돌리기
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
          {reaction && <ReactionButtons mine={myReaction} onPick={(k) => react(k)} disabled={reacting} />}
          <button
            type="button"
            disabled={pending && busy === null}
            onClick={toggleSave}
            className={`flex h-btn-l min-w-0 flex-1 items-center justify-center gap-1.5 rounded-btn-l text-[16px] font-bold ${saved ? "border border-line-strong bg-white text-ink" : "bg-brand text-white raised-brand"}`}
          >
            {saved && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12l5 5 9-10" />
              </svg>
            )}
            {saved ? "저장한 리스트" : "리스트 저장"}
          </button>
          </div>
          {saved && !message && <p className="pt-1 text-center text-caption text-muted">{`${honor(list.ownerNickname)}이 새로 담는 곳도 지도에 따라와요`}</p>}
        </div>
      )}
      {toast && (
        <Toast
          place="top"
          message={toast.text}
          action={toast.view ? "지도 보기" : toast.undo ? "되돌리기" : undefined}
          onAction={() => {
            if (toast.undo) {
              setToast(null);
              return react("dislike", "dislike");
            }
            router.push(`/map?saved=${list.id}`);
          }}
          onClose={() => setToast(null)}
        />
      )}
    </>
  );
}

// 가고 싶은 곳 표시 — 깃발. 채우면 이미 내 장소에 있음
function flag(filled: boolean) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 21V4h11l-2 4 2 4H6" />
    </svg>
  );
}
