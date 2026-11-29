// @vitest-environment node
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { hasLocalDb, localKey, localUrl, runId, signUpTestUser, testAdminClient } from "@/test/localSupabase";

// 보안 · 공개 범위 (98, 전체 QA 97) — `pnpm test:local-db`
describe.skipIf(!hasLocalDb)("보안 98 (로컬 DB)", () => {
  it("공유 리스트는 볼 수 있는 등급만, 리스트 표는 주인만, 신고 · 사진 경로 · 약속 토큰", async () => {
    const owner = await signUpTestUser();
    const other = await signUpTestUser();
    const anon = createClient(localUrl!, localKey!, { auth: { persistSession: false } });
    const admin = testAdminClient();
    const { data: places } = await admin
      .from("places")
      .insert([0, 1].map((i) => ({ source: "naver", source_place_id: `sec98-${runId}-${owner.userId.slice(0, 8)}-${i}`, name: `가게${i}`, lat: 37.5, lng: 127, cuisine: "korean" })))
      .select("id");
    const [pub, priv] = places!.map((p) => p.id as string);
    await owner.supabase.from("user_places").insert([
      { user_id: owner.userId, place_id: pub, tier: "three", visibility: "public" },
      { user_id: owner.userId, place_id: priv, tier: "one", visibility: "private" },
    ]);
    const { data: list } = await owner.supabase.from("lists").insert({ owner_id: owner.userId, name: "공개 리스트", visibility: "public" }).select("id").single();
    await owner.supabase.from("list_items").insert([pub, priv].map((place_id) => ({ list_id: list!.id, place_id })));
    await admin.from("lists").update({ source: "naver", source_list_id: "a".repeat(32) }).eq("id", list!.id);

    // R02 — 나만 등급은 null
    const { data: rows } = await anon.rpc("public_list", { p_list_id: list!.id });
    const tiers = Object.fromEntries((rows as { place_id: string; tier: string | null }[]).map((r) => [r.place_id, r.tier]));
    expect(tiers[pub]).toBe("three");
    expect(tiers[priv]).toBeNull();
    // R03 — 남은 리스트 표를 직접 못 읽음(원본 id 포함), 주인은 읽음
    expect((await anon.from("lists").select("source_list_id").eq("id", list!.id)).data ?? []).toHaveLength(0);
    expect((await other.supabase.from("lists").select("source_list_id").eq("id", list!.id)).data ?? []).toHaveLength(0);
    expect((await owner.supabase.from("lists").select("source_list_id").eq("id", list!.id).single()).data?.source_list_id).toHaveLength(32);
    // R11 — 볼 수 없는 평가는 신고 못 함
    expect((await other.supabase.from("reports").insert({ reporter_id: other.userId, target_user: owner.userId, target_place: priv, reason: "fake" })).error).not.toBeNull();
    // R13 — 남의 폴더 경로로 사진 못 넣음
    expect((await other.supabase.from("rating_media").insert({ user_id: other.userId, place_id: pub, path: `${owner.userId}/${pub}/x.jpg`, kind: "image" })).error).not.toBeNull();
    // R15 — 약속 표에서 토큰 칸은 못 읽음
    const { data: m } = await owner.supabase.from("meetups").insert({ host_id: owner.userId, purpose: "meal" }).select("id").single();
    expect((await owner.supabase.from("meetups").select("invite_token").eq("id", m!.id)).error).not.toBeNull();
    // R04 — 협찬 평가는 협찬으로 돌려주고 공유 리스트 등급에서는 빠진다
    await owner.supabase.from("user_places").update({ sponsored: true }).eq("user_id", owner.userId).eq("place_id", pub);
    expect(((await owner.supabase.rpc("rating_detail", { p_owner: owner.userId, p_place: pub })).data?.[0] as { sponsored: boolean }).sponsored).toBe(true);
    const after = (await anon.rpc("public_list", { p_list_id: list!.id })).data as { place_id: string; tier: string | null }[];
    expect(after.find((r) => r.place_id === pub)?.tier).toBeNull();
    // R09 — 닉네임 글자 규칙
    expect((await owner.supabase.from("profiles").update({ nickname: "먹킷 운영자" }).eq("id", owner.userId)).error).not.toBeNull();
  }, 30_000);
});
