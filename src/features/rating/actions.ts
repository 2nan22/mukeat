"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { TIERS, type Tier } from "@/domain/tier";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { notifyVisitTag } from "@/features/visit/notify";
import { MAX_COMPANIONS, syncMyVisit } from "@/features/visit/visit";
import { MEDIA_BUCKET, withThumbPaths } from "@/features/media/sign";
import {
  RATED_DB_TIERS,
  RATING_VISIBILITIES,
  countUnrated,
  nextUnrated,
  RatingSchema,
  updateUserPlace,
  UserPlaceNotFoundError,
  type RatingVisibility,
  NOTE_VISIBILITIES,
  type NoteVisibility,
  type SavedPlace,
  type UnratedCursor,
} from "./rating";

export type RatingFormState = { error?: string; saved?: boolean };

const SAVE_FAILED = "저장하지 못했어요. 다시 시도해 주세요.";
const VISITED_TIERS: Tier[] = ["three", "two", "one", "notRecommended"];

const CompanionsField = z.object({
  userIds: z.array(z.uuid()).max(MAX_COMPANIONS),
  guests: z.array(z.string().trim().min(1).max(20)).max(MAX_COMPANIONS),
  showInFeed: z.boolean(),
});

function parseCompanions(raw: FormDataEntryValue | null) {
  if (typeof raw !== "string" || !raw) return null;
  try {
    return CompanionsField.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}
const NOT_SAVED = "저장한 장소가 아니에요.";

export async function saveRating(_prev: RatingFormState, formData: FormData): Promise<RatingFormState> {
  const parsed = RatingSchema.safeParse({
    placeId: formData.get("placeId"),
    tier: formData.get("tier"),
    note: String(formData.get("note") ?? ""),
    noteVisibility: formData.get("noteVisibility") ?? "same",
    visitedOn: formData.get("visitedOn") || null,
    sponsored: formData.get("sponsored") === "on",
    review: String(formData.get("review") ?? ""),
    visibility: formData.get("visibility") ?? "private",
    menus: formData.getAll("menus").map(String).filter(Boolean),
  });
  if (!parsed.success) {
    const tierMissing = parsed.error.issues.some((i) => i.path[0] === "tier");
    return { error: tierMissing ? "등급을 골라 주세요." : (parsed.error.issues[0]?.message ?? SAVE_FAILED) };
  }

  const { supabase, userId } = await requireUser();
  const { placeId, ...rating } = parsed.data;
  const result = await runUpdate(() => updateUserPlace(supabase, userId, placeId, rating));
  if (result) return { error: result };
  // 첫 숟가락 시트에서 고른 값 — 앞으로 저장하는 곳의 기본값으로도 (164)
  if (formData.get("makeDefault") === "1" && VISITED_TIERS.includes(rating.tier)) await rememberDefault(supabase, rating.visibility);

  // 함께 간 사람 — 다녀온 등급일 때만 맞춘다. 남이 만든 방문은 '피드에 보이기'만
  const companions = parseCompanions(formData.get("companions"));
  if (companions && VISITED_TIERS.includes(rating.tier)) {
    try {
      // 약속 방문을 고르고 들어왔으면 그 방문, 아니면 약속 없는 방문
      const visitId = z.uuid().safeParse(formData.get("companionsVisit")).data ?? null;
      const { invited } = await syncMyVisit(supabase, userId, placeId, rating.visitedOn, companions, { visitId });
      if (invited.length) after(() => notifyVisitTag(userId, invited));
    } catch {
      return { error: "평가는 저장했지만 함께 간 사람을 저장하지 못했어요. 다시 시도해 주세요." };
    }
  }
  const shown = new Set(formData.getAll("visitFeedOn").map(String));
  for (const visitId of formData.getAll("visitFeedIds").map(String).filter((id) => z.uuid().safeParse(id).success)) {
    await supabase.rpc("set_visit_feed", { p_visit: visitId, p_show: shown.has(visitId) });
  }
  // 돌아갈 화면이 새 평가를 보이게 — 이동은 화면이 뒤로가기로 한다
  revalidatePath("/", "layout");
  return { saved: true };
}

const TierInput = z.object({
  placeId: z.uuid(),
  tier: z.enum(TIERS),
  visibility: z.enum(RATING_VISIBILITIES).optional(),
  noteVisibility: z.enum(NOTE_VISIBILITIES).optional(),
  // 첫 숟가락 시트에서 고른 공개 범위를 계정 기본값으로도 (164)
  makeDefault: z.boolean().optional(),
});
type TierOpts = { visibility?: RatingVisibility; noteVisibility?: NoteVisibility; makeDefault?: boolean };

// 빠르게 평가하기 — 등급(과 고른 경우 공개 범위 · 메모 공개 범위)만 바꾼다 (되돌리기는 unrated 로)
export async function setTier(placeId: string, tier: Tier, opts: TierOpts = {}): Promise<{ error?: string }> {
  const error = await applyTier(placeId, tier, opts);
  if (error) return { error };
  // 돌아간 홈 · 리스트의 평가 전 · 등급 숫자가 낡지 않게
  revalidatePath("/", "layout");
  return {};
}

// 가져오기 끝 화면의 바로 숟가락 (163) — 이 화면은 다시 그리지 않는다(가입 직후 화면은 장소가 생기면 홈으로 보내는 확인이 있어서)
export async function rateImported(placeId: string, tier: Tier, opts: TierOpts = {}): Promise<{ error?: string }> {
  const error = await applyTier(placeId, tier, opts);
  if (error) return { error };
  revalidatePath("/home");
  return {};
}

async function applyTier(placeId: string, tier: Tier, opts: TierOpts): Promise<string | null> {
  const parsed = TierInput.safeParse({ placeId, tier, ...opts });
  if (!parsed.success) return SAVE_FAILED;
  const { supabase, userId } = await requireUser();
  const { placeId: id, tier: t, visibility, noteVisibility, makeDefault } = parsed.data;
  const error = await runUpdate(() => updateUserPlace(supabase, userId, id, { tier: t, visibility, noteVisibility }));
  if (error) return error;
  if (makeDefault && visibility && VISITED_TIERS.includes(t)) await rememberDefault(supabase, visibility);
  return null;
}

// 평가는 이미 저장됐으니 기본값 저장 실패는 다음 평가 때 다시 묻는 것으로 끝난다
async function rememberDefault(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, visibility: RatingVisibility) {
  const { error } = await supabase.rpc("set_default_visibility", { p_vis: visibility });
  if (error) console.warn("[rating] 첫 평가 기본 공개 범위 저장 실패: code=%s", error.code);
}

const Cursor = z.object({ savedAt: z.iso.datetime({ offset: true }), placeId: z.uuid() }).nullable();

export async function loadNextUnrated(after: UnratedCursor | null): Promise<{ place: (SavedPlace & { cursor: UnratedCursor }) | null; remaining: number }> {
  const cursor = Cursor.parse(after);
  const { supabase, userId } = await requireUser();
  const [place, remaining] = await Promise.all([nextUnrated(supabase, userId, cursor), countUnrated(supabase, userId)]);
  return { place, remaining };
}

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect(SIGNED_OUT_HOME);
  return { supabase, userId };
}

