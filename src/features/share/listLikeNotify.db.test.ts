import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { signUpTestUser } from "@/test/localSupabase";

const sendNotification = vi.fn(async () => ({ statusCode: 201 }));
vi.mock("web-push", () => ({ default: { setVapidDetails: vi.fn(), sendNotification: (...a: unknown[]) => sendNotification(...(a as [])) } }));

// 리스트 좋아요 푸시 (174) — 받는 사람 · 문구 · 같은 리스트 30분에 한 번 · 끈 사람 · 풀린 좋아요 (`pnpm test:local-db`)
const url = process.env.SUPABASE_TEST_URL;
const secret = process.env.SUPABASE_TEST_SECRET_KEY;
const admin = url && secret ? createClient(url, secret, { auth: { persistSession: false } }) : null;

type Sent = { to: string; title: string; body: string; url: string; tag: string };
function sent(): Sent[] {
  return sendNotification.mock.calls.map((c) => {
    const [sub, payload] = c as unknown as [{ endpoint: string }, string];
    return { to: sub.endpoint, ...JSON.parse(payload) };
  });
}

describe.skipIf(!admin)("notifyListLike", () => {
  // 0: 리스트 주인 · 1, 2: 좋아요 누름
  const users: { id: string; name: string; endpoint: string }[] = [];
  let listId = "";
  const LIST = `시험리스트-${Math.random().toString(36).slice(2, 6)}`;

  beforeAll(async () => {
    Object.assign(process.env, {
      NEXT_PUBLIC_SUPABASE_URL: url,
      SUPABASE_SECRET_KEY: secret,
      NEXT_PUBLIC_VAPID_PUBLIC_KEY: "test-public",
      VAPID_PRIVATE_KEY: "test-private",
      VAPID_SUBJECT: "mailto:test@test.local",
    });
    for (let i = 0; i < 3; i++) {
      const { userId } = await signUpTestUser();
      const { data } = await admin!.from("profiles").select("nickname").eq("id", userId).single();
      const endpoint = `https://push.example/${userId}`;
      await admin!.from("push_subscriptions").insert({ user_id: userId, endpoint, p256dh: "k", auth: "a" });
      users.push({ id: userId, name: data!.nickname as string, endpoint });
    }
    const { data: list } = await admin!.from("lists").insert({ owner_id: users[0].id, name: LIST, visibility: "public" }).select("id").single();
    listId = list!.id as string;
  });

  afterAll(async () => {
    for (const u of users) await admin!.auth.admin.deleteUser(u.id);
  });

  beforeEach(() => sendNotification.mockClear());

  // 서비스 키로 반응을 넣으면 알림함 트리거가 그대로 돈다
  const react = (i: number, kind: "like" | "dislike" | null) =>
    kind ? admin!.from("list_reactions").upsert({ user_id: users[i].id, list_id: listId, kind, created_at: new Date().toISOString() }) : admin!.from("list_reactions").delete().eq("user_id", users[i].id).eq("list_id", listId);

  it("주인에게 '새 좋아요' · 본문은 사람만 · 리스트 이름은 싣지 않음", async () => {
    const { notifyListLike } = await import("./listLikeNotify");
    await react(1, "like");
    await notifyListLike(users[1].id, listId);
    expect(sent()).toHaveLength(1);
    expect(sent()[0]).toMatchObject({ to: users[0].endpoint, title: "새 좋아요", body: `${users[1].name}님이 내 리스트를 좋아해요`, url: `/lists/${listId}?likers=1`, tag: `list-likes-${listId}` });
    expect(JSON.stringify(sent())).not.toContain(LIST);
  });

  it("같은 리스트는 30분 안에 다시 안 보냄 · 취소 뒤 다시 눌러도 한 번", async () => {
    const { notifyListLike } = await import("./listLikeNotify");
    await react(2, "like");
    await notifyListLike(users[2].id, listId);
    await react(1, null);
    await react(1, "like");
    await notifyListLike(users[1].id, listId);
    expect(sent()).toHaveLength(0);
    const { count } = await admin!.from("notifications").select("id", { count: "exact", head: true }).eq("kind", "list_like").eq("list_id", listId);
    expect(count).toBe(2);
  });

  it("'외 N명'에 차단한 사이의 좋아요는 세지 않음", async () => {
    const { notifyListLike } = await import("./listLikeNotify");
    const { data: other } = await admin!.from("lists").insert({ owner_id: users[0].id, name: `${LIST}-2`, visibility: "public" }).select("id").single();
    const otherId = other!.id as string;
    // 차단 전에 남은 줄 — 서비스 키로 넣어 차단 트리거가 지운 뒤에도 남은 경우까지 본다
    await admin!.from("blocks").insert({ blocker_id: users[0].id, blocked_id: users[1].id });
    await admin!.from("list_reactions").insert({ user_id: users[1].id, list_id: otherId, kind: "like" });
    await admin!.from("list_reactions").insert({ user_id: users[2].id, list_id: otherId, kind: "like" });
    await notifyListLike(users[2].id, otherId);
    await admin!.from("blocks").delete().eq("blocker_id", users[0].id).eq("blocked_id", users[1].id);
    expect(sent()).toHaveLength(1);
    expect(sent()[0].body).toBe(`${users[2].name}님이 내 리스트를 좋아해요`);
  });

  it("별로예요는 알림함 줄이 생기지 않음", async () => {
    await react(2, "dislike");
    await react(2, null);
    await react(1, "dislike");
    const { data } = await admin!.from("notifications").select("actor_id").eq("kind", "list_like").eq("list_id", listId);
    expect((data ?? []).length).toBe(2);
  });
});
