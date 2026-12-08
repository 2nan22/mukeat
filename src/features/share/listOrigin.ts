// 리스트에서 연 가게 화면 — 주소의 ?from=l:<리스트> 로 그 리스트 주인 평가를 맨 위에 꼬리표와 함께
const UUID = /^[0-9a-f-]{36}$/;

export function placeFromList(placeId: string, listId: string): string {
  return `/p/${placeId}?from=l:${listId}`;
}

// 모양이 맞을 때만 리스트 id — 그 밖은 없는 것으로
export function listOfOrigin(from: unknown): string | null {
  if (typeof from !== "string" || !from.startsWith("l:")) return null;
  const id = from.slice(2);
  return UUID.test(id) ? id : null;
}
