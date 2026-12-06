import { describe, expect, it } from "vitest";
import { AVATAR_MAX_BYTES, cleanAvatarJpeg } from "./avatarImage";

// 프로필 사진 서버 확인 (153, 3차 QA T04)
const seg = (marker: number, body: number[]) => [0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 0xff, ...body];
const sof = (w: number, h: number) => seg(0xc0, [8, h >> 8, h & 0xff, w >> 8, w & 0xff, 1, 1, 0x11, 0]);
const exif = seg(0xe1, [...Buffer.from("Exif\0\0GPS-37.5,127.0")]);
const jfif = seg(0xe0, [...Buffer.from("JFIF\0"), 1, 1, 0, 0, 1, 0, 1, 0, 0]);
const sos = [...seg(0xda, [1, 1, 0, 0, 0x3f, 0]), 0x12, 0x34, 0xff, 0xd9];
const jpeg = (...parts: number[][]) => new Uint8Array([0xff, 0xd8, ...parts.flat()]);

describe("cleanAvatarJpeg", () => {
  it("EXIF · 주석 칸을 떼고 그림 데이터는 그대로", () => {
    const out = cleanAvatarJpeg(jpeg(jfif, exif, seg(0xfe, [65, 66]), sof(320, 320), sos))!;
    expect(out).not.toBeNull();
    expect(Buffer.from(out).includes("Exif")).toBe(false);
    expect(Buffer.from(out).includes("GPS")).toBe(false);
    expect([...out]).toEqual([0xff, 0xd8, ...jfif, ...sof(320, 320), ...sos]);
  });

  it("정사각 320px 이하만", () => {
    expect(cleanAvatarJpeg(jpeg(sof(200, 200), sos))).not.toBeNull();
    expect(cleanAvatarJpeg(jpeg(sof(321, 321), sos))).toBeNull();
    expect(cleanAvatarJpeg(jpeg(sof(320, 240), sos))).toBeNull();
    expect(cleanAvatarJpeg(jpeg(sos))).toBeNull();
  });

  it("JPEG 가 아니거나 잘렸거나 너무 크면 받지 않음", () => {
    expect(cleanAvatarJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    const cut = jpeg(sof(10, 10), sos);
    expect(cleanAvatarJpeg(cut.subarray(0, cut.length - 1))).toBeNull();
    const big = new Uint8Array(AVATAR_MAX_BYTES + 1);
    big.set([0xff, 0xd8]);
    big.set([0xff, 0xd9], big.length - 2);
    expect(cleanAvatarJpeg(big)).toBeNull();
  });
});
