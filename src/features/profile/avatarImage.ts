// 프로필 사진 서버 확인 (153, 3차 QA T04) — 기기가 줄인 정사각 JPEG(최대 320px)만 받고 메타데이터 칸을 떼어 낸다
// 다시 그리지 않고 칸만 고른다: APP1 ~ APP15(EXIF · 위치 정보 · XMP 등) · COM 을 버리고 그림 데이터는 그대로
export const AVATAR_EDGE = 320;
export const AVATAR_MAX_BYTES = 512 * 1024;

const SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

// 받을 수 없으면 null — JPEG 가 아님 · 너무 큼 · 정사각이 아님 · 320px 보다 큼 · 끝이 잘림
export function cleanAvatarJpeg(bytes: Uint8Array): Uint8Array | null {
  const n = bytes.length;
  if (n < 4 || n > AVATAR_MAX_BYTES) return null;
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[n - 2] !== 0xff || bytes[n - 1] !== 0xd9) return null;
  const keep: Uint8Array[] = [bytes.subarray(0, 2)];
  let size: { w: number; h: number } | null = null;
  let pos = 2;
  while (pos + 4 <= n) {
    if (bytes[pos] !== 0xff) return null;
    const marker = bytes[pos + 1];
    if (marker === 0xff) {
      pos += 1; // 채움 바이트
      continue;
    }
    if (marker === 0xd8 || marker === 0xd9) return null; // 그림 데이터 앞에 시작 · 끝 표시
    const len = (bytes[pos + 2] << 8) | bytes[pos + 3];
    if (len < 2 || pos + 2 + len > n) return null;
    if (marker === 0xda) {
      if (!size) return null;
      keep.push(bytes.subarray(pos)); // 그림 데이터부터 끝(FFD9)까지 그대로
      return size.w === size.h && size.w >= 1 && size.w <= AVATAR_EDGE ? join(keep) : null;
    }
    if (SOF.has(marker)) {
      if (len < 7) return null;
      size = { h: (bytes[pos + 5] << 8) | bytes[pos + 6], w: (bytes[pos + 7] << 8) | bytes[pos + 8] };
    }
    const metadata = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!metadata) keep.push(bytes.subarray(pos, pos + 2 + len));
    pos += 2 + len;
  }
  return null;
}

function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
