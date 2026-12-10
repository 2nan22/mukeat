import type { SupabaseClient } from "@supabase/supabase-js";
import { SocialError, type RecentList } from "@/features/social/social";
import type { Face } from "@/features/share/listReactions";

// fresh: 공개 뒤 이레 안 직접 담은 곳 수 — 기준은 DB 함수 following_public_lists 한 곳
// likedFollowing · likedFaces: 이 리스트를 좋아한 팔로잉 수 · 얼굴 3명 (174, 숫자는 팔로잉만)
export type FollowingList = RecentList & { ownerId: string; fresh: number; likedFollowing: number; likedFaces: Face[] };

type Row = { id: string; name: string; owner_id: string; owner_nickname: string; count: number; points: RecentList["points"]; fresh: number; liked_following: number; liked_faces: string[] | null };

// 홈 '팔로잉의 리스트' — 팔로우하는 사람의 전체 공개 리스트, 새로 담긴 곳이 있는 리스트 먼저
export async function getFollowingLists(supabase: SupabaseClient, limit = 6): Promise<FollowingList[]> {
  const { data, error } = await supabase.rpc("following_public_lists", { p_limit: limit });
  if (error) throw new SocialError("following_public_lists", error.code);
  const rows = data as Row[];
  const faceIds = [...new Set(rows.flatMap((r) => r.liked_faces ?? []))];
  const { data: people } = faceIds.length ? await supabase.from("profiles").select("id, nickname").in("id", faceIds) : { data: [] };
  const nick = new Map((people ?? []).map((p) => [p.id as string, (p.nickname as string | null) ?? ""]));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    ownerId: r.owner_id,
    ownerNickname: r.owner_nickname,
    count: r.count,
    points: r.points,
    fresh: r.fresh,
    likedFollowing: r.liked_following ?? 0,
    likedFaces: (r.liked_faces ?? []).flatMap((id) => (nick.get(id) ? [{ id, nickname: nick.get(id)! }] : [])),
  }));
}
