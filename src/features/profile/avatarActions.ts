"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { getMyGrowth, publicSnapOf } from "@/features/growth/growth";
import { publishGrowth, setGrowthShown } from "@/features/growth/publish";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// 프로필 이미지 (139, 사용자 '골랐어도 노출 여부 설정 · 프로필 이미지로 대체') — 캐릭터 · 내 사진 · 이름 글자
// 보이는 것은 캐릭터 보이기(growth_public.shown) › 사진(profiles.avatar_url) › 이름 글자 순이라 셋을 이 두 칸으로 맞춘다
export type ProfileImageKind = "character" | "photo" | "initial";

const BUCKET = "avatars";
const FAILED = "저장하지 못했어요. 다시 시도해 주세요.";

async function signedIn() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  return { supabase, me };
}

// 캐릭터를 보일지 — 줄이 없으면 먼저 써야 숨기기를 적을 수 있다
async function showCharacter(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, me: string, shown: boolean): Promise<boolean> {
  const counts = await getMyGrowth(supabase).catch(() => null);
  if (counts) await publishGrowth(me, publicSnapOf(counts)).catch(() => {});
  return setGrowthShown(me, shown);
}

function done() {
  revalidatePath("/my/edit");
  revalidatePath("/my/growth");
  revalidatePath("/my");
  return {};
}

async function myPhoto(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>): Promise<string | null> {
  const { data } = await supabase.rpc("my_photo_path");
  return typeof data === "string" ? data : null;
}

// 기기에서 줄여 내 폴더에 올린 사진을 프로필 이미지로 — 옛 사진은 지운다 (올린 사진은 하나만 남김)
export async function saveAvatar(path: string): Promise<{ error?: string }> {
  const { supabase, me } = await signedIn();
  if (!new RegExp(`^${me}/[A-Za-z0-9_-]{1,40}\\.jpg$`).test(path)) return { error: FAILED };
  const before = await myPhoto(supabase);
  const { error } = await supabase.from("profiles").update({ avatar_url: path, photo_path: path }).eq("id", me);
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    return { error: FAILED };
  }
  if (before && before !== path) await supabase.storage.from(BUCKET).remove([before]);
  if (!(await showCharacter(supabase, me, false))) return { error: FAILED };
  return done();
}

// 셋 중 고르기 — 사진은 올린 것이 있을 때만. 이름 글자 · 캐릭터를 골라도 올린 사진은 남긴다 (144)
export async function chooseProfileImage(kind: ProfileImageKind): Promise<{ error?: string }> {
  const { supabase, me } = await signedIn();
  if (kind === "character") return (await showCharacter(supabase, me, true)) ? done() : { error: FAILED };
  const photo = await myPhoto(supabase);
  if (kind === "photo" && !photo) return { error: "먼저 사진을 올려 주세요." };
  const { error } = await supabase.from("profiles").update({ avatar_url: kind === "photo" ? photo : null }).eq("id", me);
  if (error) return { error: FAILED };
  return (await showCharacter(supabase, me, false)) ? done() : { error: FAILED };
}

// 올린 사진 지우기 — 사진이 보이던 중이면 이름 글자로
export async function removePhoto(): Promise<{ error?: string }> {
  const { supabase, me } = await signedIn();
  const photo = await myPhoto(supabase);
  if (!photo) return done();
  const { error } = await supabase.from("profiles").update({ avatar_url: null, photo_path: null }).eq("id", me);
  if (error) return { error: FAILED };
  await supabase.storage.from(BUCKET).remove([photo]);
  return done();
}
