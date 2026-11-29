"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { MetaLine } from "@/components/ui/MetaLine";
import { CUISINE_LABEL, type Cuisine } from "@/domain/cuisine";
import { courseKey, COURSE_MAX } from "@/domain/course";
import { metersBetween } from "@/domain/listSort";
import { PlaceMap, type Pin } from "@/features/map/PlaceMap";
import { useBackClose } from "@/lib/nav/useBackClose";
import { courseMenu, openCoursePlace, searchCoursePlaces, setMeetupCourse } from "./actions";

// 코스에 담는 시트 (112, 시안 https://claude.ai/artifact/HA8DbyU99EAmq5sxW3qT4V) — 약속 화면 위 전체 시트, 다른 화면으로 넘어가지 않음
// 위 지도 · 아래 목록, 목록 번호 = 지도 번호. 줄 누르면 핀이 커지고, 핀 누르면 그 줄로. 담기는 코스 끝에 바로 저장하고 시트는 열린 채
// recommend: 지금 동네 추천 가게(이유 한 줄 · 업종 거르기) / search: 카카오 음식점 · 카페 검색(줄 누르면 대표 메뉴)
export type PickItem = { key: string; placeId: string | null; kakaoId: string | null; name: string; cuisine: Cuisine; lat: number; lng: number; address: string; reason: string | null };
type Point = { lat: number; lng: number };

const NEUTRAL = { bg: "#ffffff", text: "#17181c" };
const PICKED = { bg: "#17181c", text: "#ffffff" };

// 만날 곳에서 — 가까우면 걸어서 몇 분, 멀면 거리 (먼 지점인 줄 바로 알게)
function fromMeet(meet: Point | null, p: Point): string | null {
  if (!meet) return null;
  const m = metersBetween(meet, p);
  return m <= 1500 ? `걸어서 약 ${Math.max(1, Math.round((m * 1.3) / 75))}분` : `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)}km`;
}

