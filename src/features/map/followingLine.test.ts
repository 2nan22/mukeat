import { describe, expect, it } from "vitest";
import { followingLine, isListOnly, type MapPlace } from "./myPlaces";

const base: MapPlace = { placeId: "p", name: "가게", lat: 37.5, lng: 127, address: "", cuisine: "korean", categoryName: "", available: true, tier: "unrated", note: "", links: [] };
const lister = (userId: string, nickname: string, listId: string) => ({ userId, nickname, listId, listName: `${nickname} 리스트` });

// 팔로잉 지도 한 줄 · 핀 모양 (172) — 리스트로만 들어온 곳은 등급 없이 사람만
describe("followingLine", () => {
  it("평가가 있으면 평가 줄 그대로", () => {
    const p = { ...base, raters: [{ userId: "a", nickname: "민지", tier: "three" as const }], listedBy: [lister("b", "도윤", "l1")] };
    expect(followingLine(p)).toBe("민지 3숟가락");
    expect(isListOnly(p)).toBe(false);
  });

  it("리스트로만 담겼으면 사람 이름 · 같은 사람 리스트 여럿은 한 명으로", () => {
    const p = { ...base, raters: [], listedBy: [lister("b", "도윤", "l1"), lister("b", "도윤", "l2"), lister("c", "서연", "l3")] };
    expect(followingLine(p)).toBe("도윤님 리스트 외 1명");
    expect(isListOnly(p)).toBe(true);
  });

  it("평가도 리스트도 없으면 빈 줄 · 리스트 전용 아님", () => {
    expect(followingLine({ ...base, raters: [], listedBy: [] })).toBe("");
    expect(isListOnly({ ...base, raters: [], listedBy: [] })).toBe(false);
  });
});
