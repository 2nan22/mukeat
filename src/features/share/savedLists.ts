import { selectInChunks } from "@/lib/supabase/inChunks";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Cuisine } from "@/domain/cuisine";
import { isListColor, type ListColor } from "@/domain/listColor";
import { isPinIcon, type PinIcon } from "@/domain/pinIcon";
import { fetchAll } from "@/lib/supabase/fetchAll";
import type { MapPlace } from "@/features/map/myPlaces";

// 남의 리스트 저장 — 저장 수는 숫자만, 누가 저장했는지는 안 보인다
// color · icon: 주인이 고른 지도 핀 — /l 지도 미리보기 (181-2)
export type ListMeta = { ownerId: string; saves: number; saved: boolean; mine: boolean; color: ListColor | null; icon: PinIcon | null };
// onMap: 지도에 보일지 · pinColor · pinIcon: 내가 고친 핀(없으면 내 지도 규칙 · 주인 모양) · ownerIcon: 주인이 고른 모양 (181)
// pinIcon 'none' 은 내가 고른 모양 없음 — 주인이 모양을 바꿔도 그대로
export type SavedList = {
  id: string;
  name: string;
  ownerNickname: string;
  count: number;
  newCount: number;
  updatedAt: string;
  cuisines: Cuisine[];
  onMap: boolean;
  pinColor: ListColor | null;
  pinIcon: PinIcon | "none" | null;
  ownerIcon: PinIcon | null;
};

export async function getListMeta(supabase: SupabaseClient, listId: string): Promise<ListMeta | null> {
  const { data, error } = await supabase.rpc("list_meta", { p_list: listId });
  if (error) throw new Error(`리스트 정보 조회 실패: ${error.code}`);
  const r = (data as { owner_id: string; saves: number; saved: boolean; mine: boolean; color: string | null; icon: string | null }[])[0];
  return r ? { ownerId: r.owner_id, saves: r.saves, saved: r.saved, mine: r.mine, color: isListColor(r.color) ? r.color : null, icon: isPinIcon(r.icon) ? r.icon : null } : null;
}

type SavedRow = {
  id: string;
  name: string;
  owner_nickname: string;
  count: number;
  new_count: number;
  updated_at: string;
  cuisines: string[];
  on_map: boolean | null;
  pin_color: string | null;
  pin_icon: string | null;
  owner_icon: string | null;
};

export async function getMySavedLists(supabase: SupabaseClient): Promise<SavedList[]> {
  const { data, error } = await supabase.rpc("my_saved_lists");
  if (error) throw new Error(`저장한 리스트 조회 실패: ${error.code}`);
  return (data as SavedRow[]).map((r) => ({
    id: r.id,
    name: r.name,
    ownerNickname: r.owner_nickname,
    count: r.count,
    newCount: r.new_count,
    updatedAt: r.updated_at,
    cuisines: r.cuisines as Cuisine[],
    onMap: r.on_map !== false,
    pinColor: isListColor(r.pin_color) ? r.pin_color : null,
    pinIcon: r.pin_icon === "none" ? "none" : isPinIcon(r.pin_icon) ? r.pin_icon : null,
    ownerIcon: isPinIcon(r.owner_icon) ? r.owner_icon : null,
  }));
}

// 볼 수 없게 된 저장한 리스트 — id 만 (비공개로 바뀜 · 차단. 두 경우를 가르지 않는다)
export async function getMyHiddenSavedLists(supabase: SupabaseClient): Promise<string[]> {
  const { data, error } = await supabase.rpc("my_hidden_saved_lists");
  if (error) throw new Error(`볼 수 없게 된 리스트 조회 실패: ${error.code}`);
  return (data as string[]) ?? [];
}

type SavedPlaceRow = {
  list_id: string;
  place_id: string;
  name: string;
  lat: number;
  lng: number;
  address: string;
  cuisine: string;
  food_kind: string | null;
  category_name: string;
  available: boolean;
  added_at: string;
};

// 저장한 리스트의 가게 — 리스트마다 담긴 순서(최근 먼저) · 가게는 한 번씩. 주인 등급 · 메모는 없다
export type SavedListItems = { listId: string; items: { placeId: string; addedAt: string }[] };
export async function getSavedListPlaces(supabase: SupabaseClient): Promise<{ places: MapPlace[]; lists: SavedListItems[] }> {
  const { data, error } = await fetchAll<SavedPlaceRow>(
    (from, to) => supabase.rpc("saved_list_places").range(from, to) as unknown as PromiseLike<{ data: SavedPlaceRow[] | null; error: { code?: string } | null }>,
  );
  if (error) throw new Error(`저장한 리스트 가게 조회 실패: ${error.code}`);
  const places = new Map<string, MapPlace>();
  const lists = new Map<string, SavedListItems>();
  for (const r of data) {
    if (!places.has(r.place_id)) {
      places.set(r.place_id, {
        placeId: r.place_id,
        name: r.name,
        lat: r.lat,
        lng: r.lng,
        address: r.address,
        cuisine: r.cuisine as Cuisine,
        kind: r.food_kind,
        categoryName: r.category_name,
        available: r.available,
        tier: "unrated",
        note: "",
        links: [],
        savedOnly: true,
      });
    }
    const l = lists.get(r.list_id) ?? { listId: r.list_id, items: [] };
    l.items.push({ placeId: r.place_id, addedAt: r.added_at });
    lists.set(r.list_id, l);
  }
  return { places: [...places.values()], lists: [...lists.values()] };
}

// 이 리스트의 장소 중 내가 이미 저장한 곳
export async function getMySavedPlaceIds(supabase: SupabaseClient, me: string, placeIds: string[]): Promise<string[]> {
  if (placeIds.length === 0) return [];
  const { data, error } = await selectInChunks(placeIds, (part) => supabase.from("user_places").select("place_id").eq("user_id", me).in("place_id", part));
  if (error) throw new Error(`저장 확인 실패: ${error.code}`);
  return data.map((r) => r.place_id as string);
}
