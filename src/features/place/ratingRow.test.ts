import { describe, expect, it } from "vitest";
import { isBareRating, listOwnerFirst, ratingWhen } from "./ratingRow";
import { ratingFilter } from "./place";
import { ratingFilterHref } from "./RatingFilter";

const NOW = new Date("2026-12-08T12:00:00+09:00");
const bare = { review: "", note: "", alias: "", media: [], menus: [], companions: [] };

describe("가게 화면 평가 줄", () => {
  it("날짜는 피드 카드 규칙 — 방문일 먼저, 올해가 아니면 연도, 상대 시각 없음", () => {
    expect(ratingWhen({ visitedOn: "2026-11-02", ratedAt: "2026-12-01T00:00:00Z" }, NOW)).toBe("11월 2일 방문");
    expect(ratingWhen({ visitedOn: null, ratedAt: "2026-12-04T03:00:00Z" }, NOW)).toBe("12월 4일");
    expect(ratingWhen({ visitedOn: null, ratedAt: "2025-09-14T03:00:00Z" }, NOW)).toBe("2025년 9월 14일");
  });

  it("글 · 사진 · 메뉴 · 메모 · 함께 간 사람 · 반응이 모두 없을 때만 한 줄", () => {
    expect(isBareRating(bare, null)).toBe(true);
    expect(isBareRating(bare, { likes: 0, comments: 0 })).toBe(true);
    expect(isBareRating({ ...bare, review: "맛있어요" }, null)).toBe(false);
    expect(isBareRating({ ...bare, alias: "단골" }, null)).toBe(false);
    expect(isBareRating({ ...bare, menus: ["국수"] }, null)).toBe(false);
    expect(isBareRating({ ...bare, media: [{ kind: "image", url: "u" }] }, null)).toBe(false);
    expect(isBareRating({ ...bare, companions: [{ id: "a", nickname: "b" }] }, null)).toBe(false);
    expect(isBareRating(bare, { likes: 1, comments: 0 })).toBe(false);
  });
});

describe("평가 거르기 주소", () => {
  it("아는 값만 받고 나머지는 전체", () => {
    expect(ratingFilter("following")).toBe("following");
    expect(ratingFilter("taste")).toBe("taste");
    expect(ratingFilter("media")).toBe("media");
    expect(ratingFilter("three")).toBeNull();
    expect(ratingFilter(["media"])).toBeNull();
  });

  it("리스트에서 온 표시를 남기고 전체는 f 없이", () => {
    const P = "11111111-1111-1111-1111-111111111111";
    expect(ratingFilterHref(P, null, null)).toBe(`/p/${P}`);
    expect(ratingFilterHref(P, "media", null)).toBe(`/p/${P}?f=media`);
    expect(ratingFilterHref(P, "following", "l:22222222-2222-2222-2222-222222222222")).toBe(`/p/${P}?from=l%3A22222222-2222-2222-2222-222222222222&f=following`);
  });
});

describe("리스트에서 연 가게", () => {
  const rows = [{ userId: "a" }, { userId: "b" }, { userId: "c" }];
  it("리스트 주인 평가를 맨 위로, 나머지 순서는 그대로", () => {
    expect(listOwnerFirst(rows, "c").map((r) => r.userId)).toEqual(["c", "a", "b"]);
  });
  it("주인 평가가 없거나 리스트에서 온 게 아니면 그대로", () => {
    expect(listOwnerFirst(rows, "z")).toBe(rows);
    expect(listOwnerFirst(rows, null)).toBe(rows);
  });
});
