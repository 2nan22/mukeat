"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { CUISINES, type Cuisine } from "@/domain/cuisine";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { parseRefCookie, REF_COOKIE } from "@/features/auth/referrer";
import { getOnboardingPeople, senderIdOf } from "@/features/people/onboardingPeople";
import type { SuggestedPerson } from "@/features/people/peopleReason";
import { getMyDefaultVisibility } from "@/features/profile/flags";
import { countUnrated, type RatingVisibility } from "@/features/rating/rating";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// 가져오기 끝 화면의 '다녀온 곳이 있나요?' 한 줄
export type RatePick = { placeId: string; name: string; cuisine: Cuisine; categoryName: string; address: string; kind: string | null };
export type ImportFollowUps = { me: string; picks: RatePick[]; unrated: number; defaultVisibility: RatingVisibility | null; people: SuggestedPerson[] | null };

type PickRow = { place_id: string; name: string; cuisine: string; category_name: string; address: string; food_kind: string | null };
// 한 번에 가져올 수 있는 리스트가 여러 개라 넉넉히 — 함수가 내 평가 전 장소만 거른다
const Input = z.object({ placeIds: z.array(z.uuid()).max(5000), withPeople: z.boolean() });

// 가져오기가 끝난 뒤 한 번 (163) — 평가 전 3곳 · 남은 평가 전 수 · 기본 공개 범위(164 첫 시트) · 팔로우할 사람(가입 직후만)
export async function loadImportFollowUps(placeIds: string[], withPeople: boolean): Promise<ImportFollowUps | { error: string }> {
  const parsed = Input.safeParse({ placeIds, withPeople });
  if (!parsed.success) return { error: "불러오지 못했어요." };
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  try {
    const ref = parseRefCookie((await cookies()).get(REF_COOKIE)?.value);
    const [picks, unrated, defaultVisibility, people] = await Promise.all([
      parsed.data.placeIds.length ? supabase.rpc("onboarding_rate_picks", { p_places: parsed.data.placeIds, p_limit: 3 }) : Promise.resolve({ data: [], error: null }),
      countUnrated(supabase, me),
      getMyDefaultVisibility(supabase),
      parsed.data.withPeople ? senderIdOf(supabase, me, ref).then((id) => getOnboardingPeople(supabase, id)) : Promise.resolve(null),
    ]);
    if (picks.error) throw new Error(`평가 전 고르기 실패: ${picks.error.code}`);
    return {
      me,
      picks: (picks.data as PickRow[]).map((r) => ({
        placeId: r.place_id,
        name: r.name,
        cuisine: (CUISINES as readonly string[]).includes(r.cuisine) ? (r.cuisine as Cuisine) : "other",
        categoryName: r.category_name,
        address: r.address,
        kind: r.food_kind,
      })),
      unrated,
      defaultVisibility,
      people,
    };
  } catch (error) {
    console.warn("[import] 끝 화면 조회 실패: %s", error instanceof Error ? error.message : "unknown");
    return { error: "불러오지 못했어요." };
  }
}
