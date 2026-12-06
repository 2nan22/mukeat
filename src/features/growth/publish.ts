import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { countsOf, publicSnapOf, type GrowthRow } from "./growth";
import type { GrowthSnap } from "./growthClient";

// 프로필에 보일 캐릭터 · 레벨 (134) — 서버가 계산한 값만 서비스 키로 쓴다(사용자가 레벨을 고쳐 올릴 수 없게)
// 보이기 설정(shown)은 건드리지 않는다 · 실패해도 화면은 그대로 (다음에 다시 씀)
export async function publishGrowth(userId: string, snap: GrowthSnap): Promise<void> {
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  const { error } = await admin
    .from("growth_public")
    .upsert({ user_id: userId, character: snap.character, stage: snap.stage, branch: snap.branch, level: snap.level, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  // 실패가 기록 없이 사라지지 않게 — 사용자 id 와 코드만 (154, 3차 QA T22)
  if (error) console.warn("[growth] 공개 모습 저장 실패: user=%s code=%s", userId, error.code);
}

export async function setGrowthShown(userId: string, shown: boolean): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  if (!admin) return false;
  const { error } = await admin.from("growth_public").update({ shown }).eq("user_id", userId);
  return !error;
}

const FILL_MAX = 40;
const FILL_PARALLEL = 8;

// 줄이 없는 사람(캐릭터를 안 골랐거나 134 뒤에 아무것도 안 함)의 모습을 한 번 계산해 채운다 — 안 고른 사람은 기본 캐릭터
// 숨기기로 둔 줄은 이미 있으니 건드리지 않는다 · 돌려주는 것은 새로 채운 사람만
export async function fillMissingGrowth(ids: string[]): Promise<Map<string, GrowthSnap>> {
  const out = new Map<string, GrowthSnap>();
  const admin = createSupabaseAdminClient();
  if (!admin || ids.length === 0) return out;
  // 있는 계정만 — 없는 id 를 보내도 계산이 되풀이되지 않게 (139, 12-04 검토 C)
  const [{ data: people }, { data: have }] = await Promise.all([
    admin.from("profiles").select("id").in("id", ids),
    admin.from("growth_public").select("user_id").in("user_id", ids),
  ]);
  const exists = new Set((people ?? []).map((r) => r.id as string));
  const known = new Set((have ?? []).map((r) => r.user_id as string));
  const missing = ids.filter((id) => exists.has(id) && !known.has(id)).slice(0, FILL_MAX);
  for (let i = 0; i < missing.length; i += FILL_PARALLEL) {
    await Promise.all(
      missing.slice(i, i + FILL_PARALLEL).map(async (id) => {
        const { data, error } = await admin.rpc("growth_of", { p_user: id }).single<GrowthRow>();
        if (error || !data) {
          console.warn("[growth] 모습 계산 실패: user=%s code=%s", id, error?.code ?? "empty");
          return;
        }
        const snap = publicSnapOf(countsOf(data));
        const { error: upsertError } = await admin
          .from("growth_public")
          .upsert({ user_id: id, character: snap.character, stage: snap.stage, branch: snap.branch, level: snap.level, updated_at: new Date().toISOString() }, { onConflict: "user_id", ignoreDuplicates: true });
        if (upsertError) console.warn("[growth] 모습 채우기 저장 실패: user=%s code=%s", id, upsertError.code);
        else out.set(id, snap);
      }),
    );
  }
  return out;
}
