// 공유로 내보내는 주소 — 화면 주소 그대로. 꼬리표(유입 표시 등)를 붙이게 되면 여기 한 곳에서
export const sharePath = {
  place: (placeId: string) => `/p/${placeId}`,
  profile: (userId: string) => `/u/${userId}`,
  list: (listId: string) => `/l/${listId}`,
};
