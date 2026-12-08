import { dateLabel } from "@/features/social/RatingCard";
import type { Reaction } from "@/features/reactions/reactions";
import type { OtherRating } from "./place";

// 피드 카드와 같은 날짜 — 방문일이 있으면 'N월 N일 방문', 없으면 평가한 날 · 올해가 아니면 연도 (68-9)
export function ratingWhen(r: Pick<OtherRating, "visitedOn" | "ratedAt">, now = new Date()): string {
  return r.visitedOn ? `${dateLabel(r.visitedOn, now)} 방문` : dateLabel(r.ratedAt, now);
}

// 글 · 사진 · 메뉴 · 메모 · 함께 간 사람 · 반응이 모두 없는 평가는 한 줄로 — 글 있는 평가가 묻히지 않게
export function isBareRating(r: Pick<OtherRating, "review" | "note" | "alias" | "media" | "menus" | "companions">, reaction: Pick<Reaction, "likes" | "comments"> | null): boolean {
  return !r.review && !r.note && !r.alias && r.media.length === 0 && r.menus.length === 0 && r.companions.length === 0 && !(reaction && (reaction.likes > 0 || reaction.comments > 0));
}

// 리스트에서 연 가게 — 리스트 주인 평가가 있으면 맨 위로, 나머지는 최근순 그대로
export function listOwnerFirst<T extends { userId: string }>(rows: T[], ownerId: string | null): T[] {
  const owner = ownerId ? rows.find((r) => r.userId === ownerId) : undefined;
  return owner ? [owner, ...rows.filter((r) => r !== owner)] : rows;
}
