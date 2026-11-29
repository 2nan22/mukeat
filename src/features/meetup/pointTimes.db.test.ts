// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hasLocalDb, signUpTestUser, testAdminClient } from "@/test/localSupabase";

// 코스 기준 시간 (113) — 만날 곳 좌표까지 각자 시간, 참여자만 · 위치 값은 안 돌려줌 — `pnpm test:local-db`
describe.skipIf(!hasLocalDb)("코스 기준 시간 (로컬 DB)", () => {
  it("참여자는 사람별 시간을 받고, 들어오지 않은 사람은 못 받는다", async () => {
    const host = await signUpTestUser();
    const stranger = await signUpTestUser();
    const admin = testAdminClient();
    const { data: m } = await host.supabase.from("meetups").insert({ host_id: host.userId, purpose: "meal" }).select("id").single();
    const id = m!.id as string;
    await admin.from("meetup_points").insert({ meetup_id: id, user_id: host.userId, kind: "origin", label: "성수역", lat: 37.5446, lng: 127.0559 });

    const { data, error } = await host.supabase.rpc("meetup_point_times", { p_meetup: id, p_lat: 37.566, p_lng: 126.982 });
    expect(error).toBeNull();
    const row = data![0] as { people: Array<Record<string, unknown>>; max_minutes: number };
    expect(row.people).toHaveLength(1);
    expect(row.people[0].isMe).toBe(true);
    expect(row.people[0].minutes).toBeGreaterThan(0);
    expect(row.people[0]).not.toHaveProperty("lat");
    expect(row.max_minutes).toBe(row.people[0].minutes);

    expect((await stranger.supabase.rpc("meetup_point_times", { p_meetup: id, p_lat: 37.566, p_lng: 126.982 })).error?.code).toBe("42501");
    expect((await host.supabase.rpc("meetup_point_transit_needs", { p_meetup: id, p_lat: 37.566, p_lng: 126.982 })).error).not.toBeNull();
  }, 30_000);
});
