import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { GrowthSnap } from "./growthClient";

// 프로필에 보일 캐릭터 · 레벨 (134) — 서버가 계산한 값만 서비스 키로 쓴다(사용자가 레벨을 고쳐 올릴 수 없게)
// 보이기 설정(shown)은 건드리지 않는다 · 실패해도 화면은 그대로 (다음에 다시 씀)
export async function publishGrowth(userId: string, snap: GrowthSnap): Promise<void> {
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  await admin
    .from("growth_public")
    .upsert({ user_id: userId, character: snap.character, stage: snap.stage, branch: snap.branch, level: snap.level, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
}

export async function setGrowthShown(userId: string, shown: boolean): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  if (!admin) return false;
  const { error } = await admin.from("growth_public").update({ shown }).eq("user_id", userId);
  return !error;
}
