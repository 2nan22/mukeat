import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAll } from "@/lib/supabase/fetchAll";

// 팔로워 · 팔로잉 목록 (74) — 사람 단위 함수 follow_people 로(비회원은 follows 를 직접 못 읽음, 178)
// 차단한 사이(어느 쪽이든) · 나를 차단한 사람은 함수가 뺀다 · 공개 칸(닉네임 · 한 줄 소개)만
export type FollowKind = "followers" | "following";
export type FollowPerson = { id: string; nickname: string; bio: string };

type Row = { id: string; nickname: string | null; bio: string | null; followed_at: string };

export async function getFollowList(
  supabase: SupabaseClient,
  userId: string,
  kind: FollowKind,
): Promise<FollowPerson[]> {
  const { data, error } = await fetchAll((from, to) =>
    supabase
      .rpc("follow_people", { p_user: userId, p_kind: kind })
      // 최근에 팔로우한 순 · 같은 시각은 상대 id 로 고정 (쪽 나눔이 겹치지 않게)
      .order("followed_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, to),
  );
  if (error) throw new Error(`팔로우 목록 조회 실패: ${error.code}`);
  return (data as Row[]).flatMap((r) => (r.nickname ? [{ id: r.id, nickname: r.nickname, bio: r.bio ?? "" }] : []));
}

// 내가 팔로우하는 사람 — 목록 줄마다 팔로우 버튼 상태
export async function getMyFollowingIds(
  supabase: SupabaseClient,
  me: string,
): Promise<Set<string>> {
  const { data, error } = await fetchAll<{ followee_id: string }>((from, to) =>
    supabase
      .from("follows")
      .select("followee_id")
      .eq("follower_id", me)
      .order("followee_id")
      .range(from, to)
      .returns<{ followee_id: string }[]>(),
  );
  if (error) throw new Error(`팔로잉 조회 실패: ${error.code}`);
  return new Set(data.map((r) => r.followee_id));
}
