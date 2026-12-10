import type { Reaction } from "@/features/reactions/reactions";
import type { ListNews } from "./listNews";
import type { SharedRating } from "./social";

// 피드 한 줄 — 평가 카드와 리스트 소식 카드를 시간순으로 섞는다 (176)
// at · ownerId · key 가 순서와 이어 받는 자리. 평가 key 는 장소, 소식 key 는 DB 가 준 것
export type FeedItem =
  | { type: "rating"; at: string; ownerId: string; key: string; rating: SharedRating; reaction: Reaction | null }
  | { type: "news"; at: string; ownerId: string; key: string; news: ListNews };

export type FeedItemCursor = { type: FeedItem["type"]; at: string; ownerId: string; key: string };

export const cursorOf = (i: FeedItem): FeedItemCursor => ({ type: i.type, at: i.at, ownerId: i.ownerId, key: i.key });
// 화면 key — 첫 쪽과 더 받은 쪽이 겹쳐도 한 번만 그린다
export const itemId = (i: { type: FeedItem["type"]; ownerId: string; key: string }) => `${i.type}:${i.ownerId}:${i.key}`;
