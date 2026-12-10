"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { PlaceRow } from "@/components/ui/PlaceRow";
import { TierBadge } from "@/components/ui/TierBadge";
import { TierIcon } from "@/components/ui/TierIcon";
import { CUISINE_LABEL } from "@/domain/cuisine";
import { regionOf } from "@/domain/region";
import { areaName } from "@/features/people/peopleReason";
import { saveWantToGo } from "@/features/place/actions";
import type { WishPlace } from "./wishlist";

// 한 번에 그리는 줄 수 — 맨 아래에 닿으면 이만큼 더 그린다(줄은 이미 다 받음)
const STEP = 100;

// 프로필 › 가고 싶은 곳 탭 (164) — 남이 볼 때 줄마다 내 상태(나도 저장 · 가고 싶은 곳 · 내 장소에 있음)
export function WishlistTab({ places, nickname, mine, shown }: { places: WishPlace[]; nickname: string; mine: boolean; shown: boolean }) {
  const [saved, setSaved] = useState<Record<string, true>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [limit, setLimit] = useState(STEP);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || limit >= places.length) return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && setLimit((n) => n + STEP), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [limit, places.length]);

  function save(placeId: string) {
    setError(null);
    start(async () => {
      const res = await saveWantToGo(placeId);
      if (res.error) setError(res.error);
      else setSaved((s) => ({ ...s, [placeId]: true }));
    });
  }

  return (
    <div className="flex flex-col" aria-busy={pending}>
      {mine ? (
        shown ? (
          <p className="pt-3 pb-1 text-meta text-muted">팔로워에게만 보여요</p>
        ) : (
          <Link href="/settings/visibility" className="flex h-11 items-center gap-1 text-meta text-muted">
            팔로워에게 안 보여요
            <span className="flex items-center gap-0.5 font-semibold text-ink">
              켜기
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </span>
          </Link>
        )
      ) : (
        <p className="pt-3 pb-1 text-meta text-muted">{nickname}님 팔로워에게만 보여요</p>
      )}
      {places.length === 0 && <p className="py-10 text-center text-meta text-muted">가고 싶은 곳이 아직 없어요</p>}
      <ul>
        {places.slice(0, limit).map((p) => {
          const area = regionOf(p.address);
          const tier = saved[p.placeId] ? "wantToGo" : p.myTier;
          return (
            <li key={p.placeId} className="border-b border-line last:border-b-0">
              <PlaceRow
                name={p.name}
                cuisine={p.cuisine}
                href={`/p/${p.placeId}`}
                meta={[p.categoryName && p.categoryName !== "음식점" ? p.categoryName : CUISINE_LABEL[p.cuisine], area && areaName(area)]}
                action={mine ? undefined : tier === "wantToGo" ? <TierBadge tier="wantToGo" /> : tier ? <span className="shrink-0 text-caption text-muted">내 장소에 있음</span> : (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => save(p.placeId)}
                    aria-label={`${p.name} 나도 저장`}
                    className="flex h-9 shrink-0 items-center gap-1 rounded-btn-m border border-line-strong px-3 text-meta font-semibold text-ink disabled:opacity-50"
                  >
                    <TierIcon tier="wantToGo" height={12} color="currentColor" />
                    나도 저장
                  </button>
                )}
              />
            </li>
          );
        })}
      </ul>
      {limit < places.length && <div ref={sentinel} className="h-14" aria-hidden="true" />}
      {error && (
        <p role="alert" className="py-2 text-meta text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
