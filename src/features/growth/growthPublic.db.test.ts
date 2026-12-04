// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hasLocalDb, signUpTestUser, testAdminClient } from "@/test/localSupabase";
import { fillMissingGrowth } from "./publish";

// 프로필 캐릭터 · 레벨 공개 (134) — 서버(서비스 키)만 쓰고, 숨긴 것은 남에게 안 보인다 — `pnpm test:local-db`
describe.skipIf(!hasLocalDb)("growth_public (로컬 DB)", () => {
  it("사용자는 레벨을 쓸 수 없고, 숨기면 남은 못 보고 나는 본다", async () => {
    const a = await signUpTestUser();
    const b = await signUpTestUser();
    const admin = testAdminClient();
    // 사용자가 직접 올리기 — 막힘
    const self = await a.supabase.from("growth_public").insert({ user_id: a.userId, character: "dudu", stage: 5, level: 30 });
    expect(self.error).not.toBeNull();
    // 서버가 씀
    expect((await admin.from("growth_public").insert({ user_id: a.userId, character: "dudu", stage: 2, level: 8 })).error).toBeNull();
    expect((await b.supabase.from("growth_public").select("level").eq("user_id", a.userId)).data).toEqual([{ level: 8 }]);
    // 고쳐 올리기 — 막힘(행은 그대로)
    await a.supabase.from("growth_public").update({ level: 30 }).eq("user_id", a.userId);
    expect((await admin.from("growth_public").select("level").eq("user_id", a.userId).single()).data?.level).toBe(8);
    // 숨기면 남은 못 봄, 나는 봄
    await admin.from("growth_public").update({ shown: false }).eq("user_id", a.userId);
    expect((await b.supabase.from("growth_public").select("level").eq("user_id", a.userId)).data).toEqual([]);
    expect((await a.supabase.from("growth_public").select("shown").eq("user_id", a.userId)).data).toEqual([{ shown: false }]);
  }, 30_000);

  // 다른 사람 프로필 캐릭터 (136) — 줄이 없는 사람은 기본 캐릭터로 채우고, 숨긴 줄은 그대로 · 아무 사람 계산은 서버만
  it("줄 없는 사람은 채우고, 숨긴 사람은 그대로, growth_of 는 사용자가 못 부름", async () => {
    const a = await signUpTestUser();
    const hidden = await signUpTestUser();
    const admin = testAdminClient();
    expect((await a.supabase.rpc("growth_of", { p_user: hidden.userId })).error).not.toBeNull();
    expect((await a.supabase.rpc("my_growth").single()).error).toBeNull();
    await admin.from("growth_public").insert({ user_id: hidden.userId, character: "dudu", stage: 1, level: 1, shown: false });
    const filled = await fillMissingGrowth([a.userId, hidden.userId]);
    expect([...filled.keys()]).toEqual([a.userId]);
    expect((await admin.from("growth_public").select("character, level, shown").eq("user_id", a.userId).single()).data).toEqual({ character: "sangu", level: 1, shown: true });
    expect((await admin.from("growth_public").select("shown").eq("user_id", hidden.userId).single()).data?.shown).toBe(false);
  }, 30_000);
});
