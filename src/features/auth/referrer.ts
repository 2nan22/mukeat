import { ONBOARDING_CHARACTER, ONBOARDING_IMPORT, SIGNED_IN_HOME } from "./paths";

// 링크로 가입한 사람이 어디서 왔는지 — 가져오기 끝 화면의 보낸 사람 카드 (163)
// 가입 콜백이 next 를 보고 쿠키에 남긴다. 가게(/p) 링크는 보낸 사람을 알 수 없어 뺀다
export const REF_COOKIE = "mk_ref";
// 가입 뒤 그 리스트 · 프로필을 먼저 보고 홈에서 가져오기로 가는 데 하루면 넉넉하다
export const REF_MAX_AGE_S = 60 * 60 * 24;

export type Referrer = { kind: "list" | "profile"; id: string };

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const LIST = new RegExp(`^/l/(${UUID})(?:[/?#]|$)`);
const PROFILE = new RegExp(`^/u/(${UUID})(?:[?#]|$)`);

export function referrerOf(next: string): Referrer | null {
  const list = LIST.exec(next);
  if (list) return { kind: "list", id: list[1] };
  const profile = PROFILE.exec(next);
  return profile ? { kind: "profile", id: profile[1] } : null;
}

export function refCookieValue(ref: Referrer): string {
  return `${ref.kind === "list" ? "l" : "u"}:${ref.id}`;
}

export function parseRefCookie(value: string | undefined): Referrer | null {
  const m = value ? new RegExp(`^([lu]):(${UUID})$`).exec(value) : null;
  return m ? { kind: m[1] === "l" ? "list" : "profile", id: m[2] } : null;
}

// 처음 가입한 사람이 닉네임 다음에 갈 곳 — 링크로 왔으면 그 화면(이어 하기)이 가져오기보다 먼저 (165 질문 11)
export function afterSignup(next: string): string {
  return next === SIGNED_IN_HOME ? `${ONBOARDING_CHARACTER}?next=${encodeURIComponent(ONBOARDING_IMPORT)}` : next;
}
