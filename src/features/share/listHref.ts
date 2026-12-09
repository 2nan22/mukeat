// 리스트 좋아요 알림 · 푸시를 누르면 리스트 상세(주인), 좋아한 사람 시트를 연 채 (174)
export const LIKERS_QUERY = "likers";
export function listLikersHref(listId: string): string {
  return `/lists/${listId}?${LIKERS_QUERY}=1`;
}
