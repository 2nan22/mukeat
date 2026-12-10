import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAll } from "@/lib/supabase/fetchAll";
import { selectInChunks } from "@/lib/supabase/inChunks";
import type { PlaceSourceName } from "@/domain/importedPlace";
import { TIER_LABEL, tierFromDb, type Tier } from "@/domain/tier";
import type { Cuisine } from "@/domain/cuisine";
import { honor } from "@/domain/honor";
import { kakaoPlaceLink, naverPlaceLink, type MapLink } from "@/domain/mapLinks";

export type SourceLink = { source: PlaceSourceName; url: MapLink };

export type MapPlace = {
  placeId: string;
  name: string;
  lat: number;
  lng: number;
  address: string;
  cuisine: Cuisine;
  // 세부 업종 — 사진 없는 곳의 기본 그림 고르기
  kind?: string | null;
  categoryName: string;
  available: boolean;
  tier: Tier;
  note: string;
  // 지도 앱 원본 메모 그대로면 그 앱 (68-6)
  noteSource?: string | null;
  alias?: string;
  links: SourceLink[];
  // 팔로잉 지도 — 이 곳을 평가한 팔로잉 (등급 높은 순). 내 지도에서는 없음
  raters?: Rater[];
  // 팔로잉 지도 — 내가 저장했으면 내 등급
  myTier?: Tier | null;
  // 팔로잉 지도 — 이 곳을 담은 팔로잉의 전체 공개 리스트 (등급 없음)
  listedBy?: Lister[];
  // 저장한 남의 리스트에만 있는 곳 — 내 장소가 아님(tier 는 쓰지 않음, 181)
  savedOnly?: boolean;
};

export type Rater = { userId: string; nickname: string; tier: Tier };
export type Lister = { userId: string; nickname: string; listId: string; listName: string };

type FollowingRow = {
  place_id: string;
  name: string;
  lat: number;
  lng: number;
  address: string;
  cuisine: string;
  category_name: string;
  available: boolean;
  raters: { userId: string; nickname: string; tier: string }[];
  my_tier: string | null;
  food_kind: string | null;
  lists: Lister[];
};

// 팔로잉 지도 — 팔로우하는 사람이 평가한 곳 (볼 수 있는 평가만 · 협찬 제외) + 전체 공개 리스트에 담은 곳. 핀 등급은 평가 중 가장 높은 것
export async function getFollowingMapPlaces(supabase: SupabaseClient): Promise<MapPlace[]> {
  const { data, error } = await fetchAll<FollowingRow>(
    (from, to) => supabase.rpc("following_map_places").range(from, to) as unknown as PromiseLike<{ data: FollowingRow[] | null; error: { code?: string } | null }>,
  );
  if (error) throw new Error(`팔로잉 지도 조회 실패: ${error.code}`);
  return data.map((r) => {
    const raters = r.raters.map((x) => ({ userId: x.userId, nickname: x.nickname, tier: tierFromDb(x.tier) }));
    return {
      placeId: r.place_id,
      name: r.name,
      lat: r.lat,
      lng: r.lng,
      address: r.address,
      cuisine: r.cuisine as Cuisine,
      kind: r.food_kind,
      categoryName: r.category_name,
      available: r.available,
      tier: raters[0]?.tier ?? "unrated",
      note: "",
      noteSource: null,
      links: [],
      raters,
      myTier: r.my_tier ? tierFromDb(r.my_tier) : null,
      listedBy: r.lists,
    };
  });
}

// 팔로잉 지도 한 줄 — 평가가 있으면 평가, 리스트로만 담겼으면 '민지님 리스트 외 1명'
export function followingLine(p: MapPlace): string {
  if (p.raters?.length) return ratersLine(p.raters);
  const people = [...new Map((p.listedBy ?? []).map((l) => [l.userId, l.nickname])).values()];
  if (people.length === 0) return "";
  return people.length === 1 ? `${honor(people[0])} 리스트` : `${honor(people[0])} 리스트 외 ${people.length - 1}명`;
}

