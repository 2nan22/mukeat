// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hasLocalDb, signUpTestUser } from "@/test/localSupabase";
import { getPerson } from "@/features/social/social";
import { getBlockedIds, getMyBlocks } from "./safety";

// 로컬 Supabase 에 실제로 쓴다 — `pnpm test:local-db` 로만 돈다 (103, 전체 QA 97 R08)
describe.skipIf(!hasLocalDb)("차단당한 쪽은 누가 차단했는지 알 수 없다 (로컬 DB)", () => {
  it("차단 목록 · 차단 여부 함수로 알아낼 수 없고, 프로필은 없는 계정처럼 보인다", async () => {
    const a = await signUpTestUser();
    const b = await signUpTestUser();
    const c = await signUpTestUser();
    const blocked = await a.supabase.from("blocks").insert({ blocker_id: a.userId, blocked_id: b.userId });
    expect(blocked.error).toBeNull();

    // 차단당한 B
    expect((await getBlockedIds(b.supabase)).size).toBe(0);
    expect((await b.supabase.from("blocks").select("blocker_id")).data).toEqual([]);
    expect((await b.supabase.rpc("is_blocked", { p_a: b.userId, p_b: a.userId })).error).not.toBeNull();
    expect((await b.supabase.rpc("block_ids")).error).not.toBeNull();
    expect(await getPerson(b.supabase, a.userId)).toBeNull();
    expect(await getPerson(b.supabase, c.userId)).not.toBeNull();
    // 여전히 서로 막힘 — 팔로우 불가
    expect((await b.supabase.from("follows").insert({ follower_id: b.userId, followee_id: a.userId })).error).not.toBeNull();

    // 차단한 A 는 자기가 차단한 사람을 본다 (설정 목록 · 해제)
    expect([...(await getBlockedIds(a.supabase))]).toEqual([b.userId]);
    expect((await getMyBlocks(a.supabase, a.userId)).map((p) => p.id)).toEqual([b.userId]);
    expect(await getPerson(a.supabase, b.userId)).not.toBeNull();

    // 상관없는 C 와 비로그인은 둘 다 본다
    expect(await getPerson(c.supabase, a.userId)).not.toBeNull();
    expect((await getBlockedIds(c.supabase)).size).toBe(0);

    // 해제하면 다시 보인다
    await a.supabase.from("blocks").delete().eq("blocker_id", a.userId).eq("blocked_id", b.userId);
    expect(await getPerson(b.supabase, a.userId)).not.toBeNull();
  }, 30_000);
});
