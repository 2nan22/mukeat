// 평가 상수 — 브라우저 화면도 쓰므로 zod · 조회 코드와 떼어 둠 (rating.ts 가 다시 내보냄)
export const NOTE_MAX = 300;
export const REVIEW_MAX = 200;
export const MENUS_MAX = 10;
export const MENU_NAME_MAX = 30;
export const RATING_VISIBILITIES = ["private", "followers", "public"] as const;
export type RatingVisibility = (typeof RATING_VISIBILITIES)[number];
// 메모 공개 범위 (68-5) — 기본 평가와 같게(DB null) · 평가보다 넓어지지는 않는다(평가를 볼 수 있는 사람 중에서만)
export const NOTE_VISIBILITIES = ["same", ...RATING_VISIBILITIES] as const;
export type NoteVisibility = (typeof NOTE_VISIBILITIES)[number];
export const noteVisibilityToDb = (v: NoteVisibility): RatingVisibility | null => (v === "same" ? null : v);
export const noteVisibilityFromDb = (v: string | null): NoteVisibility => ((RATING_VISIBILITIES as readonly string[]).includes(v ?? "") ? (v as RatingVisibility) : "same");
// 다녀온 등급(DB 값) — 공개 범위가 뜻을 갖는 등급 (68)
export const RATED_DB_TIERS = ["three", "two", "one", "not_recommended"];
