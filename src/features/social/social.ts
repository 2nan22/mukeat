import type { SupabaseClient } from "@supabase/supabase-js";
import type { Cuisine } from "@/domain/cuisine";
import { tierFromDb, type Tier } from "@/domain/tier";
import { getBlockedIds } from "@/features/safety/safety";
import { signMedia } from "@/features/media/sign";


export type Person = { id: string; nickname: string };
// thumb — 목록 · 카드용 작은 사진(없으면 url 과 같음, 104). 크게 보기만 url
export type MediaRef = { kind: "image" | "video"; url: string; thumb?: string };
export type SharedRating = {
  ownerId: string;
  ownerNickname: string;
  placeId: string;
  placeName: string;
  address: string;
  cuisine: Cuisine;
  tier: Tier;
  review: string;
  // 공개로 켠 메모만 (68-4) — 끈 메모는 빈 값
  note: string;
  noteSource: string | null;
  alias: string;
  media: MediaRef[];
  // 등급을 매긴 때 — 사진 · 글을 고쳐도 그대로 (82) · 방문일은 평가 화면에서 고른 날
  ratedAt: string;
  visitedOn: string | null;
  // 함께 간 사람 — 평가를 볼 수 있는 사람만 (피드는 둘 다 '피드에 보이기'를 허용했을 때만)
  companions: (Person & { isMe?: boolean })[];
  // 먹은 메뉴 (선택)
  menus: string[];
  // 협찬 받은 평가 — 피드 · 프로필 · 댓글 화면에 배지 (97 R04)
  sponsored: boolean;
};

export class SocialError extends Error {
  constructor(readonly step: string, readonly code?: string) {
    super(`소셜 조회나 처리 실패: ${step}`);
    this.name = "SocialError";
  }
}

export async function follow(supabase: SupabaseClient, me: string, target: string): Promise<void> {
  if (me === target) return;
  const { error } = await supabase.from("follows").upsert({ follower_id: me, followee_id: target }, { ignoreDuplicates: true });
  if (error) throw new SocialError("follow", error.code);
}

export async function unfollow(supabase: SupabaseClient, me: string, target: string): Promise<void> {
  const { error } = await supabase.from("follows").delete().eq("follower_id", me).eq("followee_id", target);
  if (error) throw new SocialError("unfollow", error.code);
}

// 사람 · 팔로우는 사람 단위 함수로 읽는다 — 비회원은 profiles · follows 를 직접 못 읽는다 (178, 결정 Q8)
// 나를 차단한 사람은 줄이 오지 않는다(profiles 정책과 같은 기준)
async function getPersonRow(supabase: SupabaseClient, id: string): Promise<{ id: string; nickname: string; bio: string } | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await supabase.rpc("people_public", { p_ids: [id] });
  const row = (data as { id: string; nickname: string; bio: string | null }[] | null)?.[0];
  return row ? { id: row.id, nickname: row.nickname, bio: row.bio ?? "" } : null;
}

export async function getPerson(supabase: SupabaseClient, id: string): Promise<Person | null> {
  const row = await getPersonRow(supabase, id);
  return row ? { id: row.id, nickname: row.nickname } : null;
}

export async function getFollowCounts(supabase: SupabaseClient, id: string): Promise<{ followers: number; following: number }> {
  const { data } = await supabase.rpc("follow_counts", { p_user: id });
  const row = (data as { followers: number; following: number }[] | null)?.[0];
  return { followers: row?.followers ?? 0, following: row?.following ?? 0 };
}

export async function isFollowing(supabase: SupabaseClient, me: string, target: string): Promise<boolean> {
  const { data } = await supabase.from("follows").select("followee_id").eq("follower_id", me).eq("followee_id", target).maybeSingle();
  return Boolean(data);
}

// 닉네임 일부로 찾기 — 닉네임 말고는 아무것도 돌려주지 않는다
export async function searchPeople(supabase: SupabaseClient, query: string, me: string | null): Promise<Person[]> {
  const q = query.trim().replace(/[%_,()]/g, "");
  if (q.length < 1) return [];
  let req = supabase.from("profiles").select("id, nickname").ilike("nickname", `%${q}%`).limit(30);
  if (me) req = req.neq("id", me);
  const [{ data, error }, blocked] = await Promise.all([req, me ? getBlockedIds(supabase) : Promise.resolve(new Set<string>())]);
  if (error) throw new SocialError("search", error.code);
  return data.filter((r) => !blocked.has(r.id as string)).map((r) => ({ id: r.id as string, nickname: r.nickname as string }));
}

