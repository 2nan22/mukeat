import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import { matchReasonText } from "@/features/people/peopleReason";
import { parseTime } from "@/features/social/feedSeen";
import type { TasteMatch } from "@/features/social/social";
import type { HomeNotice, ToolTile } from "./homeMeetup";

// 홈 위쪽 도구 · 알림 · 얼굴 줄 — 글자는 20 굵게 · 16 semibold · 13 보통 세 단만 (12px 없음)

const FRESH_MS = 72 * 3600_000;

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function Chevron({ className = "text-muted" }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true" {...stroke} strokeWidth={2}>
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

const TOOL_ICON: Record<ToolTile["icon"], React.ReactNode> = {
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
};

// 가게 찾기 줄 + 도구 네 칸(빈 계정은 세 칸) (128 모양으로 되돌림) — 주황은 homeTools 가 정한 하나
export function ToolShelf({ tools }: { tools: ToolTile[] }) {
  return (
    <>
      <Link href="/search" className="mx-5 flex h-12 items-center gap-2.5 rounded-[14px] bg-surface px-4 text-[16px] text-muted">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </svg>
        가게 이름으로 찾기
      </Link>
      <nav aria-label="바로 가기" className={`grid gap-2 px-5 ${tools.length === 3 ? "grid-cols-3" : "grid-cols-4"}`}>
        {tools.map((t) => (
          <Link
            key={t.icon}
            href={t.href}
            className={`flex h-[76px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-[14px] text-meta font-semibold tracking-[-0.01em] ${t.primary ? "bg-brand text-white raised-brand" : "bg-surface text-ink"}`}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
              {TOOL_ICON[t.icon]}
            </svg>
            <span className="max-w-full truncate px-1">{t.title}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}

// 알림 한 줄 — 가장 먼저 답할 것 하나, 나머지는 '외 N개' · 답할 것이면 검정 '보기' 알약(홈의 검정은 이것 하나)
export function NoticeLine({ notices }: { notices: HomeNotice[] }) {
  const [first, ...rest] = notices;
  if (!first) return null;
  return (
    <Link href={first.href} className="flex h-12 items-center gap-2.5 px-5">
      <span className="min-w-0 flex-1 truncate text-[16px] font-semibold tracking-[-0.015em]">{first.text}</span>
      {rest.length > 0 && <span className="shrink-0 text-meta text-muted">외 {rest.length}개</span>}
      {first.answer ? <span className="flex h-8 shrink-0 items-center rounded-full bg-ink px-3.5 text-meta font-bold text-white">보기</span> : <Chevron />}
    </Link>
  );
}

// 팔로잉 얼굴 줄 — 최근에 평가한 사람 순 · 사흘 안 평가면 검정 테두리, 지난 것은 회색
// 팔로잉 새 소식 얼굴 줄 (176) — 평가 또는 리스트 소식이 가장 최근인 사람 순, 사흘 안 소식이 있으면 검정 테두리
export type FreshPerson = { ownerId: string; ownerNickname: string; at: string };
export function PeopleRow({ people: news, now }: { people: FreshPerson[]; now: number }) {
  const seen = new Set<string>();
  const people = [...news]
    .sort((a, b) => parseTime(b.at) - parseTime(a.at))
    .filter((r) => (seen.has(r.ownerId) ? false : (seen.add(r.ownerId), true)))
    .slice(0, 12);
  return (
    <ul aria-label="팔로잉 새 소식" className="relative flex gap-3 overflow-x-auto px-5 [scrollbar-width:none]">
      {people.map((r) => {
        const fresh = now - parseTime(r.at) < FRESH_MS;
        return (
          <li key={r.ownerId} className="shrink-0">
            <Link href={`/u/${r.ownerId}`} className="flex w-16 flex-col items-center gap-1">
              <span className={`rounded-full border-2 p-[2px] ${fresh ? "border-ink" : "border-line-strong"}`}>
                <Avatar name={r.ownerNickname} size={56} userId={r.ownerId} />
              </span>
              <span className="w-full truncate text-center text-meta text-ink">{r.ownerNickname}</span>
            </Link>
          </li>
        );
      })}
      <FindPeople />
    </ul>
  );
}

// 팔로잉이 없을 때 — 같은 자리를 저장 · 평가가 겹치는 사람으로 (저장만 겹친 사람도, 이유는 matchReasonText)
export function MatchRow({ matches }: { matches: TasteMatch[] }) {
  return (
    <ul aria-label="팔로우할 사람" className="relative flex gap-3 overflow-x-auto px-5 [scrollbar-width:none]">
      {matches.slice(0, 10).map((m) => {
        const why = matchReasonText(m);
        return (
          <li key={m.userId} className="shrink-0">
            <Link href={`/u/${m.userId}`} title={why} className="flex w-16 flex-col items-center gap-1">
              <span className="rounded-full border-2 border-line-strong p-[2px]">
                <Avatar name={m.nickname} size={56} userId={m.userId} />
              </span>
              <span className="w-full truncate text-center text-meta text-ink">{m.nickname}</span>
              <span className="sr-only">{why}</span>
            </Link>
          </li>
        );
      })}
      <FindPeople />
    </ul>
  );
}

// 얼굴 줄 끝 — 사람 찾기 (점선 동그라미)
function FindPeople() {
  return (
    <li className="shrink-0">
      <Link href="/people" className="flex w-16 flex-col items-center gap-1">
        <span className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-line-strong text-muted">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={1.7}>
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
        </span>
        <span className="text-meta text-ink">사람 찾기</span>
      </Link>
    </li>
  );
}
