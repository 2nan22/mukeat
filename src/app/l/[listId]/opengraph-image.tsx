import { foodArtSrc } from "@/domain/foodKind";
import { ogCard } from "@/features/share/ogCard";
import { getPublicList } from "@/features/share/publicList";
import { createSupabaseAnonClient } from "@/lib/supabase/anon";

export const alt = "먹킷 리스트";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// 카카오톡 · 메신저 미리보기 — 리스트 이름 · 만든 사람 · 장소 수만 (메모 없음)
export default async function Image({ params }: { params: Promise<{ listId: string }> }) {
  const { listId } = await params;
  const list = await getPublicList(createSupabaseAnonClient(), listId);
  if (!list) return ogCard({ title: "볼 수 없는 리스트" });
  // 가장 많이 담긴 업종 그림 — 리스트 카드 썸네일과 같은 기준
  const count = new Map<string, number>();
  for (const p of list.places) count.set(p.cuisine, (count.get(p.cuisine) ?? 0) + 1);
  const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const art = top && top !== "other" ? foodArtSrc(null, top as (typeof list.places)[number]["cuisine"]) : undefined;
  return ogCard({ title: list.name, chips: [`${list.ownerNickname}님의 리스트`, `${list.places.length}곳`], art });
}
