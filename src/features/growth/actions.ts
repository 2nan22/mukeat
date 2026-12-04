"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isCharacterId } from "@/components/growth/Character";
import { getMyGrowth, growthSnapOf } from "./growth";
import { fillMissingGrowth, publishGrowth, setGrowthShown } from "./publish";
import type { GrowthSnap } from "./growthClient";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// 함께 클 캐릭터 고르기 · 바꾸기 — 점수는 그대로, 모습만 바뀐다
export async function chooseCharacter(id: string): Promise<{ error?: string }> {
  if (!isCharacterId(id)) return { error: "고를 수 없는 캐릭터예요." };
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  const { error } = await supabase.from("profiles").update({ growth_character: id }).eq("id", me);
  if (error) return { error: "저장하지 못했어요. 다시 시도해 주세요." };
  // 프로필에 보이는 모습도 바로 (134)
  const counts = await getMyGrowth(supabase).catch(() => null);
  const snap = counts ? growthSnapOf(counts) : null;
  if (snap) await publishGrowth(me, snap).catch(() => {});
  revalidatePath("/my");
  revalidatePath("/my/growth");
  return {};
}

// 지금 성장 값 한 번 — 저장 직후 경험치 줄 · 단계 오름 시트용 (133). 로그인 안 했거나 캐릭터를 안 골랐으면 null
// 프로필에 보이는 레벨도 이때 맞춘다 (134)
export async function growthSnapshot(): Promise<GrowthSnap | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) return null;
  const c = await getMyGrowth(supabase).catch(() => null);
  const snap = c ? growthSnapOf(c) : null;
  if (snap) await publishGrowth(me, snap).catch(() => {});
  return snap;
}

// '프로필에 캐릭터 표시' (134) — 끄면 프로필 이미지 · 레벨 모두 숨김
export async function setShowCharacter(shown: boolean): Promise<{ error?: string }> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  const snap = growthSnapOf(await getMyGrowth(supabase));
  if (snap) await publishGrowth(me, snap).catch(() => {});
  if (!(await setGrowthShown(me, shown))) return { error: "저장하지 못했어요. 다시 시도해 주세요." };
  revalidatePath("/my/growth");
  return {};
}

// 사람들의 프로필 캐릭터 모습 한 번에 (134) — 보이기로 둔 것만(RLS) · 화면마다 한 번 묶어 부른다
export type AvatarLook = { character: string; stage: number; branch: string | null; level: number };
export async function avatarLooks(ids: string[]): Promise<Record<string, AvatarLook>> {
  const clean = [...new Set(ids)].filter((id) => /^[0-9a-f-]{36}$/.test(id)).slice(0, 200);
  if (clean.length === 0) return {};
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("growth_public").select("user_id, character, stage, branch, level, shown").in("user_id", clean);
  const out: Record<string, AvatarLook> = {};
  for (const r of (data ?? []) as { user_id: string; character: string; stage: number; branch: string | null; level: number; shown: boolean }[]) {
    if (r.shown) out[r.user_id] = { character: r.character, stage: r.stage, branch: r.branch, level: r.level };
  }
  // 줄이 아직 없는 사람은 이 자리에서 채운다 (136) — 숨긴 줄은 RLS 로 안 보여도 fillMissingGrowth 가 걸러 낸다
  const filled = await fillMissingGrowth(clean.filter((id) => !out[id])).catch(() => new Map<string, GrowthSnap>());
  for (const [id, s] of filled) out[id] = { character: s.character, stage: s.stage, branch: s.branch, level: s.level };
  return out;
}
