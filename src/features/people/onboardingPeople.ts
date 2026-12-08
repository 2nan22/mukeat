import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { parseRefCookie, REF_COOKIE, type Referrer } from "@/features/auth/referrer";
import { getListMeta } from "@/features/share/savedLists";
import { personFromRow, type PersonRow, type SuggestedPerson } from "./peopleReason";

// 링크로 가입한 사람에게 보낸 사람 카드 (163) — 리스트 주인 또는 프로필 주인
export type Sender = { userId: string; nickname: string; following: boolean; list: { name: string; count: number; saved: boolean } | null };

// 볼 수 없게 된 리스트 · 차단 사이 · 내 것이면 카드 없음
export async function getSender(supabase: SupabaseClient, me: string, ref: Referrer): Promise<Sender | null> {
  const owner = ref.kind === "profile" ? { id: ref.id, saved: false } : await listOwner(supabase, ref.id);
  if (!owner || owner.id === me) return null;
  const [person, following, list] = await Promise.all([
    supabase.from("profiles").select("nickname").eq("id", owner.id).maybeSingle<{ nickname: string }>(),
    supabase.from("follows").select("followee_id").eq("follower_id", me).eq("followee_id", owner.id).maybeSingle(),
    ref.kind === "list" ? listSummary(supabase, ref.id) : Promise.resolve(null),
  ]);
  if (person.error || !person.data) return null;
  return { userId: owner.id, nickname: person.data.nickname, following: Boolean(following.data), list: list && { ...list, saved: owner.saved } };
}

// 가입 콜백이 남긴 쿠키로 — 가져오기 화면이 끝 화면에 넘긴다. 못 읽으면 카드 없이(사람 권하기는 그대로)
export async function senderFromCookie(supabase: SupabaseClient, me: string): Promise<Sender | null> {
  const ref = parseRefCookie((await cookies()).get(REF_COOKIE)?.value);
  if (!ref) return null;
  return getSender(supabase, me, ref).catch((e: unknown) => {
    console.warn("[people] 보낸 사람 조회 실패: %s", e instanceof Error ? e.message : "unknown");
    return null;
  });
}

// 보낸 사람 id 만 — 사람 권하기의 '○○님을 팔로우해요' 근거
export async function senderIdOf(supabase: SupabaseClient, me: string, ref: Referrer | null): Promise<string | null> {
  if (!ref) return null;
  const id = ref.kind === "profile" ? ref.id : ((await listOwner(supabase, ref.id))?.id ?? null);
  return id === me ? null : id;
}

async function listOwner(supabase: SupabaseClient, listId: string): Promise<{ id: string; saved: boolean } | null> {
  const meta = await getListMeta(supabase, listId).catch(() => null);
  return meta && !meta.mine ? { id: meta.ownerId, saved: meta.saved } : null;
}

async function listSummary(supabase: SupabaseClient, listId: string): Promise<{ name: string; count: number } | null> {
  const { data, count, error } = await supabase.rpc("public_list", { p_list_id: listId }, { count: "exact" }).select("list_name").not("place_id", "is", null).limit(1);
  const row = (data as { list_name: string }[] | null)?.[0];
  return error || !row ? null : { name: row.list_name, count: count ?? 0 };
}

export async function getOnboardingPeople(supabase: SupabaseClient, ref: string | null, limit = 5): Promise<SuggestedPerson[]> {
  const { data, error } = await supabase.rpc("onboarding_people", { p_ref: ref, p_limit: limit });
  if (error) throw new Error(`볼 사람 조회 실패: ${error.code}`);
  return (data as PersonRow[]).flatMap((r) => personFromRow(r) ?? []);
}
