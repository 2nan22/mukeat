import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import { FoodArt } from "@/components/ui/CuisineIcon";
import { MetaLine } from "@/components/ui/MetaLine";
import { TierSpoons } from "@/components/ui/TierIcon";
import { CUISINE_LABEL } from "@/domain/cuisine";
import { regionOf } from "@/domain/region";
import { TIER_LABEL, type Tier } from "@/domain/tier";
import type { SharedRating, TasteMatch } from "@/features/social/social";
import type { HomeNotice, ToolTile } from "./homeMeetup";

// 홈 (128 A안, 96 E2 를 바꿈) — 도구 선반(찾기 줄 · 네 칸 · 알림 줄) › 팔로잉 새 평가(얼굴 줄 · 큰 평가 · 줄 둘)
// 시안 https://claude.ai/artifact/8iTAXaUBVpDfoHcMsC4w6D

const FRESH_MS = 72 * 3600_000;

// 팔로잉 얼굴 줄 — 최근에 평가한 사람 순 · 사흘 안 평가면 검정 테두리, 지난 것은 회색
export function PeopleRow({ ratings, now }: { ratings: SharedRating[]; now: number }) {
  const seen = new Set<string>();
  const people = ratings.filter((r) => (seen.has(r.ownerId) ? false : (seen.add(r.ownerId), true))).slice(0, 12);
  return (
    <ul aria-label="팔로잉 새 평가" className="relative flex gap-3 overflow-x-auto px-5 pt-1 pb-1 [scrollbar-width:none]">
      {people.map((r) => {
        const fresh = now - new Date(r.ratedAt).getTime() < FRESH_MS;
        return (
          <li key={r.ownerId} className="shrink-0">
            <Link href={`/u/${r.ownerId}`} className="flex w-16 flex-col items-center gap-1">
              <span className={`relative rounded-full border-2 p-[2px] ${fresh ? "border-ink" : "border-line-strong"}`}>
                <Avatar name={r.ownerNickname} size={56} userId={r.ownerId} />
                <span className="absolute -right-1 -bottom-1 flex h-5 items-center rounded-full border border-line bg-white px-1">
                  <TierSpoons tier={r.tier} height={10} fit />
                  <span className="sr-only">{TIER_LABEL[r.tier]}</span>
                </span>
              </span>
              <span className={`w-full truncate text-center text-caption ${fresh ? "font-semibold text-ink" : "text-muted"}`}>{r.ownerNickname}</span>
            </Link>
          </li>
        );
      })}
      <FindPeople />
    </ul>
  );
}

// 팔로잉이 없을 때 — 같은 자리를 취향이 비슷한 사람으로
export function MatchRow({ matches }: { matches: TasteMatch[] }) {
  const list = matches.filter((m) => m.overlap > 0).slice(0, 10);
  return (
    <section className="flex flex-col gap-2">
      <span className="px-5 text-meta text-muted">취향이 비슷한 사람을 팔로우하면 새 평가가 여기 모여요</span>
      <ul className="relative flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {list.map((m) => (
          <li key={m.userId} className="shrink-0">
            <Link href={`/u/${m.userId}`} className="flex w-16 flex-col items-center gap-1">
              <span className="rounded-full border-2 border-line-strong p-[2px]">
                <Avatar name={m.nickname} size={56} userId={m.userId} />
              </span>
              <span className="w-full truncate text-center text-caption font-semibold">{m.nickname}</span>
              <span className="text-caption text-muted">일치 {Math.round(m.similarity * 100)}%</span>
            </Link>
          </li>
        ))}
        <FindPeople />
      </ul>
    </section>
  );
}

// 큰 평가 한 장 — 사진이 있으면 사진 위 이름, 없으면 업종 그림 칸(낮게)
export function RatingTile({ rating, date }: { rating: SharedRating; date: string }) {
  const photo = rating.media.find((m) => m.kind === "image");
  const meta = [CUISINE_LABEL[rating.cuisine], regionOf(rating.address)];
  return (
    <article className="flex flex-col px-5">
      <div className="flex h-10 items-center gap-2">
        <Link href={`/u/${rating.ownerId}`} className="flex min-w-0 items-center gap-2">
          <Avatar name={rating.ownerNickname} size={24} userId={rating.ownerId} />
          <span className="truncate text-[15px] font-bold tracking-[-0.015em]">{rating.ownerNickname}</span>
        </Link>
        {rating.sponsored && <span className="shrink-0 rounded border border-line-strong px-1.5 text-caption text-muted">협찬</span>}
        <span className="ml-auto shrink-0 text-meta text-subtle">{date}</span>
      </div>
      <Link
        href={`/p/${rating.placeId}`}
        className={`relative flex overflow-hidden rounded-[16px] ${photo ? "h-[216px]" : "h-[120px] bg-map-land"}`}
      >
        {photo ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- 서명 주소라 next/image 최적화를 쓰지 않는다 */}
            <img src={photo.thumb ?? photo.url} alt="" decoding="async" className="absolute inset-0 size-full object-cover" />
            <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-transparent from-45% to-black/65" />
          </>
        ) : (
          <span aria-hidden="true" className="absolute top-3 right-4">
            <FoodArt cuisine={rating.cuisine} size={48} />
          </span>
        )}
        <span className={`relative mt-auto flex w-full items-end justify-between gap-3 p-4 ${photo ? "text-white" : "text-ink"}`}>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[20px] leading-7 font-bold tracking-[-0.02em]">{rating.placeName}</span>
            <MetaLine className={photo ? "text-meta text-white/90 [&>span[aria-hidden]]:bg-white/50" : undefined} items={meta} />
          </span>
          <TierPill tier={rating.tier} raised={Boolean(photo)} />
        </span>
      </Link>
    </article>
  );
}

