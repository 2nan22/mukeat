"use client";

import { locationAsked, locationState, markLocationAsked } from "@/lib/geo/permission";
import { Memo } from "@/components/ui/Memo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition, type PointerEvent } from "react";
import { TierBadge } from "@/components/ui/TierBadge";
import { CUISINE_LABEL, type Cuisine } from "@/domain/cuisine";
import { honor } from "@/domain/honor";
import { regionOf } from "@/domain/region";
import { TierIcon } from "@/components/ui/TierIcon";
import { TIER_LABEL, type Tier } from "@/domain/tier";
import { LIST_COLORS, type ListColor } from "@/domain/listColor";
import type { MapList } from "@/features/lists/lists";
import { SOURCE_LABEL } from "@/features/import/sourceLinks";
import { SourceMark } from "@/components/brand/BrandLogo";
import { PlaceMap, type MapViewport, type MyLocation } from "./PlaceMap";
import { PeekCards, type NearPlace } from "./PeekCards";
import { PlaceThumb } from "@/components/ui/PlaceThumb";
import { loadPlaceCovers } from "@/features/place/coverActions";
import { MapSearch } from "./MapSearch";
import { openKakaoPlace, type NewPlaceHit } from "@/features/search/actions";
import { followingLine, isListOnly, type MapPlace } from "./myPlaces";
import { Avatar } from "@/components/ui/Avatar";
import { LoaderBubble } from "@/components/ui/EatingLoader";
import { MetaLine } from "@/components/ui/MetaLine";
import { MapAppLink } from "@/components/ui/MapAppLink";
import { navStart } from "@/lib/nav/navStart";
import { Toast } from "@/components/ui/Toast";
import { ListPickSheet } from "@/features/place/ListPickSheet";
import { DEFAULT_PIN_STYLE, type PinStyle } from "@/domain/pinStyle";
import type { PinIcon } from "@/domain/pinIcon";
import { addToWantToGo, setSavedListPin, setSavedListsOnMap } from "@/features/share/actions";
import { PinPickSheet } from "./PinPickSheet";
import { SavedListsSheet } from "./SavedListsSheet";
import type { SavedMapList } from "./savedOnMap";

const TIER_FILTERS: Tier[] = ["three", "two", "one", "notRecommended", "wantToGo", "unrated"];
// 팔로잉 지도는 평가한 곳만이라 평가 등급만
const RATED_FILTERS: Tier[] = ["three", "two", "one", "notRecommended"];
const BY_LIST_KEY = "mukeat-map-by-list";
const BY_LIST_EVENT = "mukeat-map-by-list";
// MUKEAT 으로 바꾸기 전 키 — 기억해 둔 보기 기준을 한 번 이어 받는다 (127)
const OLD_BY_LIST_KEY = "mukkit-map-by-list";
// 저장소가 막힌 브라우저에서도 이번 화면 동안은 바꾼 기준을 쓴다
let byListNow: boolean | null = null;
function readByList(): boolean {
  if (byListNow !== null) return byListNow;
  try {
    return (localStorage.getItem(BY_LIST_KEY) ?? localStorage.getItem(OLD_BY_LIST_KEY)) === "on";
  } catch {
    return false;
  }
}
function setByList(on: boolean) {
  byListNow = on;
  try {
    localStorage.setItem(BY_LIST_KEY, on ? "on" : "off");
    localStorage.removeItem(OLD_BY_LIST_KEY);
  } catch {}
  window.dispatchEvent(new Event(BY_LIST_EVENT));
}
function subscribeByList(cb: () => void) {
  window.addEventListener(BY_LIST_EVENT, cb);
  return () => window.removeEventListener(BY_LIST_EVENT, cb);
}
const CUISINE_ORDER: Cuisine[] = ["korean", "chinese", "japanese", "western", "asian", "snack", "chicken", "bar", "cafe", "other", "nonFood"];

type Focus = { lat: number; lng: number; level: number };
type Snap = "peek" | "half" | "full";
// 목록 높이 — 접힘 · 중간 · 펼침 (화면 높이 대비)
// 펼침은 칩 줄 · 머리줄 · 하단 탭 자리를 남긴다 — 작은 화면에서 칩을 덮지 않게
const CHROME_PX = 300;
const SNAP_CLASS: Record<Snap, string> = { peek: "h-0", half: "h-[40dvh]", full: "h-[min(68dvh,calc(100dvh-300px))]" };
function snapPx(s: Snap): number {
  const vh = window.innerHeight;
  return s === "peek" ? 0 : s === "half" ? vh * 0.4 : Math.max(vh * 0.4, Math.min(vh * 0.68, vh - CHROME_PX));
}
const ORDER: Snap[] = ["peek", "half", "full"];
const ME_ACCURACY_MAX = 300;
const TAP_SLOP = 6;
const AREA_LEVEL = 6;
const HERE_LEVEL = 5;
const PICK_LEVEL = 4;
const FOUND_PIN = "found";
// 지도 위쪽 검색창 · 칩이 덮는 높이
const TOP_COVER_PX = 110;
// 목록을 펼친 동안엔 접힌 시트 높이로 셈 — 목록이 출렁이지 않게
const PEEK_COVER_PX = 165;

// 처음 열 때 — 가장 많이 저장한 지역(시 · 구)의 가운데
function busiestArea(places: MapPlace[]): Focus | null {
  const byRegion = new Map<string, MapPlace[]>();
  for (const p of places) {
    const r = regionOf(p.address);
    if (r) byRegion.set(r, [...(byRegion.get(r) ?? []), p]);
  }
  const top = [...byRegion.values()].sort((a, b) => b.length - a.length)[0];
  if (!top) return null;
  return { lat: top.reduce((n, p) => n + p.lat, 0) / top.length, lng: top.reduce((n, p) => n + p.lng, 0) / top.length, level: AREA_LEVEL };
}

// 마지막으로 보던 자리 — 다른 화면을 여럿 오가면 숨겨 둔 지도 화면이 버려져 새로 그려진다.
// 그때 처음 자리(많이 저장한 지역)로 튀지 않게 이 탭 동안 기억한다 (95)
const lastViewKey = (view: string) => `mk-map-last:${view}`;
function readLastView(view: string): Focus | null {
  if (typeof window === "undefined") return null;
  try {
    const v = JSON.parse(sessionStorage.getItem(lastViewKey(view)) ?? "null") as Focus | null;
    return v && Number.isFinite(v.lat) && Number.isFinite(v.lng) && Number.isFinite(v.level) ? v : null;
  } catch {
    return null;
  }
}
function saveLastView(view: string, v: Focus) {
  try {
    sessionStorage.setItem(lastViewKey(view), JSON.stringify(v));
  } catch {}
}

