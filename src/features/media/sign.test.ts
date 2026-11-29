import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { signMedia, thumbPathOf, withThumbPaths } from "./sign";

function fake(sub: string | null, exists: Set<string>) {
  const createSignedUrls = vi.fn(async (paths: string[]) => ({
    data: paths.map((path) => ({ path, signedUrl: exists.has(path) ? `signed:${path}:${Math.random()}` : "", error: exists.has(path) ? null : "not found" })),
    error: null,
  }));
  const client = { auth: { getClaims: async () => ({ data: sub ? { claims: { sub } } : null }) }, storage: { from: () => ({ createSignedUrls }) } };
  return { client: client as unknown as SupabaseClient, createSignedUrls };
}

describe("작은 사진 경로", () => {
  it("jpg 원본 옆 .t.jpg, 영상과 작은 사진 자신은 없음", () => {
    expect(thumbPathOf("u/p/a.jpg")).toBe("u/p/a.t.jpg");
    expect(thumbPathOf("u/p/a.mp4")).toBeNull();
    expect(thumbPathOf("u/p/a.t.jpg")).toBeNull();
    expect(withThumbPaths(["u/p/a.jpg", "u/p/b.mov"])).toEqual(["u/p/a.jpg", "u/p/a.t.jpg", "u/p/b.mov"]);
  });
});

describe("signMedia", () => {
  it("작은 사진이 있으면 그 주소, 없으면 원본 주소", async () => {
    const { client } = fake(null, new Set(["u/p/a.jpg", "u/p/a.t.jpg", "u/p/old.jpg"]));
    const got = await signMedia(client, ["u/p/a.jpg", "u/p/old.jpg", "u/p/hidden.jpg"]);
    expect(got.get("u/p/a.jpg")?.thumb).toContain("a.t.jpg");
    expect(got.get("u/p/old.jpg")?.thumb).toBe(got.get("u/p/old.jpg")?.url);
    expect(got.has("u/p/hidden.jpg")).toBe(false);
  });

  it("로그인한 같은 사람에게는 45분 동안 같은 주소, 다른 사람과 비로그인은 따로", async () => {
    const files = new Set(["u/p/c.jpg"]);
    const me = fake("viewer-1", files);
    const first = await signMedia(me.client, ["u/p/c.jpg"], 1_000);
    const again = await signMedia(me.client, ["u/p/c.jpg"], 1_000 + 44 * 60_000);
    expect(again.get("u/p/c.jpg")?.url).toBe(first.get("u/p/c.jpg")?.url);
    expect(me.createSignedUrls).toHaveBeenCalledTimes(1);
    const later = await signMedia(me.client, ["u/p/c.jpg"], 1_000 + 46 * 60_000);
    expect(later.get("u/p/c.jpg")?.url).not.toBe(first.get("u/p/c.jpg")?.url);

    const other = fake("viewer-2", new Set());
    expect((await signMedia(other.client, ["u/p/c.jpg"], 2_000)).size).toBe(0);
    const anon = fake(null, files);
    await signMedia(anon.client, ["u/p/c.jpg"], 3_000);
    await signMedia(anon.client, ["u/p/c.jpg"], 3_001);
    expect(anon.createSignedUrls).toHaveBeenCalledTimes(2);
  });
});
