// 가게 화면 평가 필터 — 여러 조건을 함께(모두 맞아야 함), 주소 ?f=following,media 로 기억 (170)
export const RATING_FILTERS = ["following", "taste", "media"] as const;
export type RatingFilter = (typeof RATING_FILTERS)[number];

// 조건 묶음마다 결과 수의 키 — DB place_ratings.counts 와 같은 비트 (1 팔로잉 · 2 취향 일치 · 4 사진)
const BIT: Record<RatingFilter, number> = { following: 1, taste: 2, media: 4 };
export type RatingCounts = Record<string, number>;

// 아는 값만 · 순서는 늘 같게(주소가 하나로) · 같은 값 겹침 제거
export function ratingFilters(value: unknown): RatingFilter[] {
  if (typeof value !== "string") return [];
  const picked = new Set(value.split(","));
  return RATING_FILTERS.filter((f) => picked.has(f));
}

export function filterMask(filters: readonly RatingFilter[]): number {
  return filters.reduce((m, f) => m | BIT[f], 0);
}

export function ratingFilterHref(placeId: string, filters: readonly RatingFilter[], from: string | null): string {
  const q = new URLSearchParams();
  if (from) q.set("from", from);
  const f = RATING_FILTERS.filter((v) => filters.includes(v));
  if (f.length) q.set("f", f.join(","));
  const s = q.toString().replaceAll("%2C", ",");
  return s ? `/p/${placeId}?${s}` : `/p/${placeId}`;
}
