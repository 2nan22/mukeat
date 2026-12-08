import type { ResumeIntent } from "./paths";

// 로그인 시트에서 누른 일 — 로그인하고 돌아왔을 때만 이어 한다 (152, 3차 QA T01)
// 주소의 ?intent= 만 보고 실행하면 남이 보낸 링크를 열기만 해도 내 장소에 저장된다
// 기기에 '이 가게(리스트)에서 이 일을 눌렀다'를 남기고, 돌아와 주소와 맞을 때 한 번만 꺼내 쓴다
const KEY = "mukeat-resume-intent";
export const RESUME_TTL_MS = 10 * 60 * 1000;

type Saved = { target: string; intent: ResumeIntent; at: number };
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function store(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function rememberIntent(target: string, intent: ResumeIntent, s: Store | null = store(), now = Date.now()) {
  try {
    s?.setItem(KEY, JSON.stringify({ target, intent, at: now } satisfies Saved));
  } catch {
    // 저장소를 못 쓰면 이어 하기 없이 가게 화면만 다시 보인다
  }
}

export function forgetIntent(s: Store | null = store()) {
  try {
    s?.removeItem(KEY);
  } catch {}
}

// 맞으면 true — 맞든 안 맞든 남은 값은 지운다(한 번만)
export function takeIntent(target: string, intent: ResumeIntent, s: Store | null = store(), now = Date.now()): boolean {
  let saved: Saved | null = null;
  try {
    saved = JSON.parse(s?.getItem(KEY) ?? "null") as Saved | null;
  } catch {
    saved = null;
  }
  forgetIntent(s);
  if (!saved || saved.target !== target || saved.intent !== intent) return false;
  const age = now - saved.at;
  return age >= 0 && age <= RESUME_TTL_MS;
}
