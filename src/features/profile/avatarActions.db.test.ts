// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { hasLocalDb, signUpTestUser, testAdminClient } from "@/test/localSupabase";

// 프로필 사진 서버 쓰기 (153, 3차 QA T04) · 감출 때 이름 바꾸기 (T05) — `pnpm test:local-db` 로만 돈다
let client: SupabaseClient;
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => client }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const { chooseProfileImage, removePhoto, saveAvatar } = await import("./avatarActions");

const BUCKET = "avatars";
const seg = (marker: number, body: number[]) => [0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 0xff, ...body];
const photo = new Uint8Array([
  0xff, 0xd8,
  ...seg(0xe1, [...Buffer.from("Exif\0\0GPS")]),
  ...seg(0xc0, [8, 0, 64, 0, 64, 1, 1, 0x11, 0]),
  ...seg(0xda, [1, 1, 0, 0, 0x3f, 0]),
  0x12, 0xff, 0xd9,
]);
const form = (bytes: Uint8Array) => {
  const f = new FormData();
  f.set("photo", new Blob([bytes as BlobPart], { type: "image/jpeg" }), "photo.jpg");
  return f;
};

describe.skipIf(!hasLocalDb)("프로필 사진 서버 쓰기 (로컬)", () => {
  let me: string;
  const admin = () => testAdminClient();
  const row = async () => (await admin().from("profiles").select("avatar_url, photo_path").eq("id", me).single()).data as { avatar_url: string | null; photo_path: string | null };
  const files = async () => ((await admin().storage.from(BUCKET).list(me)).data ?? []).map((f) => `${me}/${f.name}`);
  const opens = async (path: string) => (await fetch(admin().storage.from(BUCKET).getPublicUrl(path).data.publicUrl)).status;

  beforeEach(async () => {
    const u = await signUpTestUser();
    client = u.supabase;
    me = u.userId;
  });

  it("확인한 사진만 올리고 메타데이터를 떼며, 옛 사진 · 저장 안 한 파일을 지운다", async () => {
    expect((await saveAvatar(form(new Uint8Array([1, 2, 3])))).error).toBeTruthy();
    const first = await saveAvatar(form(photo));
    expect(first.error).toBeUndefined();
    const one = await row();
    expect(one.avatar_url).toBe(one.photo_path);
    expect(first.photoUrl).toContain(one.photo_path!);
    const body = await (await admin().storage.from(BUCKET).download(one.photo_path!)).data!.arrayBuffer();
    expect(Buffer.from(body).includes("Exif")).toBe(false);

    await admin().storage.from(BUCKET).upload(`${me}/stray.jpg`, photo, { contentType: "image/jpeg" });
    expect((await saveAvatar(form(photo))).error).toBeUndefined();
    const two = await row();
    expect(two.photo_path).not.toBe(one.photo_path);
    expect(await files()).toEqual([two.photo_path]);
  });

  it("이름 글자 · 캐릭터로 감추면 파일 이름이 바뀌어 옛 주소가 끊기고 사진은 남는다 (결정 D1 A)", async () => {
    await saveAvatar(form(photo));
    const shown = (await row()).photo_path!;
    expect(await opens(shown)).toBe(200);

    const hid = await chooseProfileImage("initial");
    const kept = await row();
    expect(kept.avatar_url).toBeNull();
    expect(kept.photo_path).not.toBe(shown);
    expect(hid.photoUrl).toContain(kept.photo_path!);
    expect(await opens(shown)).not.toBe(200);
    expect(await files()).toEqual([kept.photo_path]);

    expect((await chooseProfileImage("photo")).error).toBeUndefined();
    expect((await row()).avatar_url).toBe(kept.photo_path);

    expect((await chooseProfileImage("character")).error).toBeUndefined();
    const again = await row();
    expect(again.avatar_url).toBeNull();
    expect(again.photo_path).not.toBe(kept.photo_path);

    expect((await removePhoto()).error).toBeUndefined();
    expect(await row()).toEqual({ avatar_url: null, photo_path: null });
    expect(await files()).toEqual([]);
  });
});
