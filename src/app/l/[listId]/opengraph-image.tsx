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
  return ogCard({ title: list?.name ?? "볼 수 없는 리스트", sub: list ? `${list.ownerNickname}님의 리스트, ${list.places.length}곳` : "먹킷" });
}