function TierPill({ tier, raised }: { tier: Tier; raised: boolean }) {
  return (
    <span className={`flex h-7 shrink-0 items-center rounded-full bg-white px-2 ${raised ? "shadow-[0_1px_3px_rgba(0,0,0,0.12)]" : "border border-line"}`}>
      <TierSpoons tier={tier} height={14} fit />
      <span className="sr-only">{TIER_LABEL[tier]}</span>
    </span>
  );
}

// 큰 평가 아래 줄 — 사진 · 업종 그림 작은 칸 › 가게 › 사람 | 업종 | 동네 › 숟가락 (피드가 한 덩어리로 이어지게)
export function RatingRow({ rating }: { rating: SharedRating }) {
  const photo = rating.media.find((m) => m.kind === "image");
  return (
    <Link href={`/p/${rating.placeId}`} className="flex min-h-16 items-center gap-3 border-b border-line py-2 last:border-b-0">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- 서명 주소라 next/image 최적화를 쓰지 않는다
        <img src={photo.thumb ?? photo.url} alt="" loading="lazy" className="size-12 shrink-0 rounded-[12px] bg-surface object-cover" />
      ) : (
        <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-[12px] bg-surface">
          <FoodArt cuisine={rating.cuisine} size={32} />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-bold tracking-[-0.015em]">{rating.placeName}</span>
        <MetaLine items={[rating.ownerNickname, CUISINE_LABEL[rating.cuisine], regionOf(rating.address)]} />
      </span>
      {rating.sponsored && <span className="shrink-0 rounded border border-line-strong px-1.5 text-caption text-muted">협찬</span>}
      <TierPill tier={rating.tier} raised={false} />
    </Link>
  );
}

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const ICON: Record<ToolTile["icon"] | HomeNotice["icon"], React.ReactNode> = {
  eat: <path d="M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M17 21V3c-2 1-3.5 3.5-3.5 7 0 2 1.5 3 3.5 3" />,
  people: (
    <>
      <circle cx="8" cy="8" r="3" />
      <circle cx="16" cy="8" r="3" />
      <path d="M3 19c.6-3 2.6-4.5 5-4.5s4.4 1.5 5 4.5M11 19c.6-3 2.6-4.5 5-4.5s4.4 1.5 5 4.5" />
    </>
  ),
  list: (
    <>
      <path d="M6 3h12v18l-6-4-6 4z" />
      <path d="M12 7.5v6M9 10.5h6" />
    </>
  ),
  import: (
    <>
      <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" />
      <path d="M5 19h14" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M4 7l8 6 8-6" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
};

// 도구 선반 (128) — 가게 찾기 줄 + 네 칸. 피드보다 위에 한 덩어리로, 주황은 homeTools 가 정한 하나
export function ToolShelf({ tools }: { tools: ToolTile[] }) {
  return (
    <div className="flex flex-col gap-2.5 px-5">
      <Link href="/search" className="flex h-12 items-center gap-2.5 rounded-[14px] bg-surface px-3.5 text-body text-muted">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </svg>
        가게 이름으로 찾아 저장
      </Link>
      <nav aria-label="바로 가기" className="grid grid-cols-4 gap-2">
        {tools.map((t) => (
          <Link
            key={t.icon}
            href={t.href}
            className={`flex h-[76px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-[14px] text-meta font-semibold tracking-[-0.01em] ${t.primary ? "bg-brand text-white raised-brand" : "bg-surface text-ink"}`}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
              {ICON[t.icon]}
            </svg>
            <span className="max-w-full truncate px-1">{t.title}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

// 알림 줄 — 답할 것은 검정 '보기' 알약, 다음 약속은 › 표시 (있는 것만)
export function NoticeLines({ notices }: { notices: HomeNotice[] }) {
  if (notices.length === 0) return null;
  return (
    <ul className="mx-5 flex flex-col border-b border-line">
      {notices.map((n) => (
        <li key={n.href + n.icon}>
          <Link href={n.href} className="flex h-[52px] items-center gap-2 text-body">
            <svg width="18" height="18" viewBox="0 0 24 24" className="shrink-0 text-ink-2" aria-hidden="true" {...stroke}>
              {ICON[n.icon]}
            </svg>
            <span className="min-w-0 flex-1 truncate">{n.text}</span>
            {n.answer ? (
              <span className="flex h-8 shrink-0 items-center rounded-full bg-ink px-3 text-meta font-bold text-white">보기</span>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" className="shrink-0 text-subtle" aria-hidden="true" {...stroke}>
                <path d="M9 6l6 6-6 6" />
              </svg>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

// 얼굴 줄 끝 — 사람 찾기 (점선 동그라미)
function FindPeople() {
  return (
    <li className="shrink-0">
      <Link href="/people" className="flex w-16 flex-col items-center gap-1">
        <span className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-line-strong text-muted">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
        </span>
        <span className="text-caption font-semibold">사람 찾기</span>
      </Link>
    </li>
  );
}
