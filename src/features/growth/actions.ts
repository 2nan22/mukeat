"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { isCharacterId } from "@/components/growth/Character";
import { getMyGrowth, growthSnapOf, publicSnapOf } from "./growth";
import { fillMissingGrowth, publishGrowth } from "./publish";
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
// 누구의 값인지도 함께 — 기기 기억을 계정별로 (154, 3차 QA T12)
export async function growthSnapshot(): Promise<(GrowthSnap & { user: string }) | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) return null;
  const c = await getMyGrowth(supabase).catch(() => null);
  if (!c) return null;
  await publishGrowth(me, publicSnapOf(c)).catch(() => {});
  const snap = growthSnapOf(c);
  return snap && { ...snap, user: me };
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
    // 사람 단위 함수로 — 비회원은 profiles 를 직접 못 읽는다 (178)
    supabase.rpc("people_public", { p_ids: clean }),
  ]);
  const out: Record<string, AvatarLook> = {};
  const hidden = new Set<string>();
  // 프로필이 보이는 사람만 — 나를 차단한 사람은 profiles 에서 빠진다 (153, 3차 QA T06)
  const seen = new Set(((people ?? []) as { id: string }[]).map((p) => p.id));
  for (const r of (rows ?? []) as { user_id: string; character: string; stage: number; branch: string | null; level: number; shown: boolean }[]) {
    if (!seen.has(r.user_id)) continue;
    if (r.shown) out[r.user_id] = { character: r.character, stage: r.stage, branch: r.branch, level: r.level };
    else hidden.add(r.user_id);
  }
  // 줄이 아직 없는 사람은 이 자리에서 채운다 (136) — 로그인한 요청 · 보이는 계정만 (139, 비회원이 계산을 되풀이시키지 않게)
  const visible = ((people ?? []) as { id: string; avatar_url: string | null }[]).filter((p) => !out[p.id]);
  // 응답을 기다리게 하지 않고 뒤에서 채운다 (154, 3차 QA T13) — 이번 응답에서는 빠지고 다음 조회(Avatar 한 번 더 묻기)부터 캐릭터
  // 사진이 있는 사람은 채우는 동안 사진으로
  if (claims?.claims?.sub) {
    const fill = visible.filter((p) => !hidden.has(p.id)).map((p) => p.id);
    if (fill.length > 0) after(() => fillMissingGrowth(fill).catch((e: unknown) => console.warn("[growth] 모습 채우기 실패: %s", e instanceof Error ? e.message : "unknown")));
  }
  for (const p of visible) if (!out[p.id] && p.avatar_url) out[p.id] = { photo: avatarUrl(supabase, p.avatar_url) };
  return out;
}

function avatarUrl(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, path: string): string {
  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}
