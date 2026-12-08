import type { SupabaseClient } from "@supabase/supabase-js";
import { SocialError, type RecentList } from "@/features/social/social";

// fresh: 이레 안 새로 담긴 곳 수 — 기준은 DB 함수 following_public_lists 한 곳
export type FollowingList = RecentList & { ownerId: string; fresh: number };

type Row = { id: string; name: string; owner_id: string; owner_nickname: string; count: number; points: RecentList["points"]; fresh: number };

// 홈 '팔로잉의 리스트' — 팔로우하는 사람의 전체 공개 리스트, 새로 담긴 곳이 있는 리스트 먼저
export async function getFollowingLists(supabase: SupabaseClient, limit = 6): Promise<FollowingList[]> {
  const { data, error } = await supabase.rpc("following_public_lists", { p_limit: limit });
  if (error) throw new SocialError("following_public_lists", error.code);
  return (data as Row[]).map((r) => ({
    id: r.id,
    name: r.name,
    ownerId: r.owner_id,
    ownerNickname: r.owner_nickname,
    count: r.count,
    points: r.points,
    fresh: r.fresh,
  }));
}
