import { honor } from "@/domain/honor";
import { ogCard } from "@/features/share/ogCard";
import { getPerson } from "@/features/social/social";
import { createSupabaseAnonClient } from "@/lib/supabase/anon";

export const alt = "먹킷 프로필";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// 카카오톡 · 메신저 미리보기 — 별명만 (평가 · 숫자는 싣지 않는다)
export default async function Image({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const person = await getPerson(createSupabaseAnonClient(), userId);
  return ogCard({ title: person ? `${honor(person.nickname)}의 맛집 지도` : "먹킷", chips: person ? ["평가와 리스트"] : [], initial: person ? [...person.nickname][0] : undefined });
}