type RatingRow = {
  owner_id?: string;
  owner_nickname?: string;
  place_id: string;
  place_name: string;
  address: string;
  cuisine: string;
  tier: string;
  review: string;
  note?: string | null;
  note_source?: string | null;
  sponsored?: boolean | null;
  alias?: string | null;
  media: { path: string; kind: "image" | "video" }[];
  rated_at: string;
  visited_on?: string | null;
  companions?: (Person & { isMe?: boolean })[];
  menus?: string[] | null;
};

// 사진 주소는 보는 사람 권한으로 서명한다 — 볼 수 없는 평가의 사진은 서명이 거절된다
// only: 사진을 서명할 평가만(나머지는 사진 없이) — 홈처럼 일부만 사진을 쓰는 화면
async function withMedia(supabase: SupabaseClient, rows: RatingRow[], owner?: Person, only?: Set<RatingRow>): Promise<SharedRating[]> {
  const paths = rows.flatMap((r) => (only && !only.has(r) ? [] : r.media.map((m) => m.path)));
  const signed = await signMedia(supabase, paths);
  return rows.map((r) => ({
    ownerId: r.owner_id ?? owner?.id ?? "",
    ownerNickname: r.owner_nickname ?? owner?.nickname ?? "",
    placeId: r.place_id,
    placeName: r.place_name,
    address: r.address,
    cuisine: r.cuisine as Cuisine,
    tier: tierFromDb(r.tier),
    review: r.review,
    note: r.note ?? "",
    noteSource: r.note_source ?? null,
    alias: r.alias ?? "",
    media: r.media.flatMap((m) => {
      const s = signed.get(m.path);
      return s ? [{ kind: m.kind, url: s.url, thumb: s.thumb }] : [];
    }),
    ratedAt: r.rated_at,
    visitedOn: r.visited_on ?? null,
    companions: r.companions ?? [],
    menus: r.menus ?? [],
    sponsored: Boolean(r.sponsored),
  }));
}

export async function getProfileRatings(supabase: SupabaseClient, owner: Person): Promise<SharedRating[]> {
  const { data, error } = await supabase.rpc("profile_ratings", { p_owner: owner.id });
  if (error) throw new SocialError("profile_ratings", error.code);
  return withMedia(supabase, data as RatingRow[], owner);
}

// 평가 하나 — 댓글 화면 머리. 볼 수 없으면 null
export async function getRatingDetail(supabase: SupabaseClient, ownerId: string, placeId: string): Promise<SharedRating | null> {
  const { data, error } = await supabase.rpc("rating_detail", { p_owner: ownerId, p_place: placeId });
  if (error) throw new SocialError("rating_detail", error.code);
  const rows = data as RatingRow[];
  return rows.length ? (await withMedia(supabase, rows))[0] : null;
}

// mine: 내 평가(전체 · 팔로워 공개)도 섞기 — 피드 탭만. 홈 '팔로잉 새 소식'은 팔로잉 것만 (68-9)
// after: 앞 쪽 마지막 카드 — 이어 받는 자리(시각 + 사람 + 장소, 70). 사람 · 장소가 없으면 그 시각까지 포함(리스트 소식 뒤, 176)
export type FeedCursor = { ratedAt: string; ownerId?: string; placeId?: string };
export const FEED_PAGE = 20;
// faces: 홈 '팔로잉 새 소식' 얼굴 줄 — 사진을 쓰지 않아 서명하지 않는다
export async function getFeed(supabase: SupabaseClient, { after, mine = false, faces = false }: { after?: FeedCursor; mine?: boolean; faces?: boolean } = {}): Promise<SharedRating[]> {
  const { data, error } = await supabase.rpc("feed", {
    p_before: after?.ratedAt ?? null,
    p_limit: FEED_PAGE,
    p_mine: mine,
    p_before_owner: after?.ownerId ?? null,
    p_before_place: after?.placeId ?? null,
  });
  if (error) throw new SocialError("feed", error.code);
  const rows = data as RatingRow[];
  return withMedia(supabase, rows, undefined, faces ? new Set() : undefined);
}

export type Taste = { overlap: number; bothThree: number; similarity: number };
// saveOverlap: 둘 다 저장한 곳(등급 상관없음) · likedLists: 내가 좋아요한 그 사람 리스트 · listSaved: 그 사람 리스트에서 내가 저장한 곳
// reason: 점수에서 큰 항 — 가중치는 DB(taste_reactions_175 의 private.taste_*) 한 곳 (172 · 175)
export const MATCH_REASONS = ["rating", "saved", "liked", "list_saved"] as const;
export type MatchReason = (typeof MATCH_REASONS)[number];
export type TasteMatch = Taste & { userId: string; nickname: string; threeRatio: number; saveOverlap: number; likedLists: number; listSaved: number; reason: MatchReason };
export type ProfileStats = { three: number; two: number; one: number; notRecommended: number; sponsored: number };
// 남의 프로필 리스트 줄 (183) — 저장 수는 /l 머리와 같은 값 · 좋아요는 팔로잉 수와 얼굴만 · items 는 썸네일용 최근 담긴 곳
export type ProfileList = {
  id: string;
  name: string;
  count: number;
  saves: number;
  followingLikes: number;
  faces: { id: string; nickname: string }[];
  items: { placeId: string; cuisine: Cuisine }[];
};

