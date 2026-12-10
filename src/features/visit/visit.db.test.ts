// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hasLocalDb, runId, signUpTestUser, testAdminClient } from "@/test/localSupabase";
import { syncMyVisit } from "./visit";

// 같은 가게 방문을 약속마다 따로 (180, 177 결정 Q10) `pnpm test:local-db`
describe.skipIf(!hasLocalDb)("방문은 약속마다 (로컬 DB)", () => {
  it("단골집을 다른 약속으로 또 가면 새 방문 · 같은 약속은 하나 · 평가 화면은 약속 없는 방문만 고침", async () => {
    const me = await signUpTestUser();
    const friend = await signUpTestUser();
    const admin = testAdminClient();
    const { data: place } = await admin.from("places").insert({ source: "kakao", source_place_id: `v180-${runId}`, name: "단골집", lat: 37.5, lng: 127, cuisine: "korean" }).select("id").single();
    const placeId = place!.id as string;
    await me.supabase.from("user_places").insert({ user_id: me.userId, place_id: placeId });
    const { data: meetups } = await admin.from("meetups").insert([1, 2].map(() => ({ host_id: me.userId, purpose: "meal", status: "done" }))).select("id");
    const [m1, m2] = (meetups ?? []).map((m) => m.id as string);
    const people = (ids: string[]) => ({ userIds: ids, guests: [], showInFeed: true });
    const rows = async () =>
      ((await admin.from("visits").select("id, visited_on, meetup_id, meetup_seq").eq("created_by", me.userId).order("created_at")).data ?? []) as { id: string; visited_on: string; meetup_id: string | null; meetup_seq: number | null }[];

    // 약속 없이 남긴 방문 (평가 화면)
    await syncMyVisit(me.supabase, me.userId, placeId, "2026-11-21", people([friend.userId]));
    // 두 약속으로 다시 감 — 약속마다 새 방문 · 그 약속 날짜 · 같은 친구에게도 새 요청
    const first = await syncMyVisit(me.supabase, me.userId, placeId, "2026-12-01", people([friend.userId]), { meetupId: m1, meetupSeq: 1 });
    const second = await syncMyVisit(me.supabase, me.userId, placeId, "2026-12-08", people([]), { meetupId: m2, meetupSeq: 1 });
    expect(first.invited).toEqual([friend.userId]);
    expect(second.visitId).not.toBeNull(); // 혼자 간 약속 방문도 남김
    expect((await rows()).map((r) => [r.visited_on, r.meetup_id])).toEqual([
      ["2026-11-21", null],
      ["2026-12-01", m1],
      ["2026-12-08", m2],
    ]);

    // 같은 약속에서 같은 가게를 다시 기록하면 그 방문에 더함
    await syncMyVisit(me.supabase, me.userId, placeId, "2026-12-01", people([friend.userId]), { meetupId: m1, meetupSeq: 2 });
    expect((await rows()).length).toBe(3);

    // 평가 화면 저장 — 약속 없는 방문의 날짜만 따르고, 약속 방문 날짜는 그대로
    await syncMyVisit(me.supabase, me.userId, placeId, "2026-11-30", people([friend.userId]));
    // 약속 화면에서 고른 약속 방문을 평가 화면에서 고침 — 날짜는 그대로
    await syncMyVisit(me.supabase, me.userId, placeId, "2026-11-30", people([]), { visitId: first.visitId });
    expect((await rows()).map((r) => r.visited_on)).toEqual(["2026-11-30", "2026-12-01", "2026-12-08"]);
    const { count } = await admin.from("visit_members").select("id", { count: "exact", head: true }).eq("visit_id", first.visitId!).eq("user_id", friend.userId);
    expect(count).toBe(0);

    // 약속 없는 방문은 사람을 다 빼면 지움 (지금 동작 그대로)
    await syncMyVisit(me.supabase, me.userId, placeId, "2026-11-30", people([]));
    expect((await rows()).map((r) => r.meetup_id)).toEqual([m1, m2]);

    await admin.from("meetups").delete().in("id", [m1, m2]);
    await admin.auth.admin.deleteUser(me.userId);
    await admin.auth.admin.deleteUser(friend.userId);
    await admin.from("places").delete().eq("id", placeId);
  });
});