async function runUpdate(update: () => Promise<void>): Promise<string | null> {
  try {
    await update();
    return null;
  } catch (error) {
    return error instanceof UserPlaceNotFoundError ? NOT_SAVED : SAVE_FAILED;
  }
}

// 평가 삭제 (67-2) — 등급 · 한 줄 평가 · 먹은 메뉴 · 사진을 지우고 내 장소에는 평가 전으로 남긴다 (메모 · 리스트는 그대로)
export async function clearRating(placeId: string): Promise<{ error?: string }> {
  if (!z.uuid().safeParse(placeId).success) return { error: SAVE_FAILED };
  const { supabase, userId } = await requireUser();
  // 평가 먼저 지우고 사진 — 중간에 실패해도 '사진만 사라진 평가'가 남지 않게
  const result = await runUpdate(() => updateUserPlace(supabase, userId, placeId, { tier: "unrated", review: "", menus: [], sponsored: false }));
  if (result) return { error: result };
  const { data: media, error: listError } = await supabase.from("rating_media").select("id, path").eq("user_id", userId).eq("place_id", placeId);
  const rows = (media ?? []) as { id: string; path: string }[];
  if (listError) console.warn("[rating] 사진 목록 실패: code=%s", listError.code);
  if (rows.length) {
    const del = await supabase.from("rating_media").delete().in("id", rows.map((m) => m.id));
    if (del.error) console.warn("[rating] 사진 행 삭제 실패: code=%s", del.error.code);
    else {
      const files = await supabase.storage.from(MEDIA_BUCKET).remove(withThumbPaths(rows.map((m) => m.path)));
      if (files.error) console.warn("[rating] 사진 파일 삭제 실패");
    }
  }
  revalidatePath("/", "layout");
  return {};
}

