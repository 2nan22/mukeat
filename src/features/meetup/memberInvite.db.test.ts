// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hasLocalDb, signUpTestUser } from "@/test/localSupabase";

// 친구 초대는 약속에 들어간 사람 누구나 (110) — `pnpm test:local-db`
describe.skipIf(!hasLocalDb)("참여자 초대 (로컬 DB)", () => {
  it("참여자도 초대 링크를 받고 친구를 초대한다, 들어오지 않은 사람은 못 한다", async () => {
    const host = await signUpTestUser();
    const member = await signUpTestUser();
    const friend = await signUpTestUser();
    const stranger = await signUpTestUser();
    const { data: m } = await host.supabase.from("meetups").insert({ host_id: host.userId, purpose: "meal" }).select("id").single();
    const id = m!.id as string;
    const token = ((await host.supabase.rpc("meetup_status", { p_meetup: id })).data?.[0] as { invite_token: string }).invite_token;
    expect((await member.supabase.rpc("join_meetup", { p_token: token })).error).toBeNull();

    const st = (await member.supabase.rpc("meetup_status", { p_meetup: id })).data?.[0] as { invite_token: string | null };
    expect(st.invite_token).toBe(token);
    expect((await member.supabase.rpc("invite_to_meetup", { p_meetup: id, p_user: friend.userId })).error).toBeNull();
    expect((await stranger.supabase.rpc("invite_to_meetup", { p_meetup: id, p_user: friend.userId })).error?.code).toBe("42501");
  }, 30_000);
});
