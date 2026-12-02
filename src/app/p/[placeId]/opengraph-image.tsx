import { CUISINE_LABEL } from "@/domain/cuisine";
import { regionOf } from "@/domain/region";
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
  if (!place) return ogCard({ title: "먹킷", sub: "아는 사람들의 맛집 지도" });
  const where = [regionOf(place.address), CUISINE_LABEL[place.cuisine]].filter(Boolean).join(" ");
  return ogCard({ title: place.name, sub: where ? `${where}, 먹킷에서 평가 보기` : "먹킷에서 평가 보기" });
}
