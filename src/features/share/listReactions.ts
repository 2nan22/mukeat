import type { SupabaseClient } from "@supabase/supabase-js";

// 리스트 좋아요 · 별로예요 (174) — 별로예요는 누른 사람만 안다(주인도 모름) · 좋아요 수는 주인만
// 남에게는 숫자 대신 '팔로잉 N명이 좋아해요' · 기준은 DB 함수 list_reaction_summary 한 곳
export type ListReaction = "like" | "dislike";
export type Face = { id: string; nickname: string };
// likes: 주인에게만 숫자(남이면 null) · faces: 주인은 최근 좋아한 사람, 남은 좋아한 팔로잉 (최대 3명)
export type ListReactionSummary = { mine: ListReaction | null; followingLikes: number; faces: Face[]; likes: number | null };

export const EMPTY_SUMMARY: ListReactionSummary = { mine: null, followingLikes: 0, faces: [], likes: null };

export async function getListReactionSummary(supabase: SupabaseClient, listId: string): Promise<ListReactionSummary> {
  const { data, error } = await supabase.rpc("list_reaction_summary", { p_list: listId });
  if (error) throw new Error(`리스트 반응 조회 실패: ${error.code}`);
  const r = (data as { mine: ListReaction | null; following_likes: number; faces: string[]; likes: number | null }[])[0];
  if (!r) return EMPTY_SUMMARY;
  const faces = await nicknamesOf(supabase, r.faces ?? []);
  return { mine: r.mine ?? null, followingLikes: r.following_likes, faces, likes: r.likes };
}

// 얼굴 줄 이름 — 받은 순서 그대로 · 차단 등으로 프로필을 못 읽으면 뺀다
async function nicknamesOf(supabase: SupabaseClient, ids: string[]): Promise<Face[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from("profiles").select("id, nickname").in("id", ids);
  if (error) throw new Error(`프로필 조회 실패: ${error.code}`);
  const byId = new Map((data ?? []).map((p) => [p.id as string, (p.nickname as string | null) ?? ""]));
  return ids.flatMap((id) => (byId.get(id) ? [{ id, nickname: byId.get(id)! }] : []));
}

// 좋아한 사람 — 주인만(함수가 남에게는 빈 목록) · 최근 누른 순 · 200명씩
export type Liker = { id: string; nickname: string; iFollow: boolean; followsMe: boolean };
export const LIKERS_PAGE = 200;

export async function getListLikers(supabase: SupabaseClient, listId: string, offset = 0): Promise<Liker[]> {
  const { data, error } = await supabase.rpc("list_likers", { p_list: listId, p_limit: LIKERS_PAGE, p_offset: offset });
  if (error) throw new Error(`좋아한 사람 조회 실패: ${error.code}`);
  return (data as { user_id: string; nickname: string | null; i_follow: boolean; follows_me: boolean }[]).flatMap((r) =>
    r.nickname ? [{ id: r.user_id, nickname: r.nickname, iFollow: r.i_follow, followsMe: r.follows_me }] : [],
  );
}

// 머리 줄 문구 — 남의 리스트: 좋아한 팔로잉이 없으면 줄 없음 · 내가 눌렀으면 '나와' (내가 누른 것만으로는 줄을 만들지 않음)
export function likedLine(followingLikes: number, mineLiked: boolean): string | null {
  if (followingLikes <= 0) return null;
  return mineLiked ? `나와 팔로잉 ${followingLikes}명이 좋아해요` : `팔로잉 ${followingLikes}명이 좋아해요`;
}
