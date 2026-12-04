// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hasLocalDb, signUpTestUser } from "@/test/localSupabase";

// 프로필 사진 저장소 · 경로 제약 (139) — `pnpm test:local-db` 로만 돈다
const BUCKET = "avatars";
const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });

describe.skipIf(!hasLocalDb)("프로필 사진 (로컬)", () => {
  it("내 폴더에만 올리고 남의 사진은 못 지운다", async () => {
    const owner = await signUpTestUser();
    const other = await signUpTestUser();
    const path = `${owner.userId}/a.jpg`;
    expect((await owner.supabase.storage.from(BUCKET).upload(path, jpeg, { contentType: "image/jpeg" })).error).toBeNull();
    expect((await other.supabase.storage.from(BUCKET).upload(`${owner.userId}/b.jpg`, jpeg, { contentType: "image/jpeg" })).error).not.toBeNull();
    expect((await other.supabase.storage.from(BUCKET).remove([path])).data).toEqual([]);
  });

  it("avatar_url 에는 내 폴더 사진 경로만 넣는다", async () => {
    const owner = await signUpTestUser();
    const other = await signUpTestUser();
    const set = (v: string) => owner.supabase.from("profiles").update({ avatar_url: v }).eq("id", owner.userId);
    expect((await set(`${owner.userId}/a.jpg`)).error).toBeNull();
    expect((await set("https://tracker.example/p.gif")).error).not.toBeNull();
    expect((await set(`${other.userId}/a.jpg`)).error).not.toBeNull();
    expect((await set(`${owner.userId}/../x.jpg`)).error).not.toBeNull();
  });

  it("남겨 둔 사진 경로(photo_path)는 본인만 읽고 내 폴더 경로만 (144)", async () => {
    const owner = await signUpTestUser();
    const other = await signUpTestUser();
    const path = `${owner.userId}/kept.jpg`;
    expect((await owner.supabase.from("profiles").update({ photo_path: path, avatar_url: null }).eq("id", owner.userId)).error).toBeNull();
    expect((await owner.supabase.rpc("my_photo_path")).data).toBe(path);
    expect((await other.supabase.rpc("my_photo_path")).data).toBeNull();
    expect((await other.supabase.from("profiles").select("photo_path").eq("id", owner.userId)).error).not.toBeNull();
    expect((await owner.supabase.from("profiles").update({ photo_path: `${other.userId}/a.jpg` }).eq("id", owner.userId)).error).not.toBeNull();
  });
});
