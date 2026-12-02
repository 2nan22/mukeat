// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hasLocalDb, signUpTestUser, testAdminClient } from "@/test/localSupabase";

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
});
