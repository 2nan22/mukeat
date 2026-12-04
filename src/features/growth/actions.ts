"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isCharacterId } from "@/components/growth/Character";
import { getMyGrowth, growthSnapOf, publicSnapOf } from "./growth";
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
  if (counts) await publishGrowth(me, publicSnapOf(counts)).catch(() => {});
  revalidatePath("/my");
  revalidatePath("/my/growth");
  return {};
}

// 지금 성장 값 한 번 — 저장 직후 경험치 줄 · 단계 오름 시트용 (133). 로그인 안 했거나 캐릭터를 안 골랐으면 null
// 프로필에 보이는 레벨도 이때 맞춘다 (134) — 안 고른 사람도 기본 캐릭터로 (139, 처음 채운 레벨에 멈추지 않게)
export async function growthSnapshot(): Promise<GrowthSnap | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) return null;
  const c = await getMyGrowth(supabase).catch(() => null);
  if (!c) return null;
  await publishGrowth(me, publicSnapOf(c)).catch(() => {});
  return growthSnapOf(c);
}

// '프로필에 캐릭터 표시' (134) — 끄면 캐릭터 · 레벨 모두 숨기고 프로필 사진이나 이름 글자 (139, 안 고른 사람도 끔)
export async function setShowCharacter(shown: boolean): Promise<{ error?: string }> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  // 줄이 없으면 숨기기를 못 적으니 먼저 쓴다
  await publishGrowth(me, publicSnapOf(await getMyGrowth(supabase))).catch(() => {});
  if (!(await setGrowthShown(me, shown))) return { error: "저장하지 못했어요. 다시 시도해 주세요." };
  revalidatePath("/my/growth");
  revalidatePath("/my/edit");
  return {};
}

// 사람들의 프로필 이미지 한 번에 (134 · 139) — 화면마다 한 번 묶어 부른다
// 캐릭터 보이기로 둔 사람은 캐릭터(RLS), 아니면 올린 사진, 둘 다 없으면 null(이름 글자)
export type AvatarLook = { character: string; stage: number; branch: string | null; level: number } | { photo: string };
export async function avatarLooks(ids: string[]): Promise<Record<string, AvatarLook>> {
  const clean = [...new Set(ids)].filter((id) => /^[0-9a-f-]{36}$/.test(id)).slice(0, 200);
  if (clean.length === 0) return {};
  const supabase = await createSupabaseServerClient();
  const [{ data: claims }, { data: rows }, { data: people }] = await Promise.all([
    supabase.auth.getClaims(),
    supabase.from("growth_public").select("user_id, character, stage, branch, level, shown").in("user_id", clean),
    supabase.from("profiles").select("id, avatar_url").in("id", clean),
  ]);
  const out: Record<string, AvatarLook> = {};
  const hidden = new Set<string>();
  for (const r of (rows ?? []) as { user_id: string; character: string; stage: number; branch: string | null; level: number; shown: boolean }[]) {
    if (r.shown) out[r.user_id] = { character: r.character, stage: r.stage, branch: r.branch, level: r.level };
    else hidden.add(r.user_id);
  }
  // 줄이 아직 없는 사람은 이 자리에서 채운다 (136) — 로그인한 요청 · 보이는 계정만 (139, 비회원이 계산을 되풀이시키지 않게)
  const visible = ((people ?? []) as { id: string; avatar_url: string | null }[]).filter((p) => !out[p.id]);
  if (claims?.claims?.sub) {
    const filled = await fillMissingGrowth(visible.filter((p) => !hidden.has(p.id)).map((p) => p.id)).catch(() => new Map<string, GrowthSnap>());
    for (const [id, s] of filled) out[id] = { character: s.character, stage: s.stage, branch: s.branch, level: s.level };
  }
  for (const p of visible) if (!out[p.id] && p.avatar_url) out[p.id] = { photo: avatarUrl(supabase, p.avatar_url) };
  return out;
}

function avatarUrl(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, path: string): string {
  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}
