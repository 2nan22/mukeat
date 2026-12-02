// 성장 순간 (133) — 저장 직후 경험치가 오르는 걸 그 자리에서 보여 주기 위한 기기 기억
// 마지막으로 본 성장 값은 기기에(mukeat-growth-last), '저장했으니 확인해 줘'는 이번 탭에만(mukeat-growth-check)
export type GrowthSnap = { character: string; total: number; level: number; stage: number; into: number; need: number; max: boolean; branch: string | null };

const SNAP_KEY = "mukeat-growth-last";
const CHECK_KEY = "mukeat-growth-check";
export const CHECK_EVENT = "mukeat-growth-check";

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

export function takeGrowthCheck(): boolean {
  try {
    if (sessionStorage.getItem(CHECK_KEY) !== "1") return false;
    sessionStorage.removeItem(CHECK_KEY);
    return true;
  } catch {
    return false;
  }
}
