import { cacheLife } from "next/cache";
import { z } from "zod";
import { isSamePlace } from "@/domain/samePlace";
import { timedFetch } from "@/lib/http/timedFetch";
import { KAKAO_FOLDER } from "@/features/import/kakao/config";

// 카카오맵 장소 정보(panel3) 받기 하나 — 메뉴(menu.ts) · 영업시간(hours.ts)이 나눠 읽는다 (155, 3차 QA T15)
// 따로 받던 때는 가게 하나에 장소 정보 2번 · 키워드 검색 2번이었음

export type Target = { name: string; lat: number; lng: number; kakaoPlaceId: string | null; naverPlaceId?: string | null };

// 실패(시간 초과 · 429 · 5xx)는 던져서 캐시에 넣지 않는다 — '메뉴 없음'으로 하루 굳던 것 (97 R30). 404 는 정말 없는 곳이라 null
export async function fetchOrThrow(url: string, init: RequestInit): Promise<Response | null> {
  const res = await timedFetch(url, init);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`menu fetch ${res.status}`);
  return res;
}

const SearchSchema = z.object({
  documents: z.array(z.object({ id: z.string(), place_name: z.string(), x: z.string(), y: z.string() })),
});

// 네이버에서만 가져온 가게 — 카카오 로컬 검색(공식 API)으로 이름 · 위치가 맞는 장소를 찾는다
export async function findKakaoPlaceId(t: Target): Promise<string | null> {
  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) return null;
  const url = `https://dapi.kakao.com/v2/local/search/keyword.json?query=${encodeURIComponent(t.name)}&x=${t.lng}&y=${t.lat}&radius=300&size=5`;
  const res = await fetchOrThrow(url, { headers: { Authorization: `KakaoAK ${key}` } });
  if (!res) return null;
  const parsed = SearchSchema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) return null;
  const hit = parsed.data.documents.find((d) => isSamePlace(t, { name: d.place_name, lat: Number(d.y), lng: Number(d.x) }));
  return hit?.id ?? null;
}

// 찾은 카카오 장소 id 는 하루 — 메뉴 캐시와 같은 길이
async function cachedKakaoPlaceId(name: string, lat: number, lng: number): Promise<string | null> {
  "use cache";
  cacheLife("days");
  return findKakaoPlaceId({ name, lat, lng, kakaoPlaceId: null });
}

export async function kakaoPlaceIdOf(t: Target): Promise<string | null> {
  return t.kakaoPlaceId ?? cachedKakaoPlaceId(t.name, t.lat, t.lng);
}

// 장소 정보는 한 시간(영업시간 기준) · 캐시에는 쓰는 두 칸만 담는다
export type KakaoPlacePanel = { menu: unknown; open_hours: unknown };

export async function getKakaoPlacePanel(kakaoPlaceId: string): Promise<KakaoPlacePanel | null> {
  "use cache";
  cacheLife("hours");
  const res = await fetchOrThrow(KAKAO_FOLDER.placeUrl(kakaoPlaceId), { headers: KAKAO_FOLDER.placeHeaders });
  if (!res) return null;
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!json || typeof json !== "object") return null;
  return { menu: json.menu ?? null, open_hours: json.open_hours ?? null };
}
