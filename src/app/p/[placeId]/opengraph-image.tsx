import { CUISINE_LABEL } from "@/domain/cuisine";
import { regionOf } from "@/domain/region";
import { foodArtSrc } from "@/domain/foodKind";
import { getPlace } from "@/features/place/place";
import { ogCard } from "@/features/share/ogCard";
import { createSupabaseAnonClient } from "@/lib/supabase/anon";

export const alt = "먹킷 가게";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// 카카오톡 · 메신저 미리보기 — 가게 이름 · 동네 · 업종만 (평가 · 사진은 싣지 않는다, 119)
// 화면의 generateMetadata 가 openGraph 를 정하면 최상위 기본 그림을 물려받지 못해 그림이 빠졌던 것
export default async function Image({ params }: { params: Promise<{ placeId: string }> }) {
  const { placeId } = await params;
  const place = /^[0-9a-f-]{36}$/.test(placeId) ? await getPlace(createSupabaseAnonClient(), placeId).catch(() => null) : null;
  if (!place) return ogCard({ title: "먹킷" });
  // 세부 업종 그림(앱 목록과 같은 그림) — 장소 사진은 싣지 않는다
  const { data } = await createSupabaseAnonClient().from("places").select("food_kind").eq("id", placeId).maybeSingle();
  const chips = [regionOf(place.address), CUISINE_LABEL[place.cuisine]].filter((v): v is string => Boolean(v));
  return ogCard({ title: place.name, chips, art: foodArtSrc((data?.food_kind as string | null) ?? null, place.cuisine) });
}
