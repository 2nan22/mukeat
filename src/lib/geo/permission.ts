// 위치 권한 상태 — 묻지 않고 확인만 한다. 모르면(지원 안 함 · 아이폰 일부) "unknown"
// 화면마다 따로 묻지 않게 이 한 곳에서 본다 (137)
export type LocationState = "granted" | "denied" | "prompt" | "unknown";

export async function locationState(): Promise<LocationState> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return "denied";
  if (!navigator.permissions) return "unknown";
  try {
    return (await navigator.permissions.query({ name: "geolocation" })).state;
  } catch {
    return "unknown";
  }
}

export async function locationGranted(): Promise<boolean> {
  return (await locationState()) === "granted";
}

// 지도에서 위치 허용을 한 번 물었는지 — 닫거나 허용을 누르면 이 기기에서는 다시 안 띄운다 (137 B안)
const ASKED_KEY = "mukeat-loc-asked";
export function locationAsked(): boolean {
  try {
    return localStorage.getItem(ASKED_KEY) === "1";
  } catch {
    return true;
  }
}
export function markLocationAsked(): void {
  try {
    localStorage.setItem(ASKED_KEY, "1");
  } catch {
    // 저장 못 하는 브라우저면 다음에 다시 뜰 뿐
  }
}
