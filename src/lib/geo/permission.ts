// 위치를 이미 허락했는지 — 묻지 않고 확인만 한다. 모르면(지원 안 함 · 아이폰 일부) false
// 화면마다 따로 묻지 않게 이 한 곳에서 본다 (137)
export async function locationGranted(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.geolocation || !navigator.permissions) return false;
  try {
    return (await navigator.permissions.query({ name: "geolocation" })).state === "granted";
  } catch {
    return false;
  }
}
