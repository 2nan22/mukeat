"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { NicknameSchema } from "./nickname";
import { LIST_COLOR_KEYS, type ListColor } from "@/domain/listColor";
import { PIN_ICON_KEYS, type PinIcon } from "@/domain/pinIcon";
import { pinStyleToDb, type PinStyle } from "@/domain/pinStyle";

export type ProfileFormState = { error?: string; saved?: boolean };

const BIO_MAX = 150;
const ProfileSchema = z.object({
  nickname: NicknameSchema,
  bio: z.string().trim().max(BIO_MAX, `소개는 ${BIO_MAX}자까지예요`),
});

export async function saveProfile(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const parsed = ProfileSchema.safeParse({ nickname: formData.get("nickname") ?? "", bio: formData.get("bio") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  const { error } = await supabase
    .from("profiles")
    .update({ nickname: parsed.data.nickname, bio: parsed.data.bio || null })
    .eq("id", me);
  if (error) return { error: error.code === "23505" ? "이미 쓰는 닉네임이에요" : "저장하지 못했어요. 다시 시도해 주세요." };
  revalidatePath("/", "layout");
  return { saved: true };
}

// 등급 핀 설정 (181-2) — 내 지도에서만. 값 검사는 DB 검사(profiles_pin_style_check)도 한 번 더
const PinStyleSchema = z.object({
  tier: z.enum(["number", "spoon"]),
  wantColor: z.enum(LIST_COLOR_KEYS as [ListColor, ...ListColor[]]).nullable(),
  wantIcon: z.enum(PIN_ICON_KEYS as [PinIcon, ...PinIcon[]]).nullable(),
  unratedIcon: z.enum(PIN_ICON_KEYS as [PinIcon, ...PinIcon[]]).nullable(),
});
export async function savePinStyle(style: PinStyle): Promise<{ error?: string }> {
  const parsed = PinStyleSchema.safeParse(style);
  if (!parsed.success) return { error: "바꾸지 못했어요." };
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect(SIGNED_OUT_HOME);
  const { error } = await supabase.rpc("set_pin_style", { p_style: pinStyleToDb(parsed.data) });
  if (error) return { error: "바꾸지 못했어요. 다시 시도해 주세요." };
  revalidatePath("/map");
  revalidatePath("/settings/pins");
  return {};
}