export async function getTasteWith(supabase: SupabaseClient, other: string): Promise<Taste | null> {
  const { data, error } = await supabase.rpc("taste_with", { p_other: other });
  if (error || !data?.[0]) return null;
  const r = data[0] as { overlap: number; both_three: number; similarity: number | null };
  return { overlap: r.overlap, bothThree: r.both_three, similarity: Number(r.similarity ?? 0) };
}

export async function getTasteMatches(supabase: SupabaseClient, limit = 10): Promise<TasteMatch[]> {
  const { data, error } = await supabase.rpc("taste_matches", { p_limit: limit });
  if (error) throw new SocialError("taste_matches", error.code);
  type Row = { user_id: string; nickname: string; overlap: number; both_three: number; similarity: number; three_ratio: number; save_overlap: number; liked_lists?: number; list_saved?: number; reason: string };
  return (data as Row[]).map((r) => ({
    userId: r.user_id,
    nickname: r.nickname,
    overlap: r.overlap,
    bothThree: r.both_three,
    similarity: Number(r.similarity),
    threeRatio: r.three_ratio,
    saveOverlap: r.save_overlap,
    likedLists: r.liked_lists ?? 0,
    listSaved: r.list_saved ?? 0,
    reason: (MATCH_REASONS as readonly string[]).includes(r.reason) ? (r.reason as MatchReason) : "rating",
  }));
}

export async function getProfileStats(supabase: SupabaseClient, owner: string): Promise<ProfileStats> {
  const { data, error } = await supabase.rpc("profile_stats", { p_owner: owner });
  if (error) throw new SocialError("profile_stats", error.code);
  const r = (data as { three: number; two: number; one: number; not_recommended: number; sponsored: number }[])[0];
  return { three: r.three, two: r.two, one: r.one, notRecommended: r.not_recommended, sponsored: r.sponsored };
}

export async function getProfileLists(supabase: SupabaseClient, owner: string): Promise<ProfileList[]> {
  const { data, error } = await supabase.rpc("profile_lists", { p_owner: owner });
  if (error) throw new SocialError("profile_lists", error.code);
  const rows = data as { id: string; name: string; count: number; saves: number; following_likes: number; faces: string[]; items: { place_id: string; cuisine: Cuisine }[] }[];
  // 얼굴 이름 — 좋아한 팔로잉이 있을 때만(로그인한 사람) · 못 읽은 사람은 뺀다
  const faceIds = [...new Set(rows.flatMap((r) => r.faces ?? []))];
  const names = new Map<string, string>();
  if (faceIds.length) {
    const { data: people, error: pe } = await supabase.from("profiles").select("id, nickname").in("id", faceIds);
    if (pe) throw new SocialError("profile_lists_faces", pe.code);
    for (const p of people ?? []) if (p.nickname) names.set(p.id as string, p.nickname as string);
  }
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    count: r.count,
    saves: r.saves ?? 0,
    followingLikes: r.following_likes ?? 0,
    faces: (r.faces ?? []).flatMap((id) => (names.has(id) ? [{ id, nickname: names.get(id)! }] : [])),
    items: (r.items ?? []).map((i) => ({ placeId: i.place_id, cuisine: i.cuisine })),
  }));
}

export async function getBio(supabase: SupabaseClient, id: string): Promise<string> {
  return (await getPersonRow(supabase, id))?.bio ?? "";
}

export type RecentList = { id: string; name: string; ownerNickname: string; count: number; points: { placeId: string; cuisine: Cuisine; lat: number; lng: number; tier: string | null }[]; saves?: number };

// 요즘 많이 저장된 공개 리스트 — 최근 30일 저장 수 › 전체 저장 수 › 최근 고친 순
export async function getPopularPublicLists(supabase: SupabaseClient, limit = 4, offset = 0): Promise<RecentList[]> {
  const { data, error } = await supabase.rpc("popular_public_lists", { p_limit: limit, p_offset: offset });
  if (error) throw new SocialError("popular_public_lists", error.code);
  return (data as { id: string; name: string; owner_nickname: string; count: number; points: RecentList["points"]; saves: number }[]).map((r) => ({
    id: r.id,
    name: r.name,
    ownerNickname: r.owner_nickname,
    count: r.count,
    points: r.points,
    saves: r.saves,
  }));
}
