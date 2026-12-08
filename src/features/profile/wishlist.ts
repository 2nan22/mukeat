import type { SupabaseClient } from "@supabase/supabase-js";
import { CUISINES, type Cuisine } from "@/domain/cuisine";
import { tierFromDb, type Tier } from "@/domain/tier";

export type WishPlace = { placeId: string; name: string; cuisine: Cuisine; categoryName: string; address: string; kind: string | null; myTier: Tier | null };

type Row = { place_id: string; name: string; cuisine: string; category_name: string; address: string; food_kind: string | null; my_tier: string | null };

// 프로필 가고 싶은 곳 탭 (164, D3) — 본인, 또는 켠 사람의 팔로워에게만 줄이 온다. 막히면 빈 목록
export async function getProfileWishlist(supabase: SupabaseClient, ownerId: string): Promise<WishPlace[]> {
  const { data, error } = await supabase.rpc("profile_wishlist", { p_owner: ownerId });
  if (error) throw new Error(`가고 싶은 곳 조회 실패: ${error.code}`);
  return ((data ?? []) as Row[]).map((r) => ({
    placeId: r.place_id,
    name: r.name,
    cuisine: (CUISINES as readonly string[]).includes(r.cuisine) ? (r.cuisine as Cuisine) : "other",
    categoryName: r.category_name,
    address: r.address,
    kind: r.food_kind,
    myTier: r.my_tier ? tierFromDb(r.my_tier) : null,
  }));
}
