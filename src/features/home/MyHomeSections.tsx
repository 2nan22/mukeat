import Link from "next/link";
import { SectionHead } from "./HomeSections";
import { HomeMapCard } from "./HomeMiniMap";
import type { MyHome } from "./myHome";

// 등급 집계 (DB 값 기준 키) — countMyTiers
export type TierCounts = Record<string, number>;

// 내 지도 — 평가 전은 남이 기다리는 일이 아니라 내 기록의 숫자라 지도 숫자 줄 바로 아래 한 줄 (128)
export function MyMap({ home, tiers }: { home: MyHome; tiers: TierCounts }) {
  const saved = Object.values(tiers).reduce((a, b) => a + b, 0);
  const three = tiers.three ?? 0;
  const want = tiers.want_to_go ?? 0;
  const unrated = tiers.unrated ?? 0;
  if (saved === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <SectionHead title="내 지도" more="/map" moreLabel="지도 열기" />
      <HomeMapCard
        points={home.points}
        total={{ saved, three, want }}
        footer={
          unrated > 0 && (
            <Link href="/rate" className="flex h-[50px] items-center gap-1.5 px-4 text-body">
              평가 전 <b className="font-bold">{unrated}곳</b>
              <span className="ml-auto flex items-center gap-0.5 font-bold">
                빠르게 평가
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </span>
            </Link>
          )
        }
      />
    </section>
  );
}