// 팔로잉 지도 — 평가 없이 리스트로만 들어온 곳 (핀은 등급 색 대신 흰 원 + 검정 점)
export function isListOnly(p: MapPlace): boolean {
  return Boolean(p.listedBy?.length) && !p.raters?.length;
}

// '민지 3숟가락 외 2명' — 등급은 사람에 붙인다 (가게 점수처럼 읽히지 않게)
export function ratersLine(raters: Rater[]): string {
  if (raters.length === 0) return "";
  const first = `${raters[0].nickname} ${TIER_LABEL[raters[0].tier]}`;
  return raters.length === 1 ? first : `${first} 외 ${raters.length - 1}명`;
}

// 폰에선 지도 앱으로 (72)
const SOURCE_URL: Record<PlaceSourceName, (id: string, p: { name: string; lat: number; lng: number }) => MapLink> = {
  naver: (id, p) => naverPlaceLink(id, p.name, p.lat, p.lng),
  kakao: (id) => kakaoPlaceLink(id),
};

type Row = {
  tier: string;
  note: string;
  note_source: string | null;
  place_alias: string | null;
  places: {
    id: string;
    name: string;
    lat: number;
    lng: number;
    address: string;
    cuisine: string;
    food_kind: string | null;
    category_name: string;
    available: boolean;
    place_sources: { source: string; source_place_id: string }[];
  } | null;
};

const PLACE_SELECT = "tier, note, note_source, place_alias, places(id, name, lat, lng, address, cuisine, food_kind, category_name, available, place_sources(source, source_place_id))";

// 내가 저장한 장소 전부 — 원문 링크는 주소로 저장한 항목(카카오 N…)을 빼고 출처마다 하나
export async function getMyMapPlaces(supabase: SupabaseClient, userId: string): Promise<MapPlace[]> {
  const { data, error } = await fetchAll<Row>((from, to) =>
    supabase
      .from("user_places")
      .select(PLACE_SELECT)
      .eq("user_id", userId)
      .order("saved_at", { ascending: false })
      .order("place_id")
      .range(from, to)
      .returns<Row[]>(),
  );
  if (error) throw new Error(`지도 장소 조회 실패: ${error.code}`);
  return data.flatMap((row) => (row.places ? [toMapPlace(row, row.places)] : []));
}

// 고른 곳만 — 리스트 상세처럼 일부만 필요한 화면 (내 장소 전부를 읽지 않게, 97 R27)
export async function getMyPlacesByIds(supabase: SupabaseClient, userId: string, placeIds: string[]): Promise<MapPlace[]> {
  const { data, error } = await selectInChunks([...new Set(placeIds)], (part) =>
    supabase.from("user_places").select(PLACE_SELECT).eq("user_id", userId).in("place_id", part).returns<Row[]>(),
  );
  if (error) throw new Error(`장소 조회 실패: ${error.code}`);
  return data.flatMap((row) => (row.places ? [toMapPlace(row, row.places)] : []));
}

function toMapPlace(row: Row, p: NonNullable<Row["places"]>): MapPlace {
  const links = p.place_sources.flatMap((s) => {
    const source = s.source as PlaceSourceName;
    if (!(source in SOURCE_URL) || /^N/.test(s.source_place_id)) return [];
    return [{ source, url: SOURCE_URL[source](s.source_place_id, p) }];
  });
  return {
    placeId: p.id,
    name: p.name,
    lat: p.lat,
    lng: p.lng,
    address: p.address,
    cuisine: p.cuisine as Cuisine,
    kind: p.food_kind,
    categoryName: p.category_name,
    available: p.available,
    tier: tierFromDb(row.tier),
    note: row.note,
    noteSource: row.note_source,
    alias: row.place_alias ?? "",
    links,
  };
}