// view: mine 내 장소 · following 팔로우하는 사람이 평가한 곳 (following: 팔로우 수 — 빈 화면 안내)
export function MapView({
  places: allPlaces,
  initialTiers = [],
  remember = true,
  at = null,
  view = "mine",
  following = 0,
  lists = [],
  saved = [],
  savedPlaces = [],
  onlySaved = false,
  pinStyle = DEFAULT_PIN_STYLE,
}: {
  // 저장한 남의 리스트 · 그 가게(내 장소가 아닌 곳 포함) — 리스트 보기에서 테두리 핀 (181)
  saved?: SavedMapList[];
  savedPlaces?: MapPlace[];
  // 저장한 리스트 하나만 보기(/map?saved=) — 그 리스트 가게를 목록에도 (기억한 보기 기준은 그대로)
  onlySaved?: boolean;
  pinStyle?: PinStyle;
  places: MapPlace[];
  initialTiers?: Tier[];
  // 마지막 자리를 읽고 쓸지 — 리스트 하나만 볼 때는 그 리스트에 맞춰 열고 내 지도 자리도 덮지 않는다 (96-4 QA)
  remember?: boolean;
  at?: { lat: number; lng: number; level?: number } | null;
  view?: "mine" | "following";
  following?: number;
  lists?: MapList[];
}) {
  const isFollowing = view === "following";
  const router = useRouter();
  // 핀 색 기준 — 등급(기본) · 리스트. 고른 기준은 이 기기에 기억
  // 내 리스트가 없어도 저장한 리스트가 있으면 리스트 보기 (181) · 저장한 리스트 하나만 볼 때는 전환 없음
  const canByList = !isFollowing && !onlySaved && (lists.length > 0 || saved.length > 0);
  const rememberedByList = useSyncExternalStore(subscribeByList, () => canByList && readByList(), () => false);
  const byList = onlySaved || rememberedByList;
  const [pickedLists, setPickedLists] = useState<string[]>([]);
  // 저장한 리스트 켜고 끄기 · 핀은 바로 바꿔 보이고 서버에 저장 — 새 값이 오면 그것으로
  const [savedLists, setSavedLists] = useState(saved);
  const [savedFrom, setSavedFrom] = useState(saved);
  if (savedFrom !== saved) {
    setSavedFrom(saved);
    setSavedLists(saved);
  }
  const [savedOpen, setSavedOpen] = useState(false);
  const [pinEdit, setPinEdit] = useState<SavedMapList | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const savedOn = useMemo(() => savedLists.filter((l) => onlySaved || l.onMap), [savedLists, onlySaved]);
  // 장소마다 담긴 (켜 둔) 저장한 리스트 — 최근에 담은 순
  const savedOfPlace = useMemo(() => {
    const m = new Map<string, { list: SavedMapList; addedAt: string }[]>();
    for (const l of savedOn) for (const it of l.items) m.set(it.placeId, [...(m.get(it.placeId) ?? []), { list: l, addedAt: it.addedAt }]);
    for (const v of m.values()) v.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    return m;
  }, [savedOn]);
  function toggleSaved(ids: string[], on: boolean) {
    const before = savedLists;
    setSavedLists((ls) => ls.map((l) => (ids.includes(l.id) ? { ...l, onMap: on } : l)));
    void setSavedListsOnMap(ids, on).then((res) => {
      if (!res.error) return;
      setSavedLists(before);
      setSavedNotice(res.error);
    });
  }
  function pickSavedPin(l: SavedMapList, next: { color: ListColor | null; icon: PinIcon | null }) {
    const color = next.color ?? l.color;
    const iconChanged = next.icon !== l.icon;
    const iconMine = l.iconMine || iconChanged;
    const nextList = { ...l, color, colorMine: true, icon: next.icon, iconMine };
    const before = savedLists;
    setSavedLists((ls) => ls.map((x) => (x.id === l.id ? nextList : x)));
    setPinEdit(nextList);
    void setSavedListPin(l.id, { color, icon: iconMine ? (next.icon ?? "none") : null }).then((res) => {
      if (!res.error) return;
      setSavedLists(before);
      setSavedNotice(res.error);
    });
  }
  // 장소마다 담긴 리스트 — 최근에 담은 순
  const listsOfPlace = useMemo(() => {
    const m = new Map<string, { id: string; addedRank: number }[]>();
    for (const l of lists) l.placeIds.forEach((pid, i) => m.set(pid, [...(m.get(pid) ?? []), { id: l.id, addedRank: i }]));
    return m;
  }, [lists]);
  const listById = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists]);
  // 팔로잉 지도 사람 거르기 — 고른 사람의 평가만 남기고, 핀 색도 그 사람들 중 가장 높은 등급으로
  const [people, setPeople] = useState<string[]>([]);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const peopleSheet = useRef<HTMLElement>(null);
  useEffect(() => {
    if (peopleOpen) peopleSheet.current?.focus();
  }, [peopleOpen]);
  const places = useMemo(
    () =>
      people.length === 0
        ? allPlaces
        : allPlaces.flatMap((p) => {
            const rs = (p.raters ?? []).filter((r) => people.includes(r.userId));
            const ls = (p.listedBy ?? []).filter((l) => people.includes(l.userId));
            return rs.length || ls.length ? [{ ...p, raters: rs, listedBy: ls, tier: rs[0]?.tier ?? "unrated" }] : [];
          }),
    [allPlaces, people],
  );
  // 지도에 나온 팔로잉 — 평가하거나 리스트에 담은 곳 많은 순
  const raterList = useMemo(() => {
    const m = new Map<string, { userId: string; nickname: string; count: number }>();
    for (const p of allPlaces) {
      const who = new Map([...(p.raters ?? []), ...(p.listedBy ?? [])].map((r) => [r.userId, r.nickname]));
      for (const [userId, nickname] of who) m.set(userId, { userId, nickname, count: (m.get(userId)?.count ?? 0) + 1 });
    }
    return [...m.values()].sort((a, b) => b.count - a.count || a.nickname.localeCompare(b.nickname));
  }, [allPlaces]);
  const firstPicked = raterList.find((r) => r.userId === people[0])?.nickname ?? "";
  const peopleLabel = people.length === 0 ? "사람" : people.length === 1 ? firstPicked : `사람 ${people.length}`;
  // 목록 제목 — 고른 사람이 있으면 그 사람 기준으로
  const whoseLabel = people.length === 0 ? "팔로잉이" : people.length === 1 ? `${honor(firstPicked)}이` : `고른 ${people.length}명이`;
  // 팔로잉 지도는 누군가 그 등급을 줬으면 해당 (핀 색은 가장 높은 등급)
  const tierMatch = (p: MapPlace, ts: Tier[]) => ts.length === 0 || (p.raters ? p.raters.some((r) => ts.includes(r.tier)) : ts.includes(p.tier));
  // 리스트 하나만 볼 때는 전체 맞춤, 아니면 위치 · 많이 저장한 지역에서 시작
  const [focus, setFocus] = useState<Focus | null>(() => (at ? { lat: at.lat, lng: at.lng, level: at.level ?? HERE_LEVEL } : ((remember ? readLastView(view) : null) ?? (places.length > 30 ? busiestArea(places) : null))));
  // 이번에 새로 연 지도면(마지막 자리 없음) 위치를 허락한 사람은 내 위치에서 시작 — 화면 안에서 오가면 마지막 자리 그대로 (137)
  const [startHere] = useState(() => !at && remember && readLastView(view) === null);
  const [locating, setLocating] = useState(false);
  const [me, setMe] = useState<MyLocation | null>(null);
  // 내 위치가 지도 가운데일 때만 버튼을 파랗게 — 지도를 손으로 옮기면 해제
  const [centered, setCentered] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);
  // 첫 위치가 오기 전에 지도를 옮겼으면 그 자리로 끌어가지 않는다 (140)
  const userMoved = useRef(false);
  // 내 위치로 옮기는 것은 처음 한 번만 — 화면이 다시 보일 때(효과가 다시 돎) 마지막 자리를 지키게 (95 · 140)
  const recenterOnce = useRef(startHere);
  const [askLoc, setAskLoc] = useState(false);
  function answerAsk(allow: boolean) {
    markLocationAsked();
    setAskLoc(false);
    if (allow) goHere();
  }
  // 처음 누르면 위치를 따라가기 시작하고 그 자리로, 다시 누르면 내 위치로 돌아오기
  // quiet: 화면을 열 때 저절로 시작 — 실패해도 오류를 띄우지 않는다 (140)
  function startWatch(recenter: boolean, quiet = false) {
    let first = recenter;
    watchId.current = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setLocating(false);
        setMe({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy });
        if (first && !userMoved.current) {
          setFocus({ lat: coords.latitude, lng: coords.longitude, level: HERE_LEVEL });
          setCentered(true);
        }
        first = false;
      },
      (err) => {
        setLocating(false);
        // 거절했으면 허용 카드도 닫는다 (140)
        if (err.code === err.PERMISSION_DENIED) {
          setAskLoc(false);
          markLocationAsked();
        }
        if (!quiet) setLocError(err.code === err.PERMISSION_DENIED ? "위치 권한이 꺼져 있어요. 브라우저 설정에서 허용해 주세요" : "지금은 위치를 찾을 수 없어요");
        if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 15_000 },
    );
  }
  function goHere() {
    if (me) {
      setCentered(true);
      return setFocus({ lat: me.lat, lng: me.lng, level: HERE_LEVEL });
    }
    if (!navigator.geolocation) return setLocError("이 브라우저에서는 위치를 쓸 수 없어요");
    setLocating(true);
    setLocError(null);
    userMoved.current = false;
    startWatch(true);
  }
  // 위치를 이미 허락했으면 버튼을 누르지 않아도 내 위치 점을 띄운다 — 묻지는 않는다 (137)
  useEffect(() => {
    let alive = true;
    void locationState().then((state) => {
      if (!alive || watchId.current !== null) return;
      if (state === "granted") {
        startWatch(recenterOnce.current, true);
        recenterOnce.current = false;
      }
      // 아직 안 물은 사람은 새로 연 내 지도에서 작은 카드로 한 번 — 앱을 켜자마자 묻지 않는다 (137 B안)
      // 가게 자리 · 리스트 하나로 연 지도에서는 띄우지 않는다(허용하면 보던 곳을 떠나서, 140)
      else if (startHere && state !== "denied" && !locationAsked()) setAskLoc(true);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 한 번만
  }, []);
  // 지도 탭을 떠나거나 화면이 가려지면 위치 따라가기를 멈춘다 (배터리) — 돌아오면 다시
  const watching = me !== null;
  useEffect(() => {
    if (!watching) return;
    const onVisible = () => {
      if (document.hidden) {
        if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
      } else if (watchId.current === null) startWatch(false, true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [watching]);
  // 숨겨졌다 다시 보일 때(cacheComponents) 다시 시작할 수 있게 비운다 (140)
  useEffect(
    () => () => {
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!locError) return;
    const t = setTimeout(() => setLocError(null), 5000);
    return () => clearTimeout(t);
  }, [locError]);
  const [tiers, setTiers] = useState<Tier[]>(initialTiers);
  const [cuisines, setCuisines] = useState<Cuisine[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 지도 검색으로 찾은 새 가게 — 임시 핀 · 아래 카드
  const [found, setFound] = useState<NewPlaceHit | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  // 접힌 목록에서 맨 앞 카드 — 그 핀을 강조
  const [peekId, setPeekId] = useState<string | null>(null);
  // 카드를 넘기면 그 가게를 지도 가운데로 — 옮기는 동안은 카드 순서를 다시 매기지 않는다(넘기던 카드가 튀지 않게)
  const [centerOn, setCenterOn] = useState<{ id: string; n: number } | null>(null);
  const holdViewUntil = useRef(0);
  const onSwipe = useCallback((id: string) => {
    holdViewUntil.current = Date.now() + 900;
    setCenterOn({ id, n: Date.now() });
  }, []);
  const zoomRef = useRef<((step: number) => void) | null>(null);
  // 지금 지도에 보이는 범위 — 접힌 목록 카드가 따른다
  // bottomCover: 지도가 멈춘 순간 접힌 시트가 덮은 높이 (이벤트에서 잰다)
  const [viewport, setViewport] = useState<(MapViewport & { bottomCover: number }) | null>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const coverOf = (snapNow: string) => (snapNow === "peek" ? (sheetRef.current?.offsetHeight ?? 0) : PEEK_COVER_PX);
  // 카드 · 목록의 대표 사진 — 화면에 나온 곳만 한 번씩 묻는다
  const [covers, setCovers] = useState<Record<string, string>>({});
  const askedCovers = useRef(new Set<string>());
  function pickMine(placeId: string) {
    const p = places.find((x) => x.placeId === placeId);
    if (!p) return;
    // 거르기 때문에 안 보이는 곳이면 거르기를 풀고 보여 준다
    if (!(tierMatch(p, tiers) && (cuisines.length === 0 || cuisines.includes(p.cuisine)))) {
      setTiers([]);
      setCuisines([]);
    }
    setFound(null);
    setSelectedId(placeId);
    setFocus({ lat: p.lat, lng: p.lng, level: PICK_LEVEL });
  }
  function pickNew(hit: NewPlaceHit) {
    setSelectedId(null);
    setFound(hit);
    setFocus({ lat: hit.lat, lng: hit.lng, level: PICK_LEVEL });
  }
  const [filterOpen, setFilterOpen] = useState(false);
  const [snap, setSnap] = useState<Snap>(process.env.NEXT_PUBLIC_KAKAO_MAP_KEY ? "peek" : "half");
  // 접힌 시트 높이가 지도가 멈춘 뒤에 바뀌면 덮은 높이도 다시 잰다 (151, 97 QA '이 화면에 N곳'이 새로 고침 앞뒤로 다름)
  // 새로 고친 직후엔 카드가 그려지기 전 높이로 세고 지도를 옮길 때까지 그대로 남던 것
  useEffect(() => {
    const el = sheetRef.current;
    if (!el || snap !== "peek" || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (drag.current) return; // 끄는 동안은 놓은 뒤 한 번만
      const h = el.offsetHeight;
      setViewport((v) => (v && v.bottomCover !== h ? { ...v, bottomCover: h } : v));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [snap]);
  const listRef = useRef<HTMLUListElement>(null);
  const drag = useRef<{ y: number; h: number; t: number; moved: boolean } | null>(null);
  const frame = useRef(0);

  // 시트 끌기 — 손잡이 · 머리줄에서 누르면 화면 어디로 움직여도 따라간다
  // 끄는 동안은 목록 높이만 직접 바꾸고(다시 그리기 없음), 놓으면 가까운 단계(빠르게 밀면 그 방향)로
  function onSheetDown(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const list = listRef.current;
    if (!list) return;
    drag.current = { y: e.clientY, h: list.offsetHeight, t: e.timeStamp, moved: false };
    const move = (ev: globalThis.PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dy = d.y - ev.clientY;
      if (!d.moved && Math.abs(dy) < TAP_SLOP) return;
      d.moved = true;
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        list.style.transition = "none";
        list.style.height = `${Math.max(0, Math.min(snapPx("full"), d.h + dy))}px`;
      });
    };
    const up = (ev: globalThis.PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      cancelAnimationFrame(frame.current);
      const d = drag.current;
      drag.current = null;
      list.style.transition = "";
      list.style.height = "";
      if (!d?.moved) return;
      // 끌고 놓은 자리에서 이어지는 클릭(목록 보기 버튼 등)은 한 번 무시
      const swallow = (c: MouseEvent) => (c.preventDefault(), c.stopPropagation());
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, true), 300);
      const h = Math.max(0, d.h + (d.y - ev.clientY));
      const speed = (d.y - ev.clientY) / Math.max(1, ev.timeStamp - d.t);
      const nearest = ORDER.reduce((a, b) => (Math.abs(snapPx(b) - h) < Math.abs(snapPx(a) - h) ? b : a));
      const from = ORDER.reduce((a, b) => (Math.abs(snapPx(b) - d.h) < Math.abs(snapPx(a) - d.h) ? b : a));
      const step = speed > 0.5 ? 1 : speed < -0.5 ? -1 : 0;
      // 빠르게 밀면 최소 한 단계, 멀리 끌었으면 가까운 단계까지
      const stepped = ORDER.indexOf(from) + step;
      const target = step > 0 ? Math.max(stepped, ORDER.indexOf(nearest)) : step < 0 ? Math.min(stepped, ORDER.indexOf(nearest)) : ORDER.indexOf(nearest);
      setSnap(ORDER[Math.max(0, Math.min(2, target))]);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }
  const listOpen = snap !== "peek";
  const up1 = (s: Snap) => ORDER[Math.min(2, ORDER.indexOf(s) + 1)];
  const down1 = (s: Snap) => ORDER[Math.max(0, ORDER.indexOf(s) - 1)];

  // 리스트로 보기 핀 색 — 고른 리스트가 있으면 그중, 없으면 전체 중 가장 최근에 담은 리스트 · 어느 리스트에도 없으면 회색
  function topList(placeId: string): { list: MapList; more: number } | null {
    const mine = (listsOfPlace.get(placeId) ?? []).filter((x) => pickedLists.length === 0 || pickedLists.includes(x.id));
    const top = [...mine].sort((a, b) => a.addedRank - b.addedRank)[0];
    return top ? { list: listById.get(top.id)!, more: mine.length - 1 } : null;
  }
  // 내 리스트에 없고 저장한 리스트에만 있는 내 장소는 그 리스트 색으로 꽉 찬 핀 (내 장소라서)
  function pinOf(placeId: string): { color: { bg: string; text: string }; icon: PinIcon | null } | undefined {
    const t = topList(placeId);
    const s = t || pickedLists.length > 0 ? undefined : savedOfPlace.get(placeId)?.[0]?.list;
    const key = t?.list.color ?? s?.color;
    if (!key) return undefined;
    const c = LIST_COLORS[key];
    return { color: { bg: c.hex, text: c.text }, icon: (t ? t.list.icon : s?.icon) ?? null };
  }
  // 저장한 리스트에만 있는 곳(내 장소 아님) — 리스트 보기 · 내 리스트를 고르지 않았을 때만, 묶지 않는 테두리 핀
  const myIds = useMemo(() => new Set(allPlaces.map((p) => p.placeId)), [allPlaces]);
  const savedShown = useMemo(
    () =>
      byList && pickedLists.length === 0 && !isFollowing
        ? savedPlaces.filter((p) => !myIds.has(p.placeId) && savedOfPlace.has(p.placeId) && (cuisines.length === 0 || cuisines.includes(p.cuisine)))
        : [],
    [byList, pickedLists, isFollowing, savedPlaces, myIds, savedOfPlace, cuisines],
  );
  const shownMine = useMemo(
    () =>
      places.filter(
        (p) =>
          (byList ? pickedLists.length === 0 || (listsOfPlace.get(p.placeId) ?? []).some((x) => pickedLists.includes(x.id)) : tierMatch(p, tiers)) &&
          (cuisines.length === 0 || cuisines.includes(p.cuisine)),
      ),
    [places, tiers, cuisines, byList, pickedLists, listsOfPlace],
  );
  // 저장한 리스트 하나만 볼 때는 그 리스트 가게가 목록 · 카드에도
  const shown = useMemo(() => (onlySaved ? [...shownMine, ...savedShown] : shownMine), [onlySaved, shownMine, savedShown]);
  const pins = useMemo(
    () => [
      ...shownMine.map((p) => {
        const pin = byList ? pinOf(p.placeId) : undefined;
        return { id: p.placeId, lat: p.lat, lng: p.lng, tier: isListOnly(p) ? null : p.tier, color: byList ? (pin?.color ?? null) : undefined, icon: pin?.icon };
      }),
      ...savedShown.map((p) => {
        const l = savedOfPlace.get(p.placeId)![0].list;
        return { id: p.placeId, lat: p.lat, lng: p.lng, tier: null, saved: true, color: { bg: LIST_COLORS[l.color].hex, text: "#ffffff" }, icon: l.icon };
      }),
      ...(found ? [{ id: FOUND_PIN, lat: found.lat, lng: found.lng, tier: "unrated" as const, kind: "found" as const }] : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pinOf 는 byList · pickedLists · listsOfPlace · savedOfPlace 로 정해진다
    [shownMine, savedShown, found, byList, pickedLists, listsOfPlace, savedOfPlace],
  );
  // 보이는 지도 안의 내 장소 · 보이는 가운데에서 가까운 순
  // 위 검색창 · 칩, 아래 접힌 시트에 가려진 줄은 뺀다
  const inView = useMemo((): NearPlace[] => {
    if (!viewport || !viewport.height) return [];
    const { south, west, north, east, height, bottomCover } = viewport;
    const span = north - south;
    const top = north - span * (TOP_COVER_PX / height);
    const bottom = south + span * (bottomCover / height);
    const center = { lat: (top + bottom) / 2, lng: (west + east) / 2 };
    const k = Math.cos((center.lat * Math.PI) / 180);
    const meters = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * k) * 111_000;
    return shown
      .filter((p) => p.lat >= bottom && p.lat <= top && p.lng >= west && p.lng <= east)
      .sort((a, b) => meters(a, center) - meters(b, center))
      .map((p) => ({ ...p, meters: me ? meters(p, me) : null }));
  }, [shown, viewport, me]);
  // 머리줄 '저장한 리스트 N곳' — 핀으로만 보이는 곳 수 (목록에는 넣지 않음)
  const savedInView = useMemo(() => {
    if (onlySaved || !viewport || savedShown.length === 0) return 0;
    const { south, west, north, east } = viewport;
    return savedShown.filter((p) => p.lat >= south && p.lat <= north && p.lng >= west && p.lng <= east).length;
  }, [onlySaved, viewport, savedShown]);
  // 펼친 목록도 화면 안 · 가까운 순 (지도가 아직 안 떴으면 전체)
  // 접힌 동안엔 줄을 그리지 않는다 — 넓게 보면 안 보이는 1000줄을 지도를 움직일 때마다 다시 그리던 것 (69, 97 R26). 접힌 카드는 PeekCards 가 따로 그린다
  const listed: MapPlace[] = !listOpen ? [] : viewport ? inView : shown;
  const filtered = tiers.length > 0 || cuisines.length > 0 || people.length > 0 || pickedLists.length > 0;
  const resetFilters = () => (setTiers([]), setCuisines([]), setPeople([]), setPickedLists([]));
  // 대표 사진은 접힌 카드 · 펼친 목록의 앞 20곳
  const coverKey = (listOpen ? listed : inView).slice(0, 20).map((p) => p.placeId).join(",");
  useEffect(() => {
    const ids = coverKey ? coverKey.split(",").filter((id) => !askedCovers.current.has(id)) : [];
    if (ids.length === 0) return;
    const t = setTimeout(async () => {
      ids.forEach((id) => askedCovers.current.add(id));
      const got = await loadPlaceCovers(ids).catch(() => ({}));
      if (Object.keys(got).length) setCovers((c) => ({ ...c, ...got }));
    }, 250);
    return () => clearTimeout(t);
  }, [coverKey]);
  const presentCuisines = CUISINE_ORDER.filter((c) => places.some((p) => p.cuisine === c));
  const selected = shown.find((p) => p.placeId === selectedId) ?? savedShown.find((p) => p.placeId === selectedId) ?? null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="absolute inset-0">
        <PlaceMap
          pins={pins}
          pinStyle={pinStyle}
          selectedId={selected?.placeId ?? (found ? FOUND_PIN : null)}
          highlightId={snap === "peek" && !selected && !found ? peekId : null}
          onSelect={(id) => (id === FOUND_PIN ? undefined : (setFound(null), setSelectedId(id)))}
          zoomRef={zoomRef}
          onViewChange={(v) => {
            if (remember) saveLastView(view, { lat: v.center.lat, lng: v.center.lng, level: v.level });
            if (Date.now() < holdViewUntil.current) return;
            setViewport({ ...v, bottomCover: coverOf(snap) });
          }}
          centerOn={centerOn}
          cluster
          focus={focus}
          refit="hidden"
          me={me && me.accuracy <= ME_ACCURACY_MAX ? me : me ? { ...me, accuracy: 0 } : null}
          onUserMove={() => {
            userMoved.current = true;
            setCentered(false);
          }}
        />
      </div>

      <div className="pointer-events-none relative z-20 flex flex-col gap-1 pt-2">
        <MapSearch
          places={places}
          onPickMine={pickMine}
          onPickNew={pickNew}
          onOpenChange={setSearchOpen}
          onClear={() => setFound(null)}
          near={viewport ? { lat: (viewport.north + viewport.south) / 2, lng: (viewport.east + viewport.west) / 2 } : null}
          mineLabel={isFollowing ? "팔로잉 지도에 있는 곳" : undefined}
          freshLabel={isFollowing ? "팔로잉 지도에 없는 가게" : undefined}
        />
        <div className={searchOpen || (isFollowing && allPlaces.length === 0) ? "invisible" : ""}>
        <ChipRow label="거르기">
          {isFollowing && raterList.length > 1 && (
            <>
              <Chip pressed={people.length > 0} onClick={() => setPeopleOpen(true)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
                </svg>
                <span className="max-w-[8rem] truncate">{peopleLabel}</span>
              </Chip>
              {people.length > 0 && (
                <button type="button" onClick={() => setPeople([])} aria-label="사람 거르기 풀기" className="-ml-1 flex h-11 w-8 shrink-0 items-center justify-center">
                  <span className="flex size-6 items-center justify-center rounded-full bg-white text-ink shadow-float">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </span>
                </button>
              )}
              <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 self-center bg-line-strong" />
            </>
          )}
          {canByList && (
            <>
              <div role="radiogroup" aria-label="핀 색 기준" className="pointer-events-auto flex h-11 shrink-0 items-center">
                <span className="flex h-8 items-center gap-0.5 rounded-full bg-white p-0.5 shadow-float">
                  {[false, true].map((on) => (
                    <button
                      key={String(on)}
                      type="button"
                      role="radio"
                      aria-checked={byList === on}
                      onClick={() => setByList(on)}
                      className={`h-7 rounded-full px-2.5 text-meta whitespace-nowrap ${byList === on ? "font-bold text-ink ring-[1.5px] ring-ink ring-inset" : "text-muted"}`}
                    >
                      {on ? "리스트" : "등급"}
                    </button>
                  ))}
                </span>
              </div>
              <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 self-center bg-line-strong" />
            </>
          )}
          {onlySaved ? (
            <>
              <Chip pressed={false} onClick={() => router.replace("/map")}>
                전체
              </Chip>
              {savedLists.map((l) => (
                <Chip key={l.id} pressed onClick={() => router.replace("/map")}>
                  <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-white ring-2 ring-inset" style={{ ["--tw-ring-color" as string]: LIST_COLORS[l.color].hex }} />
                  <span className="max-w-[12rem] truncate">{`${honor(l.ownerNickname)} ${l.name}`}</span>
                </Chip>
              ))}
            </>
          ) : byList ? (
            <>
              <Chip pressed={pickedLists.length === 0} onClick={() => setPickedLists([])}>
                전체
              </Chip>
              {savedLists.length > 0 && (
                <Chip pressed={false} onClick={() => setSavedOpen(true)} haspopup>
                  <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-white ring-2 ring-ink ring-inset" />
                  저장한 리스트 {savedOn.length}
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </Chip>
              )}
              {lists.map((l) => (
                <Chip key={l.id} pressed={pickedLists.includes(l.id)} onClick={() => setPickedLists(toggle(pickedLists, l.id))}>
                  <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full ring-1 ring-white" style={{ background: LIST_COLORS[l.color].hex }} />
                  <span className="max-w-[9rem] truncate">{l.name}</span>
                  {l.imported && l.source && <SourceMark source={l.source} size={14} />}
                </Chip>
              ))}
            </>
          ) : (
            <>
              <Chip pressed={tiers.length === 0 && people.length === 0} onClick={() => (setTiers([]), setPeople([]))}>
                전체
              </Chip>
              {(isFollowing ? RATED_FILTERS : TIER_FILTERS).map((t) => (
                <Chip key={t} pressed={tiers.includes(t)} onClick={() => setTiers(toggle(tiers, t))}>
                  <TierIcon tier={t} color={t === "wantToGo" && tiers.includes(t) ? "#ffffff" : undefined} />
                  {TIER_LABEL[t]}
                </Chip>
              ))}
            </>
          )}
          <Chip pressed={cuisines.length > 0} onClick={() => setFilterOpen(true)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            {cuisines.length > 0 ? `음식 종류 ${cuisines.length}` : "음식 종류"}
          </Chip>
        </ChipRow>
        </div>
        {askLoc && !me && !searchOpen && (
          <div role="region" aria-label="위치 허용" className="pointer-events-auto mx-4 mt-1 rounded-[14px] bg-white p-3 shadow-float">
            <p className="text-meta font-bold text-ink">내 위치에서 시작하려면 위치를 허용해 주세요</p>
            <div className="mt-2 flex gap-1.5">
              <button type="button" onClick={() => answerAsk(true)} className="h-10 flex-1 rounded-[10px] bg-brand text-meta font-bold text-white">
                허용하기
              </button>
              <button type="button" onClick={() => answerAsk(false)} className="h-10 flex-1 rounded-[10px] bg-surface text-meta font-medium text-ink">
                닫기
              </button>
            </div>
          </div>
        )}
      </div>

      {peopleOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/30" onClick={() => setPeopleOpen(false)}>
          <section
            ref={peopleSheet}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="사람 고르기"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.key === "Escape" && setPeopleOpen(false)}
            className="flex max-h-[80dvh] w-full max-w-[480px] flex-col gap-3 rounded-t-[20px] bg-white px-5 outline-none pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
          >
            <span aria-hidden="true" className="mx-auto block h-1 w-9 rounded-full bg-line-strong" />
            <div className="flex items-center justify-between">
              <h2 className="text-section font-bold">누구의 지도를 볼까요?</h2>
              {people.length > 0 && (
                <button type="button" onClick={() => setPeople([])} className="h-11 text-meta text-muted">
                  초기화
                </button>
              )}
            </div>
            <ul className="-mx-5 flex flex-col overflow-y-auto px-5">
              {raterList.map((r) => {
                const on = people.includes(r.userId);
                return (
                  <li key={r.userId}>
                    <button type="button" aria-pressed={on} onClick={() => setPeople(toggle(people, r.userId))} className="flex h-12 w-full items-center gap-3 text-left">
                      <Avatar name={r.nickname} size={32} userId={r.userId} />
                      <span className={`min-w-0 flex-1 truncate text-body ${on ? "font-bold" : ""}`}>{r.nickname}</span>
                      <span className="text-meta text-muted">{r.count}곳</span>
                      <span aria-hidden="true" className={`flex size-6 items-center justify-center rounded-full ${on ? "bg-ink text-white" : "border border-line-strong"}`}>
                        {on && (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 12l5 5 9-10" />
                          </svg>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              disabled={shown.length === 0}
              onClick={() => setPeopleOpen(false)}
              className="h-btn-l shrink-0 rounded-btn-l bg-brand text-[16px] font-bold text-white raised-brand disabled:bg-surface disabled:text-subtle disabled:shadow-none"
            >
              {shown.length > 0 ? `${shown.length}곳 보기` : "고른 곳이 없어요"}
            </button>
          </section>
        </div>
      )}

      {filterOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/30" onClick={() => setFilterOpen(false)}>
          <section
            role="dialog"
            aria-label="음식 종류"
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-[480px] flex-col gap-4 rounded-t-[20px] bg-white px-5 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
          >
            <span aria-hidden="true" className="mx-auto block h-1 w-9 rounded-full bg-line-strong" />
            <div className="flex items-center justify-between">
              <h2 className="text-section font-bold">음식 종류</h2>
              {cuisines.length > 0 && (
                <button type="button" onClick={() => setCuisines([])} className="h-9 text-meta text-muted">
                  초기화
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {presentCuisines.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={cuisines.includes(c)}
                  onClick={() => setCuisines(toggle(cuisines, c))}
                  className={`h-9 rounded-full px-3.5 text-meta font-medium ${cuisines.includes(c) ? "bg-ink text-white" : "bg-surface text-ink-2"}`}
                >
                  {CUISINE_LABEL[c]} <span className="opacity-60">{places.filter((p) => p.cuisine === c).length}</span>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setFilterOpen(false)} className="h-btn-l rounded-btn-l bg-brand text-[16px] font-bold text-white raised-brand">
              {shown.length}곳 보기
            </button>
          </section>
        </div>
      )}

      {savedOpen && !pinEdit && (
        <SavedListsSheet lists={savedLists} onToggle={toggleSaved} onEditPin={setPinEdit} onClose={() => setSavedOpen(false)} />
      )}
      {pinEdit && (
        <PinPickSheet
          kind="saved"
          title="지도 핀"
          subtitle={`${honor(pinEdit.ownerNickname)} 리스트 ${pinEdit.name}`}
          color={pinEdit.color}
          icon={pinEdit.icon}
          iconNote={!pinEdit.iconMine && pinEdit.ownerIcon ? `${honor(pinEdit.ownerNickname)} 모양을 따라가요` : null}
          footNote={!pinEdit.iconMine ? `다른 모양을 고르면 ${honor(pinEdit.ownerNickname)}이 바꿔도 그대로예요. 내 지도에서만 바뀌어요` : "고르면 내 지도에서만 바로 바뀌어요"}
          onPick={(next) => pickSavedPin(pinEdit, next)}
          onClose={() => setPinEdit(null)}
        />
      )}
      {savedNotice && <Toast message={savedNotice} place="top" duration={2500} onClose={() => setSavedNotice(null)} />}

      <div className="flex-1" />

      <section ref={sheetRef} className={`relative z-10 rounded-t-2xl bg-white px-5 shadow-sheet ${snap === "peek" && !selected && !found ? "pb-3" : "pb-5"}`}>
        {!(snap === "full" && !selected) && (
          <div className="absolute right-4 bottom-full mb-3 flex flex-col items-end gap-2">
            {locError && (
              <p role="status" className="max-w-60 rounded-[12px] bg-ink px-3 py-2 text-meta leading-normal text-white shadow-float">
                {locError}
              </p>
            )}
            {/* 확대 · 축소 — 내 위치 버튼 위, 시트와 같이 움직인다 */}
            <div className="flex flex-col overflow-hidden rounded-[12px] bg-white shadow-float">
              {([
                ["확대", -1, "M12 5v14M5 12h14"],
                ["축소", 1, "M5 12h14"],
              ] as const).map(([label, step, d], i) => (
                <button key={label} type="button" aria-label={label} onClick={() => zoomRef.current?.(step)} className={`flex size-11 items-center justify-center text-ink ${i === 0 ? "border-b border-line" : ""}`}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d={d} />
                  </svg>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={goHere}
              disabled={locating}
              aria-busy={locating}
              aria-label={locating ? "내 위치 찾는 중" : me ? "내 위치로 돌아가기" : "내 위치 보기"}
              className={`flex size-11 items-center justify-center rounded-full bg-white shadow-float ${me && centered ? "text-me" : "text-ink"}`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" className={locating ? "animate-pulse" : ""}>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
              </svg>
            </button>
          </div>
        )}
        {isFollowing && allPlaces.length === 0 ? (
          <div className="flex flex-col items-start gap-2 pt-5 pb-1">
            <span className="text-body font-bold">{following > 0 ? "팔로잉 지도가 아직 비어 있어요" : "아직 팔로우한 사람이 없어요"}</span>
            <span className="text-meta text-muted">{following > 0 ? "팔로우한 사람이 공개한 평가와 리스트만 보여요" : "팔로우한 사람이 평가하고 리스트에 담은 곳이 지도에 모여요"}</span>
            <Link href="/people" className="mt-1 flex h-11 items-center rounded-full bg-brand-soft px-4 text-meta font-bold text-brand">
              사람 찾기
            </Link>
          </div>
        ) : selected ? (
          <PullCard placeId={selected.placeId} onClose={() => setSelectedId(null)}>
            {isFollowing ? (
              <FollowingCard place={selected} onClose={() => setSelectedId(null)} />
            ) : selected.savedOnly ? (
              <SavedPlaceCard place={selected} from={savedOfPlace.get(selected.placeId)?.[0]?.list ?? null} onClose={() => setSelectedId(null)} />
            ) : (
              <PlaceCard place={selected} alsoIn={savedOfPlace.get(selected.placeId)?.[0]?.list ?? null} onClose={() => setSelectedId(null)} />
            )}
          </PullCard>
        ) : found ? (
          <div className="pt-4">
            <FoundCard hit={found} onClose={() => setFound(null)} />
          </div>
        ) : (
          <>
            <div onPointerDown={onSheetDown} className="-mx-5 touch-none px-5 select-none [-webkit-touch-callout:none]">
              <button
                type="button"
                aria-label={snap === "full" ? "목록 줄이기" : "목록 더 펼치기"}
                onClick={() => setSnap(snap === "full" ? "half" : up1(snap))}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                  e.preventDefault();
                  setSnap(e.key === "ArrowUp" ? up1(snap) : down1(snap));
                }}
                className="mx-auto flex h-6 w-16 items-center justify-center"
              >
                <span aria-hidden="true" className="h-1 w-9 rounded-full bg-line-strong" />
              </button>
              <div className="flex items-center justify-between">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="shrink-0 text-body font-bold">
                    {!viewport ? `${shown.length}곳` : inView.length ? (isFollowing ? `${whoseLabel} 고른 곳 ${inView.length}곳` : `이 화면에 ${inView.length}곳`) : isFollowing ? "이 화면에 팔로잉이 고른 곳이 없어요" : savedInView ? "이 화면에 내 장소가 없어요" : "이 화면에 저장한 곳이 없어요"}
                  </span>
                  {savedInView > 0 && <span className="truncate text-meta text-muted">저장한 리스트 {savedInView}곳</span>}
                </span>
                <button type="button" onClick={() => setSnap(snap === "peek" ? "half" : "peek")} aria-expanded={listOpen} className="h-btn-m text-meta text-ink-2">
                  {listOpen ? "목록 닫기" : "목록 보기"}
                </button>
              </div>
            </div>
            {snap === "peek" &&
              viewport &&
              (inView.length > 0 ? (
                <PeekCards places={inView} covers={covers} onPick={(id) => (setFound(null), setSelectedId(id))} onMore={() => setSnap("half")} onFocus={setPeekId} onSwipe={onSwipe} listOf={byList ? (id) => { const t = topList(id); const sv = savedOfPlace.get(id); return t ? { name: t.list.name, hex: LIST_COLORS[t.list.color].hex, more: t.more } : sv ? { name: `${honor(sv[0].list.ownerNickname)} ${sv[0].list.name}`, hex: LIST_COLORS[sv[0].list.color].hex, more: sv.length - 1 } : null; } : undefined} />
              ) : (
                <EmptyHere filtered={filtered} onReset={resetFilters} none={!isFollowing && places.length === 0} />
              ))}
            <ul
              ref={listRef}
              inert={!listOpen}
              className={`overflow-y-auto overscroll-contain transition-[height] duration-200 ease-out ${SNAP_CLASS[snap]}`}
            >
              {listOpen && listed.length === 0 && (
                <li>
                  <EmptyHere filtered={filtered} onReset={resetFilters} none={!isFollowing && places.length === 0} />
                </li>
              )}
              {listed.map((p) => (
                <li key={p.placeId}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(p.placeId)}
                    className="flex min-h-16 w-full items-center gap-3 border-b border-line py-2 text-left"
                  >
                    <PlaceThumb src={covers[p.placeId]} cuisine={p.cuisine} kind={p.kind} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-body font-semibold">{p.name}</span>
                      <MetaLine items={[isFollowing && followingLine(p), ...placeMeta(p)]} />
                    </span>
                    {p.raters && p.raters.length > 1 ? <span className="shrink-0 text-meta text-muted">{p.raters.length}명 평가</span> : isListOnly(p) || p.savedOnly ? <span className="shrink-0 text-meta text-muted">리스트</span> : <TierBadge tier={p.tier} />}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

// 지도에서 고른 가게 카드 — 위로 끌면 장소 상세, 아래로 끌면 닫기 (65, 지도 앱 관례)
// 손잡이를 누르면 상세. 끌다 놓은 자리의 클릭(평가하기 등)은 한 번 무시
const PULL = 56;
// 카드 안 버튼을 누르다 손가락이 조금 밀려도 끌기로 보지 않게 · 짧게 튕긴 건 이 거리부터
const CARD_SLOP = 12;
const FLICK_MIN = 20;
function PullCard({ placeId, onClose, children }: { placeId: string; onClose: () => void; children: React.ReactNode }) {
  const router = useRouter();
  const card = useRef<HTMLDivElement>(null);
  // 이동이 끝나면 저절로 꺼진다 — 뒤로 돌아와 화면 상태가 그대로 살아나도 로딩이 남지 않게
  const [opening, startOpening] = useTransition();
  const open = useCallback(() => {
    navStart(`/p/${placeId}`);
    startOpening(() => router.push(`/p/${placeId}`));
  }, [router, placeId]);

  function onDown(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // 카드 안에서 따로 스크롤되는 목록(평가한 사람 전체)은 끌지 않는다
    if ((e.target as Element).closest("[data-scroll]")) return;
    const el = card.current;
    if (!el) return;
    const start = { y: e.clientY, t: e.timeStamp };
    let moved = false;
    const move = (ev: globalThis.PointerEvent) => {
      const dy = ev.clientY - start.y;
      if (!moved && Math.abs(dy) < CARD_SLOP) return;
      moved = true;
      // 위로는 따라오다 점점 무겁게, 아래로는 그대로
      el.style.transition = "none";
      el.style.transform = `translateY(${dy < 0 ? -Math.sqrt(-dy) * 6 : dy}px)`;
    };
    const up = (ev: globalThis.PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.style.transition = "";
      el.style.transform = "";
      if (!moved) return;
      const swallow = (c: MouseEvent) => (c.preventDefault(), c.stopPropagation());
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, true), 300);
      const dy = ev.clientY - start.y;
      const speed = dy / Math.max(1, ev.timeStamp - start.t);
      if (dy < -PULL || (speed < -0.5 && dy < -FLICK_MIN)) open();
      else if (dy > PULL || (speed > 0.5 && dy > FLICK_MIN)) onClose();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  return (
    <div ref={card} onPointerDown={onDown} className="touch-none transition-transform duration-200 ease-out">
      <button type="button" onClick={open} aria-label="장소 상세 보기" className="mx-auto flex h-6 w-16 items-center justify-center">
        <span aria-hidden="true" className="h-1 w-9 rounded-full bg-subtle/50" />
      </button>
      {children}
      {opening && (
        <div className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center">
          <LoaderBubble label="장소 상세를 불러오는 중" />
        </div>
      )}
    </div>
  );
}

// 보이는 지도에 저장한 곳이 없을 때 — 거르기가 켜져 있으면 지우기
// none: 저장한 곳이 하나도 없을 때 — 축소해도 그대로라 가져오기로 잇는다
function EmptyHere({ filtered, onReset, none = false }: { filtered: boolean; onReset: () => void; none?: boolean }) {
  return (
    <div className="flex h-16 items-center gap-3 text-meta text-muted">
      {none ? (
        <>
          아직 저장한 곳이 없어요
          <Link href="/import" className="h-11 content-center text-meta font-semibold text-ink underline underline-offset-[3px]">
            저장한 맛집 가져오기
          </Link>
        </>
      ) : filtered ? (
        <>
          조건에 맞는 곳이 없어요
          <button type="button" onClick={onReset} className="h-11 text-meta font-semibold text-ink underline underline-offset-[3px]">
            조건 지우기
          </button>
        </>
      ) : (
        "지도를 축소하면 더 보여요"
      )}
    </div>
  );
}

// 지도 검색으로 찾은, 아직 저장하지 않은 가게
function FoundCard({ hit, onClose }: { hit: NewPlaceHit; onClose: () => void }) {
  const router = useRouter();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function open() {
    if (hit.placeId) {
      navStart(`/p/${hit.placeId}`);
      return router.push(`/p/${hit.placeId}`);
    }
    setOpening(true);
    const res = await openKakaoPlace({ kakaoId: hit.kakaoId, name: hit.name, lat: hit.lat, lng: hit.lng });
    setOpening(false);
    if (res.placeId) {
      navStart(`/p/${res.placeId}`);
      router.push(`/p/${res.placeId}`);
    }
    else setError(res.error ?? "장소를 열지 못했어요");
  }
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="truncate text-section font-bold">{hit.name}</span>
          <MetaLine items={hit.meta} />
        </div>
        <button type="button" onClick={onClose} aria-label="닫기" className="-mr-2 flex size-11 shrink-0 items-center justify-center text-muted">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      {error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
      <button type="button" disabled={opening} onClick={open} className="mt-2 flex h-btn-m items-center justify-center rounded-btn-m bg-brand text-body font-bold text-white raised-brand disabled:opacity-60">
        {opening ? "여는 중" : "장소 보기"}
      </button>
    </div>
  );
}

// alsoIn: 이 곳을 담은 저장한 리스트 — 내 장소 카드에 한 줄만 (181 6절)
function PlaceCard({ place, alsoIn = null, onClose }: { place: MapPlace; alsoIn?: SavedMapList | null; onClose: () => void }) {
  const [picking, setPicking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex items-center gap-2">
            <Link href={`/p/${place.placeId}`} className="truncate text-section font-bold underline-offset-[3px] hover:underline">
              {place.name}
            </Link>
            <TierBadge tier={place.tier} />
          </span>
          <MetaLine items={placeMeta(place)} />
          {!place.available && <span className="text-meta font-semibold text-danger">지도에 정보 없음</span>}
          {alsoIn && <SavedFromLine list={alsoIn} also />}
        </div>
        <button type="button" onClick={onClose} aria-label="닫기" className="-mr-2 flex size-11 shrink-0 items-center justify-center text-muted">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      {(place.note || place.alias) && <Memo text={place.note} alias={place.alias} source={place.noteSource} />}
      {/* 주 행동은 리스트에 담기, 평가는 하고 싶은 사람만 — 회색 */}
      <div className="grid grid-cols-2 gap-2 pt-2">
        <button type="button" onClick={() => setPicking(true)} className="flex h-btn-m items-center justify-center rounded-btn-m bg-brand text-body font-bold text-white raised-brand">
          리스트에 담기
        </button>
        <Link href={`/rate/${place.placeId}?next=/map`} className="flex h-btn-m items-center justify-center rounded-btn-m bg-surface text-body font-semibold text-ink">
          {["three", "two", "one", "notRecommended"].includes(place.tier) ? "평가 수정" : "평가하기"}
        </Link>
      </div>
      {place.links[0] && (
        <MapAppLink link={place.links[0].url} className="flex h-11 items-center justify-center gap-2 text-meta text-ink-2">
          <SourceMark source={place.links[0].source} />
          {SOURCE_LABEL[place.links[0].source]} 지도에서 보기
        </MapAppLink>
      )}
      {picking && <ListPickSheet placeId={place.placeId} placeName={place.name} onClose={() => setPicking(false)} onDone={(m) => (setPicking(false), setNotice(m))} />}
      {notice && <Toast message={notice} place="top" duration={2500} onClose={() => setNotice(null)} />}
    </div>
  );
}

// 저장한 리스트에서 온 줄 — '○○님 리스트 이름' (내 장소면 '…에도 있어요')
function SavedFromLine({ list, also = false }: { list: SavedMapList; also?: boolean }) {
  return (
    <Link href={`/l/${list.id}`} className="flex min-h-6 min-w-0 items-center gap-1.5 text-meta text-ink-2">
      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-white ring-2 ring-inset" style={{ ["--tw-ring-color" as string]: LIST_COLORS[list.color].hex }} />
      <span className="shrink-0">{honor(list.ownerNickname)} 리스트</span>
      <span className="min-w-0 truncate font-semibold">{list.name}</span>
      {also && <span className="shrink-0">에도 있어요</span>}
    </Link>
  );
}

// 저장한 리스트에만 있는 곳 — 아직 내 장소가 아님. 주 행동은 가고 싶은 곳으로 저장 (181 6절)
function SavedPlaceCard({ place, from, onClose }: { place: MapPlace; from: SavedMapList | null; onClose: () => void }) {
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function save() {
    if (!from) return;
    start(async () => {
      const res = await addToWantToGo(from.id, [place.placeId]);
      setNotice(res.error ?? "가고 싶은 곳으로 저장했어요");
      if (!res.error) router.refresh();
    });
  }
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <Link href={`/p/${place.placeId}`} className="truncate text-section font-bold underline-offset-[3px] hover:underline">
            {place.name}
          </Link>
          <MetaLine items={placeMeta(place)} />
          {!place.available && <span className="text-meta font-semibold text-danger">지도에 정보 없음</span>}
          {from && <SavedFromLine list={from} />}
        </div>
        <button type="button" onClick={onClose} aria-label="닫기" className="-mr-2 flex size-11 shrink-0 items-center justify-center text-muted">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2 pt-2">
        <button type="button" disabled={pending || !from} onClick={save} className="flex h-btn-m items-center justify-center rounded-btn-m bg-brand text-body font-bold text-white raised-brand disabled:opacity-60">
          가고 싶은 곳으로 저장
        </button>
        <button type="button" onClick={() => setPicking(true)} className="flex h-btn-m items-center justify-center rounded-btn-m bg-surface px-4 text-body font-semibold text-ink">
          <span className="max-[359px]:hidden">리스트에 담기</span>
          <span className="hidden max-[359px]:inline">담기</span>
        </button>
      </div>
      {picking && <ListPickSheet placeId={place.placeId} placeName={place.name} onClose={() => setPicking(false)} onDone={(m) => (setPicking(false), setNotice(m))} />}
      {notice && <Toast message={notice} place="top" duration={2500} onClose={() => setNotice(null)} />}
    </div>
  );
}

// 팔로잉 지도 카드 — 누가 어떤 등급을 줬는지 (평균 없음) · 누구 리스트에 있는지, 장소 보기
function FollowingCard({ place, onClose }: { place: MapPlace; onClose: () => void }) {
  const raters = place.raters ?? [];
  const listedBy = place.listedBy ?? [];
  const SHOW = 3;
  const [all, setAll] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="truncate text-section font-bold">{place.name}</h2>
          <MetaLine items={placeMeta(place)} />
          {!place.available && <span className="text-meta font-semibold text-danger">지도에 정보 없음</span>}
          {place.myTier && <span className="text-meta text-ink-2">{["three", "two", "one", "notRecommended"].includes(place.myTier) ? `내 평가 ${TIER_LABEL[place.myTier]}` : "내가 저장한 곳"}</span>}
        </div>
        <button type="button" onClick={onClose} aria-label="닫기" className="-mr-2 flex size-11 shrink-0 items-center justify-center text-muted">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <ul aria-label="평가한 사람" data-scroll="" className={`flex flex-col ${all ? "max-h-56 touch-pan-y overflow-y-auto overscroll-contain" : ""}`}>
        {(all ? raters : raters.slice(0, SHOW)).map((r) => (
          <li key={r.userId}>
            <Link href={`/p/${place.placeId}/r/${r.userId}`} aria-label={`${r.nickname} ${TIER_LABEL[r.tier]} 평가 보기`} className="flex h-11 items-center gap-2.5">
              <Avatar name={r.nickname} size={24} userId={r.userId} />
              <span className="min-w-0 flex-1 truncate text-body">{r.nickname}</span>
              <TierBadge tier={r.tier} />
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-subtle">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </Link>
          </li>
        ))}
      </ul>
      {raters.length > SHOW && !all && (
        <button type="button" onClick={() => setAll(true)} className="flex h-11 items-center text-meta font-semibold text-ink-2">
          전체 {raters.length}명 보기
        </button>
      )}
      {/* 이 곳을 담은 팔로잉의 전체 공개 리스트 — 등급 없이 누구의 어느 리스트인지만 */}
      {listedBy.length > 0 && (
        <ul aria-label="담은 리스트" className="flex flex-col">
          {listedBy.slice(0, SHOW).map((l) => (
            <li key={l.listId}>
              <Link href={`/l/${l.listId}`} className="flex h-11 items-center gap-2.5">
                <Avatar name={l.nickname} size={24} userId={l.userId} />
                <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
                  <span className="shrink-0 text-body">{honor(l.nickname)} 리스트</span>
                  <span className="min-w-0 truncate text-meta text-muted">{l.listName}</span>
                </span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-subtle">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </Link>
            </li>
          ))}
          {listedBy.length > SHOW && <li className="flex h-9 items-center text-meta text-muted">리스트 {listedBy.length - SHOW}개 더</li>}
        </ul>
      )}
      <Link
        href={`/p/${place.placeId}`}
        className="mt-2 flex h-btn-m items-center justify-center rounded-btn-m bg-brand text-body font-bold text-white raised-brand"
      >
        장소 보기
      </Link>
    </div>
  );
}

function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="pointer-events-auto relative flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-40px),transparent)] after:shrink-0 after:basis-6 after:content-['']">
      {children}
    </div>
  );
}

function Chip({ pressed, onClick, children, haspopup = false }: { pressed: boolean; onClick: () => void; children: React.ReactNode; haspopup?: boolean }) {
  return (
    <button type="button" aria-pressed={haspopup ? undefined : pressed} aria-haspopup={haspopup ? "dialog" : undefined} onClick={onClick} className="flex h-11 shrink-0 items-center">
      <span
        className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-meta whitespace-nowrap shadow-float ${
          pressed ? "bg-ink font-bold text-white" : "bg-white text-ink"
        }`}
      >
        {children}
      </span>
    </button>
  );
}

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

function placeMeta(p: MapPlace): string[] {
  const region = p.address.split(" ").slice(0, 2).join(" ");
  return [...new Set([CUISINE_LABEL[p.cuisine], p.categoryName, region])].filter((v) => v && v !== "음식점");
}