// 내 평가 공개 범위 한 번에 바꾸기 (68) — 다녀온 등급(3 · 2 · 1숟가락 · 추천 안 함)만. 메모는 따로 정하지 않았으면 평가를 따름
export async function setAllRatingVisibility(visibility: string): Promise<{ error?: string; changed?: number }> {
  const parsed = z.enum(RATING_VISIBILITIES).safeParse(visibility);
  if (!parsed.success) return { error: SAVE_FAILED };
  const { supabase, userId } = await requireUser();
  // updated_at 은 건드리지 않는다 — 피드(updated_at 순)에 수백 곳이 '방금 평가'로 뜨지 않게 · 개수만 받는다(1000행 제한)
  const { count, error } = await supabase
    .from("user_places")
    .update({ visibility: parsed.data }, { count: "exact" })
    .eq("user_id", userId)
    .in("tier", RATED_DB_TIERS)
    .neq("visibility", parsed.data);
  if (error) return { error: SAVE_FAILED };
  // 지금까지를 이 범위로 바꿨으면 앞으로도 이 범위로 (87)
  const def = await supabase.rpc("set_default_visibility", { p_vis: parsed.data });
  if (def.error) console.warn("[rating] 기본 공개 범위 저장 실패: code=%s", def.error.code);
  revalidatePath("/", "layout");
  return { changed: count ?? 0 };
}

// 새로 저장 · 가져오는 곳의 기본 공개 범위 (87) — 이미 저장한 곳은 그대로
export async function setDefaultVisibility(visibility: string): Promise<{ error?: string }> {
  const parsed = z.enum(RATING_VISIBILITIES).safeParse(visibility);
  if (!parsed.success) return { error: SAVE_FAILED };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("set_default_visibility", { p_vis: parsed.data });
  if (error) return { error: SAVE_FAILED };
  // 다시 그리지 않는다 — 설정 화면 칸이 다시 만들어지며 '바꿨어요' 안내가 사라짐 (평가 · 가져오기 화면은 열 때마다 읽음)
  return {};
}

// 가고 싶은 곳을 팔로워에게 보이기 (164, D3) — 본인 줄만 바꾸는 함수. 프로필 탭은 열 때마다 읽음
export async function setWishlistShown(on: boolean): Promise<{ error?: string }> {
  if (typeof on !== "boolean") return { error: SAVE_FAILED };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("set_wishlist_shown", { p_on: on });
  return error ? { error: SAVE_FAILED } : {};
}

// 나만으로 둔 가져온 메모를 평가 공개 범위대로 한 번에 (68-5) — 지도 앱 메모 그대로인 곳만 (DB 함수가 거름). updated_at 그대로
export async function shareImportedMemos(): Promise<{ error?: string; changed?: number }> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.rpc("set_imported_note_visibility", { p_user: userId, p_vis: null, p_places: null });
  if (error) return { error: SAVE_FAILED };
  revalidatePath("/", "layout");
  return { changed: (data as number) ?? 0 };
}
