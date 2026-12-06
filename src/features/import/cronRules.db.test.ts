// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hasLocalDb, runId, signUpTestUser, testAdminClient } from "@/test/localSupabase";
import { addPlaces, createList, updateList } from "@/features/lists/lists";

// 새벽 작업과 둘러보기 규칙 — 로컬 Supabase 에 실제로 쓴다 (`pnpm test:local-db`, 전체 QA 97 R38)
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const HOUR = 3600_000;
const DAY = 24 * HOUR;

describe.skipIf(!hasLocalDb)("새벽 작업 규칙 (로컬 DB)", () => {
  it("새로 고침 대상 — 6시간 안에 읽은 것, 5번 실패한 것, 볼 수 없게 된 지 7일 안 된 것은 뺀다", async () => {
    const admin = testAdminClient();
    const me = await signUpTestUser();
    const row = (id: string, more: Record<string, unknown>) => ({ user_id: me.userId, source: "naver", source_list_id: `due-${runId}-${id}`, mode: "plain", fail_count: 0, status: "ok", ...more });
    const ins = await admin.from("import_sources").insert([
      row("new", { last_synced_at: null }),
      // 오래된 순으로 500줄까지라, 로컬에 쌓인 원본보다 앞서도록 아주 오래전으로
      row("old", { last_synced_at: ago(400 * DAY) }),
      row("just", { last_synced_at: ago(1 * HOUR) }),
      row("failed", { last_synced_at: ago(3 * DAY), fail_count: 5 }),
      row("gone-recent", { last_synced_at: ago(2 * DAY), status: "unavailable" }),
      row("gone-old", { last_synced_at: ago(401 * DAY), status: "unavailable" }),
    ]);
    expect(ins.error).toBeNull();
    try {
      const due = await admin.rpc("import_sources_due", { p_limit: 500 });
      const mine = ((due.data ?? []) as { user_id: string; source_list_id: string }[]).filter((r) => r.user_id === me.userId).map((r) => r.source_list_id.split("-").slice(2).join("-"));
      expect(mine.sort()).toEqual(["gone-old", "new", "old"]);
      // 사용자 키로는 못 부른다
      expect((await me.supabase.rpc("import_sources_due", { p_limit: 5 })).error).not.toBeNull();
    } finally {
      await admin.from("import_sources").delete().eq("user_id", me.userId);
    }
  }, 30_000);

  it("알림 정리 — 90일 지난 알림만 지운다", async () => {
    const admin = testAdminClient();
    const me = await signUpTestUser();
    const actor = await signUpTestUser();
    const actor2 = await signUpTestUser();
    const ins = await admin
      .from("notifications")
      .insert([
        { user_id: me.userId, actor_id: actor.userId, kind: "follow", created_at: ago(91 * DAY) },
        { user_id: me.userId, actor_id: actor2.userId, kind: "follow", created_at: ago(89 * DAY) },
      ])
      .select("id, created_at");
    expect(ins.error).toBeNull();
    expect((await me.supabase.rpc("cleanup_notifications")).error).not.toBeNull();
    expect((await admin.rpc("cleanup_notifications")).error).toBeNull();
    const left = await admin.from("notifications").select("created_at").eq("user_id", me.userId);
    expect(left.data).toHaveLength(1);
    expect(Date.now() - new Date(left.data![0].created_at as string).getTime()).toBeLessThan(90 * DAY);
  }, 30_000);

  it("많이 저장된 리스트 — 공개 리스트만, 내 것과 차단한 사이의 것은 빠진다", async () => {
    const admin = testAdminClient();
    const owner = await signUpTestUser();
    const fan = await signUpTestUser();
    const viewer = await signUpTestUser();
    const blocked = await signUpTestUser();
    const place = await admin.from("places").insert({ source: "naver", source_place_id: `pop-${runId}`, name: "인기 가게", lat: 37.5, lng: 127, cuisine: "korean" }).select("id").single();
    const open = await createList(owner.supabase, owner.userId, { name: `공개 ${runId}`, description: "" });
    const hidden = await createList(owner.supabase, owner.userId, { name: `비공개 ${runId}`, description: "" });
    await addPlaces(owner.supabase, owner.userId, open, [place.data!.id as string]);
    await addPlaces(owner.supabase, owner.userId, hidden, [place.data!.id as string]);
    await updateList(owner.supabase, owner.userId, open, { visibility: "public" });
    // 저장 수로 앞쪽에 오게 — 최근 30일 저장 3건
    for (const u of [fan, viewer, blocked]) expect((await u.supabase.from("saved_lists").insert({ user_id: u.userId, list_id: open })).error).toBeNull();
    await owner.supabase.from("blocks").insert({ blocker_id: owner.userId, blocked_id: blocked.userId });
    try {
      const ids = async (c: typeof viewer.supabase) => (((await c.rpc("popular_public_lists", { p_limit: 40, p_offset: 0 })).data ?? []) as { id: string; saves: number }[]).map((r) => r.id);
      const seen = await ids(viewer.supabase);
      expect(seen).toContain(open);
      expect(seen).not.toContain(hidden);
      expect(await ids(owner.supabase)).not.toContain(open);
      expect(await ids(blocked.supabase)).not.toContain(open);
    } finally {
      await admin.from("lists").delete().in("id", [open, hidden]);
    }
  }, 30_000);
});
