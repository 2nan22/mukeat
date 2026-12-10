// 피드 '여기까지 새 소식' 구분선 (70-3 · 176) — 기준(지난번 피드를 연 때)보다 오래된 첫 카드 자리. 없으면 -1
// at: 평가는 등급을 매긴 때, 리스트 소식은 그 소식 자리(만든 때 · 그날 마지막으로 담은 때)
// Postgres 시각(소수점 6자리 · 공백 · +00)을 옛 Safari 도 읽게 ms 까지로 맞춘다
export function parseTime(s: string): number {
  return Date.parse(s.replace(" ", "T").replace(/(\.\d{3})\d+/, "$1").replace(/([+-]\d{2})$/, "$1:00"));
}

export function dividerIndex(items: { at: string }[], seenAt: string | null): number {
  if (!seenAt) return -1;
  const seen = parseTime(seenAt);
  return items.findIndex((r) => parseTime(r.at) <= seen);
}

// 구분선 위가 모두 내 평가면 '새 소식은 다 봤어요' — 내가 매긴 평가는 새 소식으로 치지 않는다(내 리스트 소식은 피드에 없음)
export function nothingNew(items: { ownerId: string }[], index: number, me: string): boolean {
  return items.slice(0, index).every((r) => r.ownerId === me);
}

// 평가와 리스트 소식을 한 줄로 (176) — 시각 › 사람 › key 내림차순, DB 두 함수의 순서와 같은 기준
export type Ordered = { at: string; ownerId: string; key: string };
export function newerFirst(a: Ordered, b: Ordered): number {
  const t = parseTime(b.at) - parseTime(a.at);
  if (t !== 0) return t;
  if (a.ownerId !== b.ownerId) return a.ownerId < b.ownerId ? 1 : -1;
  return a.key === b.key ? 0 : a.key < b.key ? 1 : -1;
}

// 두 목록(각자 최신순 limit 개)을 섞어 앞 limit 개 — 남은 것은 다음 쪽이 마지막 카드 뒤부터 다시 받는다
export function mergeNewest<T extends Ordered>(a: T[], b: T[], limit: number): T[] {
  return [...a, ...b].sort(newerFirst).slice(0, limit);
}
