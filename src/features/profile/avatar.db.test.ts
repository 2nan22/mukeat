// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hasLocalDb, signUpTestUser, testAdminClient } from "@/test/localSupabase";

// 프로필 사진 저장소 · 경로 제약 (139 · 144) · 서버만 쓰기 (153, 3차 QA T04) — `pnpm test:local-db` 로만 돈다
const BUCKET = "avatars";
const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });

describe.skipIf(!hasLocalDb)("프로필 사진 (로컬)", () => {
  it("사용자 키로는 올리지 못하고, 서버가 올린 내 사진은 내가 지운다 · 남의 것은 못 지운다", async () => {
    const owner = await signUpTestUser();
    const other = await signUpTestUser();
    const path = `${owner.userId}/a.jpg`;
    expect((await owner.supabase.storage.from(BUCKET).upload(`${owner.userId}/self.jpg`, jpeg, { contentType: "image/jpeg" })).error).not.toBeNull();
    expect((await testAdminClient().storage.from(BUCKET).upload(path, jpeg, { contentType: "image/jpeg" })).error).toBeNull();
    expect((await other.supabase.storage.from(BUCKET).remove([path])).data).toEqual([]);
    expect((await owner.supabase.storage.from(BUCKET).remove([path])).data).toHaveLength(1);
  });

  it("avatar_url · photo_path 는 사용자 키로 못 쓰고, 서버가 써도 내 폴더 사진 경로만", async () => {
    const owner = await signUpTestUser();
    const other = await signUpTestUser();
    const admin = testAdminClient();
    expect((await owner.supabase.from("profiles").update({ avatar_url: `${owner.userId}/a.jpg` }).eq("id", owner.userId)).error?.code).toBe("42501");
    expect((await owner.supabase.from("profiles").update({ photo_path: `${owner.userId}/a.jpg` }).eq("id", owner.userId)).error?.code).toBe("42501");
    const set = (v: string) => admin.from("profiles").update({ avatar_url: v }).eq("id", owner.userId);
    expect((await set(`${owner.userId}/a.jpg`)).error).toBeNull();
    expect((await set("https://tracker.example/p.gif")).error).not.toBeNull();
    expect((await set(`${other.userId}/a.jpg`)).error).not.toBeNull();
    expect((await set(`${owner.userId}/../x.jpg`)).error).not.toBeNull();
  });

  it("남겨 둔 사진 경로(photo_path)는 본인만 읽는다 (144)", async () => {
    const owner = await signUpTestUser();
    const other = await signUpTestUser();
    const path = `${owner.userId}/kept.jpg`;
    expect((await testAdminClient().from("profiles").update({ photo_path: path, avatar_url: null }).eq("id", owner.userId)).error).toBeNull();
    expect((await owner.supabase.rpc("my_photo_path")).data).toBe(path);
    expect((await other.supabase.rpc("my_photo_path")).data).toBeNull();
    expect((await other.supabase.from("profiles").select("photo_path").eq("id", owner.userId)).error).not.toBeNull();
    expect((await testAdminClient().from("profiles").update({ photo_path: `${other.userId}/a.jpg` }).eq("id", owner.userId)).error).not.toBeNull();
  });
});
