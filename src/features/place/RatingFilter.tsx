import Link from "next/link";
import type { RatingFilter as Filter } from "./place";

const CHIPS: { value: Filter | null; label: string }[] = [
  { value: null, label: "전체" },
  { value: "following", label: "팔로잉" },
  { value: "taste", label: "취향 일치" },
  { value: "media", label: "사진" },
];

// 가게 화면 평가 거르기 칩 — 주소 ?f= 로 기억(뒤로가기 · 새로 고침 유지), 기록은 쌓지 않음
// 개수가 정해진 4개라 같은 칸 · 고른 칩은 검정
export function RatingFilterChips({ placeId, current, from }: { placeId: string; current: Filter | null; from: string | null }) {
  return (
    <nav aria-label="평가 거르기" className="grid grid-cols-4 gap-1.5 pt-3 pb-1">
      {CHIPS.map((c) => (
        <Link
          key={c.label}
          href={ratingFilterHref(placeId, c.value, from)}
          replace
          scroll={false}
          aria-current={c.value === current ? "page" : undefined}
          className={`flex h-9 items-center justify-center rounded-full text-meta font-semibold whitespace-nowrap ${c.value === current ? "bg-ink text-white" : "bg-surface text-ink-2"}`}
        >
          {c.label}
        </Link>
      ))}
    </nav>
  );
}

export function ratingFilterHref(placeId: string, filter: Filter | null, from: string | null): string {
  const q = new URLSearchParams();
  if (from) q.set("from", from);
  if (filter) q.set("f", filter);
  const s = q.toString();
  return s ? `/p/${placeId}?${s}` : `/p/${placeId}`;
}
