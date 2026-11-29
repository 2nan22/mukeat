import type { SupabaseClient } from "@supabase/supabase-js";
import type { Cuisine } from "@/domain/cuisine";
import { regionOf } from "@/domain/region";
import { tierFromDb, type Tier } from "@/domain/tier";
import { selectInChunks } from "@/lib/supabase/inChunks";

// lat · lng 는 카카오 결과와 같은 가게를 거를 때만 쓴다
export type MyPlaceHit = { placeId: string; name: string; cuisine: Cuisine; region: string; tier: Tier; lat: number; lng: number };

// 검색어에서 ilike 를 깨는 문자 제거
export function cleanQuery(q: string): string {
  return q.trim().replace(/[%_,()\\]/g, "").slice(0, 40);
}

export async function searchMyPlaces(supabase: SupabaseClient, me: string, q: string): Promise<MyPlaceHit[]> {
  const { data, error } = await supabase
    .from("user_places")
    .select("tier, places!inner(id, name, address, cuisine, lat, lng)")
    .eq("user_id", me)
    .ilike("places.name", `%${q}%`)
    .limit(10);
  if (error) throw new Error(`내 장소 검색 실패: ${error.code}`);
  return (data as unknown as { tier: string; places: { id: string; name: string; address: string; cuisine: Cuisine; lat: number; lng: number } }[]).map((r) => ({
    placeId: r.places.id,
    name: r.places.name,
    cuisine: r.places.cuisine,
    region: regionOf(r.places.address) ?? "",
    tier: tierFromDb(r.tier),
    lat: r.places.lat,
    lng: r.places.lng,
  }));
}

// 카카오 장소 ID → 이미 있는 먹킷 장소 · 내 등급 (조회가 실패하면 던진다 — 빈 결과와 구분)
export async function knownKakaoPlaces(supabase: SupabaseClient, me: string, kakaoIds: string[]): Promise<Map<string, { placeId: string; tier: Tier | null }>> {
  const out = new Map<string, { placeId: string; tier: Tier | null }>();
  if (kakaoIds.length === 0) return out;
  // 200개씩 나눠 읽는다 — 구글 가져오기는 후보 id 가 수백 개라 주소가 길어져 실패하던 것 (97 R10)
  const found = await selectInChunks([...new Set(kakaoIds)], (part) => supabase.from("place_sources").select("place_id, source_place_id").eq("source", "kakao").in("source_place_id", part));
  if (found.error) throw new Error(`카카오 장소 조회 실패: ${found.error.code}`);
  const rows = found.data as { place_id: string; source_place_id: string }[];
  if (rows.length === 0) return out;
  const { data: mine, error } = await selectInChunks([...new Set(rows.map((r) => r.place_id))], (part) => supabase.from("user_places").select("place_id, tier").eq("user_id", me).in("place_id", part));
  if (error) throw new Error(`내 등급 조회 실패: ${error.code}`);
  const tiers = new Map((mine as { place_id: string; tier: string }[]).map((m) => [m.place_id, tierFromDb(m.tier)]));
  for (const r of rows) out.set(r.source_place_id, { placeId: r.place_id, tier: tiers.get(r.place_id) ?? null });
  return out;
}
