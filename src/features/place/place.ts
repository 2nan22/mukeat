import type { SupabaseClient } from "@supabase/supabase-js";
import type { Cuisine } from "@/domain/cuisine";
import type { PlaceSourceName } from "@/domain/importedPlace";
import { tierFromDb, type Tier } from "@/domain/tier";
import type { MediaRef } from "@/features/social/social";
import { googleRouteLink, googleSearchLink, kakaoPlaceLink, kakaoRouteLink, kakaoSearchLink, naverPlaceLink, naverRouteLink, naverSearchLink, type MapLink, type RouteApp } from "@/domain/mapLinks";

import { signMedia } from "@/features/media/sign";

export type PlaceInfo = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  address: string;
  cuisine: Cuisine;
  categoryName: string;
  available: boolean;
  sources: { source: PlaceSourceName; sourcePlaceId: string }[];
};

export type OtherRating = {
  userId: string;
  nickname: string;
  followed: boolean;
  tier: Tier;
  review: string;
  // 공개로 켠 메모만 (68-4)
  note: string;
  noteSource: string | null;
  alias: string;
  visitedOn: string | null;
  sponsored: boolean;
  media: MediaRef[];
  ratedCount: number;
  threeRatio: number;
  companions: { id: string; nickname: string; isMe?: boolean }[];
  menus: string[];
  ratedAt: string;
  // 같이 평가한 곳이 있을 때만 — 프로필 '취향 일치'와 같은 값(0 ~ 1)
  tasteSimilarity: number | null;
};

// 가게 화면 평가 거르기 — 주소 ?f= 값 그대로 (전체는 null)
export const RATING_FILTERS = ["following", "taste", "media"] as const;
export type RatingFilter = (typeof RATING_FILTERS)[number];
export function ratingFilter(value: unknown): RatingFilter | null {
  return typeof value === "string" && (RATING_FILTERS as readonly string[]).includes(value) ? (value as RatingFilter) : null;
}

export async function getPlace(supabase: SupabaseClient, id: string): Promise<PlaceInfo | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await supabase
    .from("places")
    .select("id, name, lat, lng, address, cuisine, category_name, available, place_sources(source, source_place_id)")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id as string,
    name: data.name as string,
    lat: data.lat as number,
    lng: data.lng as number,
    address: data.address as string,
    cuisine: data.cuisine as Cuisine,
    categoryName: data.category_name as string,
    available: data.available as boolean,
    sources: (data.place_sources as { source: string; source_place_id: string }[]).map((s) => ({
      source: s.source as PlaceSourceName,
      sourcePlaceId: s.source_place_id,
    })),
  };
}

// 원문 링크 — 출처 ID 가 있으면 그 장소로, 없으면 이름으로 검색 · 폰에선 지도 앱으로 (72)
export function sourceLinks(p: PlaceInfo): { naver: MapLink; kakao: MapLink; google: MapLink; directions: Record<RouteApp, MapLink> } {
  const naver = p.sources.find((s) => s.source === "naver");
  const kakao = p.sources.find((s) => s.source === "kakao" && !s.sourcePlaceId.startsWith("N"));
  return {
    naver: naver ? naverPlaceLink(naver.sourcePlaceId, p.name, p.lat, p.lng) : naverSearchLink(p.name),
    kakao: kakao ? kakaoPlaceLink(kakao.sourcePlaceId) : kakaoSearchLink(p.name),
    google: googleSearchLink(p.name, p.address),
    // 길찾기는 앱을 고른다 (75)
    directions: { kakao: kakaoRouteLink(p.name, p.lat, p.lng), naver: naverRouteLink(p.name, p.lat, p.lng), google: googleRouteLink(p.lat, p.lng) },
  };
}

type Row = {
  user_id: string; nickname: string; followed: boolean; tier: string; review: string; note?: string | null; note_source?: string | null; alias?: string | null; visited_on: string | null;
  sponsored: boolean; media: { path: string; kind: "image" | "video" }[]; rated_count: number; three_ratio: number;
  companions: { id: string; nickname: string; isMe?: boolean }[];
  menus: string[] | null;
  rated_at: string; taste_overlap: number | null; taste_similarity: number | string | null; total: number;
};

// 최근 평가한 순 50명 · total 은 거르기 전 볼 수 있는 사람 수(평가 N)
export async function getOtherRatings(supabase: SupabaseClient, placeId: string, filter: RatingFilter | null = null): Promise<{ ratings: OtherRating[]; total: number }> {
  const { data, error } = await supabase.rpc("place_ratings", { p_place: placeId, p_filter: filter });
  if (error) throw new Error(`장소 평가 조회 실패: ${error.code}`);
  const rows = data as Row[];
  // 거른 결과가 없으면 줄이 없어 수를 모른다 — 거르기 없이 한 번 더
  const total = rows[0]?.total ?? (filter ? (await getOtherRatings(supabase, placeId)).total : 0);
  const paths = rows.flatMap((r) => r.media.map((m) => m.path));
  const signed = await signMedia(supabase, paths);
  const ratings = rows.map((r) => ({
    userId: r.user_id,
    nickname: r.nickname,
    followed: r.followed,
    tier: tierFromDb(r.tier),
    review: r.review,
    note: r.note ?? "",
    noteSource: r.note_source ?? null,
    alias: r.alias ?? "",
    visitedOn: r.visited_on,
    sponsored: r.sponsored,
    media: r.media.flatMap((m) => {
      const s = signed.get(m.path);
      return s ? [{ kind: m.kind, url: s.url, thumb: s.thumb }] : [];
    }),
    ratedCount: r.rated_count,
    threeRatio: r.three_ratio,
    companions: r.companions ?? [],
    menus: r.menus ?? [],
    ratedAt: r.rated_at,
    tasteSimilarity: r.taste_overlap ? Number(r.taste_similarity) : null,
  }));
  return { ratings, total };
}

// 내 평가가 가게 화면에 아직 팔로워에게만 보이는지 — 가입 7일 · 평가 5곳 (DB 가 정함)
export async function getMyRaterStanding(supabase: SupabaseClient): Promise<{ rated: number; isNew: boolean } | null> {
  const { data, error } = await supabase.rpc("my_rater_standing");
  if (error) throw new Error(`내 평가 조건 조회 실패: ${error.code}`);
  const r = (data as { rated: number; is_new: boolean }[])[0];
  return r ? { rated: r.rated, isNew: r.is_new } : null;
}

export async function getMyMedia(supabase: SupabaseClient, me: string, placeId: string): Promise<MediaRef[]> {
  const { data } = await supabase.from("rating_media").select("path, kind").eq("user_id", me).eq("place_id", placeId).order("created_at");
  const rows = (data ?? []) as { path: string; kind: "image" | "video" }[];
  if (rows.length === 0) return [];
  const signed = await signMedia(supabase, rows.map((r) => r.path));
  return rows.flatMap((r) => {
    const s = signed.get(r.path);
    return s ? [{ kind: r.kind, url: s.url, thumb: s.thumb }] : [];
  });
}
