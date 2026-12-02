import type { SupabaseClient } from "@supabase/supabase-js";
import { tierFromDb, type Tier } from "@/domain/tier";
import { fetchAll } from "@/lib/supabase/fetchAll";

export type HomePoint = { id: string; lat: number; lng: number; tier: Tier };
export type MyHome = {
  points: HomePoint[];
};

type Row = { tier: string; places: { id: string; lat: number; lng: number } | null };

// 홈의 내 지도 (49) — 최근에 저장한 순으로 한 번만 읽는다
// 핀은 내 장소 전부 — 지도 아래 숫자를 보이는 범위로 세려면 다 있어야 한다 (65, 묶음 원이 많은 핀을 받는다)
export async function getMyHome(supabase: SupabaseClient, userId: string): Promise<MyHome> {
  const { data, error } = await fetchAll<Row>((from, to) =>
    supabase
      .from("user_places")
      .select("tier, places(id, lat, lng)")
      .eq("user_id", userId)
      .order("saved_at", { ascending: false })
      .order("place_id")
      .range(from, to)
      .returns<Row[]>(),
  );
  if (error) throw new Error(`홈 내 장소 조회 실패: ${error.code}`);
  const rows = data.flatMap((r) => (r.places ? [{ tier: tierFromDb(r.tier), place: r.places }] : []));
  return {
    points: rows.map((r) => ({ id: r.place.id, lat: r.place.lat, lng: r.place.lng, tier: r.tier })),
  };
}
