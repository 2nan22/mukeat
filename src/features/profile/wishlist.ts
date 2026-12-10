import type { SupabaseClient } from "@supabase/supabase-js";
import { CUISINES, type Cuisine } from "@/domain/cuisine";
import { tierFromDb, type Tier } from "@/domain/tier";
import { fetchAll } from "@/lib/supabase/fetchAll";

export type WishPlace = { placeId: string; name: string; cuisine: Cuisine; categoryName: string; address: string; kind: string | null; myTier: Tier | null };

type Row = { place_id: string; name: string; cuisine: string; category_name: string; address: string; food_kind: string | null; my_tier: string | null };

// 프로필 가고 싶은 곳 탭 (164, D3) — 본인, 또는 켠 사람의 팔로워에게만 줄이 온다. 막히면 빈 목록
// 1000행 제한을 넘는 사람도 모두 — 쪽이 겹치지 않게 함수와 같은 정렬을 겉에서도 고정
export async function getProfileWishlist(supabase: SupabaseClient, ownerId: string): Promise<WishPlace[]> {
  const { data, error } = await fetchAll<Row>((from, to) =>
    supabase.rpc("profile_wishlist", { p_owner: ownerId }).order("saved_at", { ascending: false }).order("place_id").range(from, to),
  );
  if (error) throw new Error(`가고 싶은 곳 조회 실패: ${error.code}`);
  return data.map((r) => ({
    placeId: r.place_id,
    name: r.name,
    cuisine: (CUISINES as readonly string[]).includes(r.cuisine) ? (r.cuisine as Cuisine) : "other",
    categoryName: r.category_name,
    address: r.address,
    kind: r.food_kind,
    myTier: r.my_tier ? tierFromDb(r.my_tier) : null,
  }));
}

// 탭 숫자 — 줄을 받지 않고 개수만. 막히면 0
export async function countProfileWishlist(supabase: SupabaseClient, ownerId: string): Promise<number> {
  const { count, error } = await supabase.rpc("profile_wishlist", { p_owner: ownerId }, { count: "exact", head: true });
  if (error) throw new Error(`가고 싶은 곳 수 조회 실패: ${error.code}`);
  return count ?? 0;
}
