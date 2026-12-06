import { describe, expect, it } from "vitest";
import { homeFeedSlots } from "./social";

// 홈은 큰 칸 하나와 줄 둘만 사진을 서명한다 (155, 3차 QA T17)
const r = (id: string, kinds: ("image" | "video")[] = []) => ({ id, media: kinds.map((kind) => ({ kind })) });

describe("homeFeedSlots", () => {
  it("사진 있는 첫 평가와 나머지 앞 둘", () => {
    const rows = [r("a"), r("b", ["video"]), r("c", ["image"]), r("d"), r("e", ["image"])];
    expect([...homeFeedSlots(rows)].map((x) => x.id)).toEqual(["c", "a", "b"]);
  });

  it("사진이 없으면 앞 셋", () => {
    expect([...homeFeedSlots([r("a"), r("b"), r("c"), r("d")])].map((x) => x.id)).toEqual(["a", "b", "c"]);
  });

  it("빈 피드는 없음", () => {
    expect(homeFeedSlots([]).size).toBe(0);
  });
});
