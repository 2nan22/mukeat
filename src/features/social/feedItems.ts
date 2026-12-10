import type { SupabaseClient } from "@supabase/supabase-js";
import { getReactions, reactionKey, type Reaction } from "@/features/reactions/reactions";
import type { FeedItem, FeedItemCursor } from "./feedItem";
import { mergeNewest } from "./feedSeen";
import { getListNews } from "./listNews";
import { FEED_PAGE, getFeed } from "./social";

// 피드 첫 쪽 · 더 보기 (176) — 평가와 리스트 소식을 각각 한 쪽씩 받아 섞고 앞 20개
// mine: 내 평가도 섞기(피드 탭) · 내 리스트 소식은 DB 가 늘 뺀다
// after: 앞 쪽 마지막 카드 — 같은 종류면 그 카드 바로 다음, 다른 종류면 같은 시각까지 포함(겹치면 화면에서 거름)
export async function getFeedItems(supabase: SupabaseClient, { after, mine = false }: { after?: FeedItemCursor; mine?: boolean } = {}): Promise<FeedItem[]> {
  const [ratings, news] = await Promise.all([
    getFeed(supabase, {
      mine,
      after: after && { ratedAt: after.at, ownerId: after.type === "rating" ? after.ownerId : undefined, placeId: after.type === "rating" ? after.key : undefined },
    }),
    getListNews(supabase, { limit: FEED_PAGE, after: after && { at: after.at, ownerId: after.type === "news" ? after.ownerId : null, key: after.type === "news" ? after.key : null } }),
  ]);
  const merged = mergeNewest<FeedItem>(
    ratings.map((r) => ({ type: "rating", at: r.ratedAt, ownerId: r.ownerId, key: r.placeId, rating: r, reaction: null })),
    news.map((n) => ({ type: "news", at: n.at, ownerId: n.ownerId, key: n.key, news: n })),
    FEED_PAGE,
  );
  // 좋아요 · 댓글 수는 화면에 남은 평가만
  const shown = merged.flatMap((i) => (i.type === "rating" ? [i.rating] : []));
  const reactions = shown.length ? await getReactions(supabase, shown) : new Map<string, Reaction>();
  return merged.map((i) => (i.type === "rating" ? { ...i, reaction: reactions.get(reactionKey(i.ownerId, i.key)) ?? null } : i));
}
