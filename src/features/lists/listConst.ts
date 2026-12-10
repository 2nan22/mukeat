// 리스트 상수 — 브라우저 화면도 쓰므로 zod · 조회 코드와 떼어 둠 (lists.ts 가 다시 내보냄)
export const LIST_NAME_MAX = 40;
export const LIST_DESCRIPTION_MAX = 200;
export const VISIBILITIES = ["private", "link", "public"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const VISIBILITY_LABEL: Record<Visibility, string> = {
  private: "비공개",
  link: "링크가 있는 사람만",
  public: "전체 공개",
};
