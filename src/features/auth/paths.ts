// 로그인해야 들어갈 수 있는 경로 — 새 보호 화면은 여기에만 추가한다
const PROTECTED_PREFIXES = ["/home", "/onboarding", "/settings", "/import", "/rate", "/map", "/lists", "/people", "/my", "/feed", "/p", "/eat", "/meet", "/rank", "/notifications", "/visits", "/search"];

// 로그인 없이도 보는 화면 — 가게 상세(117, 공유 링크). 보는 건 열고 저장 · 평가는 로그인 시트로
// 미리보기 그림(opengraph-image)도 — 카카오톡 수집기는 로그인하지 않는다 (119)
const PUBLIC_VIEW = /^\/p\/[0-9a-f-]{36}(\/opengraph-image)?$/;
export function isPublicView(pathname: string): boolean {
  return PUBLIC_VIEW.test(pathname);
}

// 로그인 뒤 이어서 할 일 — 가게 상세에서 누른 버튼 (117)
export const PLACE_INTENTS = ["save", "list", "rate"] as const;
export type PlaceIntent = (typeof PLACE_INTENTS)[number];
export function placeIntent(value: unknown): PlaceIntent | null {
  return typeof value === "string" && (PLACE_INTENTS as readonly string[]).includes(value) ? (value as PlaceIntent) : null;
}

// 공유 리스트에서 누른 버튼 — 리스트 저장 · 좋아요 · 별로예요 (174)
export const LIST_INTENTS = ["savelist", "like", "dislike"] as const;
export type ListIntent = (typeof LIST_INTENTS)[number];
export function listIntent(value: unknown): ListIntent | null {
  return typeof value === "string" && (LIST_INTENTS as readonly string[]).includes(value) ? (value as ListIntent) : null;
}
export type ResumeIntent = PlaceIntent | ListIntent;

export const SIGNED_IN_HOME = "/home";
export const SIGNED_OUT_HOME = "/";
export const NICKNAME_SETUP = "/onboarding/nickname";
export const ONBOARDING_IMPORT = "/onboarding/import";
// 처음 가입: 닉네임 → 약관 → 캐릭터 고르기 → 가져오기
export const ONBOARDING_CHARACTER = "/onboarding/character";
export const ACCOUNT_LINKS = "/settings/accounts";
// 로그인은 남았는데 계정이 없을 때 — 로그아웃 후 시작 화면
export const SESSION_ENDED = "/auth/session-ended";

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

// 로그인 뒤 돌아갈 곳 — 같은 사이트 경로만 허용 (외부로 튀는 리다이렉트 차단)
export function safeNextPath(next: string | null): string {
  // 제어 문자 · 역슬래시는 브라우저가 지우거나 바꿔 다른 사이트 주소로 풀 수 있어 통째로 거절
  if (!next || !next.startsWith("/") || /[\u0000-\u001f\u007f\\]/.test(next)) return SIGNED_IN_HOME;
  const base = "http://mukeat.invalid";
  let url: URL;
  try {
    url = new URL(next, base);
  } catch {
    return SIGNED_IN_HOME;
  }
  if (url.origin !== base) return SIGNED_IN_HOME;
  const out = url.pathname + url.search + url.hash;
  // '/..//다른곳' 처럼 풀면 '//' 로 시작하는 값은 다시 넣을 때 다른 사이트 주소가 된다 (97 R01) — 한 번 더 풀어 확인
  if (out.startsWith("//") || new URL(out, base).origin !== base) return SIGNED_IN_HOME;
  return out;
}

// 닉네임 · 약관을 마친 계정 표시 쿠키 — 값에 사용자 · 약관 버전을 넣어 바뀌면 다시 확인
export const ONBOARDED_COOKIE = "mk_onboarded";