export function CoursePickSheet({
  mode,
  title,
  meetupId,
  stopIds,
  meet,
  recommended = [],
  onClose,
}: {
  mode: "recommend" | "search";
  title: string;
  meetupId: string;
  stopIds: string[];
  meet: Point | null;
  recommended?: PickItem[];
  onClose: () => void;
}) {
  const router = useRouter();
  useBackClose(true, onClose);
  const [ids, setIds] = useState(stopIds);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<PickItem[] | null>(null);
  const [cuisine, setCuisine] = useState<Cuisine | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [menus, setMenus] = useState<Record<string, { name: string; price: number | null }[] | null>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (mode === "search") input.current?.focus();
  }, [mode]);

  const cuisines = useMemo(() => [...new Set(recommended.map((r) => r.cuisine))], [recommended]);
  const items = mode === "search" ? (hits ?? []) : recommended.filter((r) => !cuisine || r.cuisine === cuisine);
  const full = ids.length >= COURSE_MAX;
  const isPicked = (it: PickItem) => Boolean(it.placeId && ids.includes(it.placeId));

  const pins = useMemo<Pin[]>(
    () => [
      ...(meet ? [{ id: "meet", lat: meet.lat, lng: meet.lng, tier: "unrated" as const, kind: "meet" as const, label: "만날 곳" }] : []),
      ...items.map((it, i) => ({ id: it.key, lat: it.lat, lng: it.lng, tier: "unrated" as const, order: i + 1, color: isPicked(it) ? PICKED : NEUTRAL })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 담은 상태(ids)가 바뀌면 핀 색도
    [items, meet, ids],
  );

  function select(key: string) {
    setSelected(key);
    list.current?.querySelector(`[data-key="${CSS.escape(key)}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const it = items.find((x) => x.key === key);
    if (mode === "search" && it?.kakaoId && !(key in menus)) {
      void courseMenu({ kakaoId: it.kakaoId, name: it.name, lat: it.lat, lng: it.lng }).then((m) => setMenus((cur) => ({ ...cur, [key]: m })));
    }
  }

  function search(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return setMessage("가게 이름을 넣어 주세요");
    setMessage(null);
    setSelected(null);
    startSearch(async () => {
      const res = await searchCoursePlaces({ query, near: meet });
      setHits(res.hits.map((h) => ({ key: `k${h.kakaoId}`, placeId: null, kakaoId: h.kakaoId, name: h.name, cuisine: h.cuisine, lat: h.lat, lng: h.lng, address: h.address, reason: null })));
      setMessage(res.error ?? null);
    });
  }

  async function add(it: PickItem) {
    if (full) return setMessage(`코스는 ${COURSE_MAX}곳까지예요`);
    setAdding(it.key);
    setMessage(null);
    let placeId = it.placeId;
    if (!placeId && it.kakaoId) {
      const opened = await openCoursePlace({ kakaoId: it.kakaoId, name: it.name, lat: it.lat, lng: it.lng });
      placeId = opened.stop?.placeId ?? null;
      if (!placeId) {
        setAdding(null);
        return setMessage(opened.error ?? "가게를 담지 못했어요");
      }
      // 검색 결과 줄도 장소 id 를 알게 — 담음 표시
      setHits((cur) => cur?.map((h) => (h.key === it.key ? { ...h, placeId } : h)) ?? cur);
    }
    if (!placeId) return setAdding(null);
    if (ids.includes(placeId)) {
      setAdding(null);
      return setMessage("이미 코스에 있는 가게예요");
    }
    const next = [...ids, placeId];
    const res = await setMeetupCourse({ meetupId, placeIds: next, expected: courseKey(ids) });
    setAdding(null);
    if (res.error) {
      setMessage(res.error);
      router.refresh();
      return;
    }
    setIds(next);
    router.refresh();
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-40 mx-auto flex w-full max-w-[480px] flex-col bg-white">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-line pr-2 pl-5">
        <h2 className="truncate text-section font-bold tracking-[-0.02em]">{title}</h2>
        <button type="button" onClick={onClose} aria-label="닫기" className="flex size-11 items-center justify-center">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="relative h-[34dvh] min-h-48 shrink-0 bg-map-land">
        <div className="absolute inset-0">
          <PlaceMap pins={pins} selectedId={selected} onSelect={(id) => id !== "meet" && select(id)} padding={[28, 28, 28, 28]} quiet />
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-2 px-5 pt-3">
        {mode === "search" ? (
          <form onSubmit={search} className="flex gap-2">
            <label htmlFor="pick-search" className="sr-only">
              가게 이름
            </label>
            <input
              id="pick-search"
              ref={input}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              maxLength={40}
              enterKeyHint="search"
              placeholder="가게 이름 (예: 을지로 평양냉면)"
              className="h-11 min-w-0 flex-1 rounded-btn-m border border-line-strong px-3.5 text-body outline-none focus:border-ink"
            />
            <button type="submit" disabled={searching} className="h-11 shrink-0 rounded-btn-m bg-ink px-4 text-body font-bold text-white disabled:opacity-60">
              {searching ? "찾는 중" : "찾기"}
            </button>
          </form>
        ) : (
          cuisines.length > 1 && (
            <div role="group" aria-label="업종 거르기" className="relative -mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none]">
              {[null, ...cuisines].map((c) => (
                <button
                  key={c ?? "all"}
                  type="button"
                  aria-pressed={cuisine === c}
                  onClick={() => (setCuisine(c), setSelected(null))}
                  className={`flex h-9 shrink-0 items-center rounded-full px-3.5 text-meta font-semibold ${cuisine === c ? "bg-ink text-white" : "bg-surface text-ink-2"}`}
                >
                  {c ? CUISINE_LABEL[c] : "전체"}
                </button>
              ))}
            </div>
          )
        )}
        {message && (
          <p role="alert" className="text-meta text-danger">
            {message}
          </p>
        )}
      </div>
      <ul ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-2">
        {mode === "search" && hits !== null && hits.length === 0 && !message && <li className="py-10 text-center text-meta text-muted">찾은 가게가 없어요. 이름을 조금 바꿔 보세요.</li>}
        {mode === "recommend" && items.length === 0 && <li className="py-10 text-center text-meta text-muted">이 동네에는 아직 추천할 가게가 없어요</li>}
        {items.map((it, i) => {
          const on = selected === it.key;
          const picked = isPicked(it);
          const menu = menus[it.key];
          return (
            <li key={it.key} data-key={it.key} className={`border-b border-line ${on ? "-mx-5 bg-surface px-5" : ""}`}>
              <div className="flex min-h-16 items-center gap-3 py-2.5">
                <button type="button" onClick={() => select(it.key)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span aria-hidden="true" className={`flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] text-caption font-bold ${on || picked ? "border-ink bg-ink text-white" : "border-ink-2 text-ink"}`}>
                    {i + 1}
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-body font-semibold tracking-[-0.015em]">{it.name}</span>
                    <MetaLine items={[CUISINE_LABEL[it.cuisine], mode === "search" ? it.address : fromMeet(meet, it)]} />
                    {mode === "search" ? fromMeet(meet, it) && <span className="text-caption text-ink-2">만날 곳에서 {fromMeet(meet, it)}</span> : it.reason && <span className="truncate text-caption text-ink-2">{it.reason}</span>}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => add(it)}
                  disabled={picked || adding !== null || (full && !picked)}
                  aria-label={picked ? `${it.name} 코스에 담음` : `${it.name} 코스에 담기`}
                  className={`flex h-9 shrink-0 items-center rounded-full px-3.5 text-meta font-bold disabled:opacity-60 ${picked ? "bg-ink text-white" : "border border-line-strong text-ink"}`}
                >
                  {picked ? "담음" : adding === it.key ? "담는 중" : "담기"}
                </button>
              </div>
              {on && mode === "search" && (
                <div className="flex flex-col gap-1.5 pb-3 pl-9">
                  {menu === undefined ? (
                    <span className="text-caption text-muted">메뉴 불러오는 중</span>
                  ) : menu === null ? (
                    <span className="text-caption text-muted">메뉴 정보가 없어요</span>
                  ) : (
                    <>
                      <span className="text-caption text-muted">대표 메뉴 (카카오맵)</span>
                      <span className="flex flex-wrap gap-1.5">
                        {menu.map((m) => (
                          <span key={m.name} className="rounded-[8px] bg-white px-2 py-0.5 text-caption text-ink-2">
                            {m.name}
                            {m.price !== null ? ` ${m.price.toLocaleString("ko-KR")}원` : ""}
                          </span>
                        ))}
                      </span>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line px-5 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom))]">
        <span className="text-meta text-muted">{mode === "search" ? "담아도 내 장소에는 저장되지 않아요" : `코스 ${ids.length}곳`}</span>
        <button type="button" onClick={onClose} className="h-11 shrink-0 rounded-btn-m bg-ink px-5 text-body font-bold text-white">
          다 담았어요
        </button>
      </div>
    </div>
  );
}
