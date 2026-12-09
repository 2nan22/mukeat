"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { seedAvatarLooks } from "@/features/growth/avatarSeed";
import type { AvatarLook } from "@/features/growth/actions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { notifyListLike } from "./listLikeNotify";
import { getListLikers, type Liker } from "./listReactions";

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  return { supabase, me };
}

// 리스트 좋아요 · 별로예요 · 취소(null) — 볼 수 있는 남의 리스트인지는 DB 함수가 확인
export async function setListReaction(listId: string, kind: "like" | "dislike" | null): Promise<{ error?: string }> {
  if (!z.uuid().safeParse(listId).success || !z.enum(["like", "dislike"]).nullable().safeParse(kind).success) return { error: "반영하지 못했어요." };
  const { supabase, me } = await requireUser();
  const { error } = await supabase.rpc("set_list_reaction", { p_list: listId, p_kind: kind });
  if (error) return { error: error.code === "42501" ? "이 리스트에는 누를 수 없어요." : "반영하지 못했어요. 다시 시도해 주세요." };
  if (kind === "like") after(() => notifyListLike(me, listId).catch(() => console.warn("[push] 리스트 좋아요 알림 실패")));
  return {};
}

// 좋아한 사람 시트 — 주인만 받는다(남이면 빈 목록) · 프로필 원 모습도 함께
export async function loadListLikers(listId: string, offset = 0): Promise<{ people: Liker[]; looks: Record<string, AvatarLook>; error?: string }> {
  if (!z.uuid().safeParse(listId).success || !z.number().int().min(0).safeParse(offset).success) return { people: [], looks: {}, error: "불러오지 못했어요." };
  const { supabase } = await requireUser();
  try {
    const people = await getListLikers(supabase, listId, offset);
    return { people, looks: await seedAvatarLooks(people.map((p) => p.id)) };
  } catch {
    return { people: [], looks: {}, error: "불러오지 못했어요. 다시 시도해 주세요." };
  }
}
