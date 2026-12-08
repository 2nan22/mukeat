"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { MetaLine } from "@/components/ui/MetaLine";
import { TierBadge } from "@/components/ui/TierBadge";
import { CUISINE_LABEL } from "@/domain/cuisine";
import { regionOf } from "@/domain/region";
import type { Tier } from "@/domain/tier";
import { areaName } from "@/features/people/peopleReason";
import { rateImported } from "@/features/rating/actions";
import { FirstVisibilitySheet } from "@/features/rating/FirstVisibilitySheet";
import { asksFirstVisibility } from "@/features/rating/firstVisibility";
import type { RatingVisibility } from "@/features/rating/rating";
import { TierCells } from "@/features/rating/TierCells";
import type { RatePick } from "./followUpActions";

// 가져오기 끝 '다녀온 곳이 있나요?' (163) — 등급만 바로, 기록 없이. 첫 등급이면 공개 범위 시트가 그 등급을 들고 뜬다 (164)
export function RatePicks({ picks, unrated, defaultVisibility }: { picks: RatePick[]; unrated: number; defaultVisibility: RatingVisibility | null }) {
  const [rated, setRated] = useState<Record<string, Tier>>({});
  const [accountDefault, setAccountDefault] = useState(defaultVisibility);
  const [first, setFirst] = useState<{ placeId: string; tier: Tier } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const left = Math.max(0, unrated - Object.keys(rated).length);

  function pick(placeId: string, tier: Tier) {
    if (asksFirstVisibility(accountDefault, tier)) return setFirst({ placeId, tier });
    save(placeId, tier, undefined);
  }

  function save(placeId: string, tier: Tier, firstVisibility: RatingVisibility | undefined) {
    start(async () => {
      const res = await rateImported(placeId, tier, firstVisibility ? { visibility: firstVisibility, makeDefault: true } : {});
      if (res.error) return setError(res.error);
      setError(null);
      if (firstVisibility) setAccountDefault(firstVisibility);
      setRated((r) => {
        const next = { ...r };
        if (tier === "unrated") delete next[placeId];
        else next[placeId] = tier;
        return next;
      });
    });
  }

  return (
    <section className="flex flex-col gap-1 px-5" aria-busy={pending}>
      <h2 className="text-section font-bold">다녀온 곳이 있나요?</h2>
      <p className="text-meta text-muted">숟가락만 골라 두면 나중에 고칠 수 있어요</p>
      <ul className="pt-1">
        {picks.map((p) => {
          const tier = rated[p.placeId];
          const area = regionOf(p.address);
          return (
            <li key={p.placeId} className="flex flex-col gap-2 border-b border-line py-3 last:border-b-0">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-body font-semibold">{p.name}</span>
                <MetaLine items={[p.categoryName && p.categoryName !== "음식점" ? p.categoryName : CUISINE_LABEL[p.cuisine], area && areaName(area)]} />
              </span>
              {tier ? (
                <span className="flex h-10 items-center gap-3">
                  <TierBadge tier={tier} />
                  <button type="button" disabled={pending} onClick={() => save(p.placeId, "unrated", undefined)} className="h-10 text-meta text-ink-2 underline underline-offset-[3px] disabled:opacity-50">
                    되돌리기
                  </button>
                </span>
              ) : (
                <TierCells label={`${p.name} 등급`} disabled={pending} onPick={(t) => pick(p.placeId, t)} />
              )}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
      {left > 0 && (
        <Link href="/rate" className="flex h-11 items-center justify-end gap-1 self-end text-meta font-semibold text-ink">
          평가 전 {left}곳 빠르게 평가하기
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 6l6 6-6 6" />
          </svg>
        </Link>
      )}
      {first && (
        <FirstVisibilitySheet
          pending={pending}
          onSave={(v) => {
            const { placeId, tier } = first;
            setFirst(null);
            save(placeId, tier, v);
          }}
          onClose={() => setFirst(null)}
        />
      )}
    </section>
  );
}
