// 성장 순간 (133) — 저장 직후 경험치가 오르는 걸 그 자리에서 보여 주기 위한 기기 기억
// 마지막으로 본 성장 값은 기기에(mukeat-growth-last), '저장했으니 확인해 줘'는 이번 탭에만(mukeat-growth-check)
export type GrowthSnap = { character: string; total: number; level: number; stage: number; into: number; need: number; max: boolean; branch: string | null };

const SNAP_KEY = "mukeat-growth-last";
const CHECK_KEY = "mukeat-growth-check";
export const CHECK_EVENT = "mukeat-growth-check";

// 같은 기기에서 계정을 바꾸면 앞 계정의 기억과 견주지 않게 — 기억의 주인을 따로 두고, 다르면 지운다 (154, 3차 QA T12)
// 성장 기억은 이 파일의 마지막 값과 단계 오름 장면을 본 단계(mukeat-growth-seen, GrowthWatcher · CharacterMotion)
const OWNER_KEY = "mukeat-growth-user";
const SEEN_KEY = "mukeat-growth-seen";

export function claimGrowthDevice(user: string) {
  try {
    if (localStorage.getItem(OWNER_KEY) === user) return;
    localStorage.removeItem(SNAP_KEY);
    localStorage.removeItem(SEEN_KEY);
    localStorage.setItem(OWNER_KEY, user);
  } catch {}
}

// 로그아웃 — 다음 사람이 앞 사람의 기억을 이어받지 않게
export function forgetGrowthDevice() {
  try {
    for (const k of [OWNER_KEY, SNAP_KEY, SEEN_KEY]) localStorage.removeItem(k);
  } catch {}
}

export function readSnap(): GrowthSnap | null {
  try {
    const v = JSON.parse(localStorage.getItem(SNAP_KEY) ?? "null") as GrowthSnap | null;
    return v && typeof v.total === "number" && typeof v.character === "string" ? v : null;
  } catch {
    return null;
  }
}

export function writeSnap(s: GrowthSnap) {
  try {
    localStorage.setItem(SNAP_KEY, JSON.stringify(s));
  } catch {}
}

// 평가를 저장한 쪽이 부른다 — 화면을 옮긴 뒤 GrowthWatcher 가 한 번 확인
export function requestGrowthCheck() {
  try {
    sessionStorage.setItem(CHECK_KEY, "1");
  } catch {}
  window.dispatchEvent(new Event(CHECK_EVENT));
}

// 저장 뒤 화면이 바뀌는 흐름 — 표시만 해 두고 GrowthWatcher 가 새 화면에서 확인 (173, 리스트 만들기)
// 바로 알리면 저장이 끝나기 전에 확인해 버린다
export function markGrowthCheck() {
  try {
    sessionStorage.setItem(CHECK_KEY, "1");
  } catch {}
}

export function takeGrowthCheck(): boolean {
  try {
    if (sessionStorage.getItem(CHECK_KEY) !== "1") return false;
    sessionStorage.removeItem(CHECK_KEY);
    return true;
  } catch {
    return false;
  }
}
