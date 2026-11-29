import type { SupabaseClient } from "@supabase/supabase-js";

export const MEDIA_BUCKET = "rating-media";
const SIGNED_SECONDS = 3600;
// 같은 사람에게는 같은 주소를 다시 준다 — 주소가 매번 달라 브라우저가 사진을 다시 받던 것 (97 R24)
// 서명이 끝나기 15분 전까지만 다시 쓴다. 이미 받아 간 주소가 살아 있는 동안만이라 권한이 더 넓어지지 않는다
const REUSE_MS = 45 * 60_000;
const CACHE_MAX = 5000;

// 작은 사진 — 원본 옆 같은 폴더에 `<이름>.t.jpg` (저장소 정책이 폴더 단위라 공개 범위를 그대로 따른다)
export function thumbPathOf(path: string): string | null {
  return /\.jpg$/i.test(path) && !/\.t\.jpg$/i.test(path) ? path.replace(/\.jpg$/i, ".t.jpg") : null;
}

// 지울 때는 작은 사진도 함께
export function withThumbPaths(paths: readonly string[]): string[] {
  return paths.flatMap((p) => [p, ...(thumbPathOf(p) ? [thumbPathOf(p)!] : [])]);
}

export type SignedMedia = { url: string; thumb: string };

// null 은 '없는 파일'(작은 사진이 없는 예전 사진)도 기억해 매번 다시 묻지 않는다
const cache = new Map<string, { url: string | null; until: number }>();

function remember(key: string, url: string | null, now: number) {
  if (cache.size >= CACHE_MAX) for (const [k, v] of cache) if (v.until <= now || cache.size >= CACHE_MAX) cache.delete(k);
  cache.set(key, { url, until: now + REUSE_MS });
}

// 보는 사람 권한으로 서명 — 볼 수 없는 평가의 사진은 서명이 거절돼 결과에서 빠진다
// thumb 는 작은 사진 주소, 없으면(예전 사진 · 영상) 원본 주소
export async function signMedia(supabase: SupabaseClient, paths: readonly string[], now = Date.now()): Promise<Map<string, SignedMedia>> {
  const out = new Map<string, SignedMedia>();
  const unique = [...new Set(paths)];
  if (unique.length === 0) return out;
  // 로그인한 사람만 다시 쓴다 — 서비스 키나 비로그인 클라이언트의 서명이 다른 사람에게 가지 않게
  const viewer = (await supabase.auth.getClaims().catch(() => null))?.data?.claims?.sub ?? null;
  const all = unique.flatMap((p) => [p, ...(thumbPathOf(p) ? [thumbPathOf(p)!] : [])]);
  const got = new Map<string, string | null>();
  const ask: string[] = [];
  for (const p of all) {
    const hit = viewer ? cache.get(`${viewer}|${p}`) : undefined;
    if (hit && hit.until > now) got.set(p, hit.url);
    else ask.push(p);
  }
  if (ask.length) {
    const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(ask, SIGNED_SECONDS);
    const signed = new Map((data ?? []).flatMap((s) => (s.path ? [[s.path, s.signedUrl || null] as const] : [])));
    for (const p of ask) {
      const url = signed.get(p) ?? null;
      got.set(p, url);
      // 요청이 통째로 실패했으면(data 없음) 기억하지 않는다
      if (viewer && data) remember(`${viewer}|${p}`, url, now);
    }
  }
  for (const p of unique) {
    const url = got.get(p);
    if (!url) continue;
    const t = thumbPathOf(p);
    out.set(p, { url, thumb: (t && got.get(t)) || url });
  }
  return out;
}
