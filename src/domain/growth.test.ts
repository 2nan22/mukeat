import { describe, expect, it } from "vitest";
import { branchOf, growthItems, growthTotal, levelOf, nextHint, pointsForLevel, type GrowthCounts } from "./growth";

const none: GrowthCounts = { ratings: 0, reviews: 0, media: 0, areas: 0, kinds: 0, ranked: 0, likesPoints: 0, listSaves: 0, visits: 0, imported: false, lists: 0, importedLists: 0, floorPoints: 0, topKind: null, character: null };

describe("growthTotal", () => {
  it("평가는 30곳까지 10점, 그 뒤 2점", () => {
    expect(growthTotal({ ...none, ratings: 30 })).toBe(300);
    expect(growthTotal({ ...none, ratings: 60 })).toBe(360);
  });
  it("한 줄 평가 · 사진은 30곳까지", () => {
    expect(growthTotal({ ...none, reviews: 40, media: 40 })).toBe(150 + 150);
  });
  it("리스트 만들기 30점 10개까지 · 저장됨 15점 30번까지 · 가져온 리스트 10점 5개까지", () => {
    expect(growthTotal({ ...none, lists: 12 })).toBe(300);
    expect(growthTotal({ ...none, listSaves: 40 })).toBe(450);
    expect(growthTotal({ ...none, imported: true, importedLists: 7 })).toBe(30 + 50);
  });
  it("사진 · 한 줄 평가 · 동네 · 업종 · 첫 가져오기를 더한다", () => {
    expect(growthTotal({ ...none, ratings: 2, reviews: 1, media: 2, areas: 1, kinds: 2, imported: true })).toBe(20 + 5 + 10 + 20 + 30 + 30);
  });
});

describe("바닥 점수 (173)", () => {
  it("새 식이 낮으면 예전 점수 · 차이는 '예전 점수 유지' 항목", () => {
    const c = { ...none, ratings: 60, floorPoints: 530 };
    expect(growthTotal(c)).toBe(530);
    expect(growthItems(c).find((i) => i.key === "floor")?.points).toBe(170);
  });
  it("새 식이 높으면 새 점수 그대로", () => {
    const c = { ...none, ratings: 30, lists: 5, floorPoints: 300 };
    expect(growthTotal(c)).toBe(450);
    expect(growthItems(c).find((i) => i.key === "floor")?.points).toBe(0);
  });
});

describe("levelOf", () => {
  it("곡선 25·L·(L−1) 경계", () => {
    expect(pointsForLevel(10)).toBe(2250);
    expect(levelOf(0)).toMatchObject({ level: 1, stage: 1, into: 0, need: 50 });
    expect(levelOf(49).level).toBe(1);
    expect(levelOf(50).level).toBe(2);
    expect(levelOf(2250)).toMatchObject({ level: 10, stage: 2 });
  });
  it("6레벨마다 단계 · 30레벨이 끝", () => {
    expect(levelOf(pointsForLevel(7)).stage).toBe(2);
    expect(levelOf(pointsForLevel(25)).stage).toBe(5);
    expect(levelOf(10_000_000)).toMatchObject({ level: 30, max: true, need: 0 });
  });
});

describe("branchOf", () => {
  it("4단계부터 국물 · 빵 쪽이면 갈림 · 그 밖은 기본 모습", () => {
    expect(branchOf("gukbap", 3)).toBeNull();
    expect(branchOf("gukbap", 4)).toBe("soup");
    expect(branchOf("coffee", 5)).toBe("bread");
    expect(branchOf("gogi", 5)).toBeNull();
    expect(branchOf(null, 5)).toBeNull();
  });
});

describe("nextHint", () => {
  it("아무것도 없으면 가져오기부터", () => {
    expect(nextHint(none, levelOf(0))).toBe("저장해 둔 맛집 리스트를 가져와 보세요");
  });
  it("가져온 뒤엔 리스트 만들기 개수를 알려 준다", () => {
    const c = { ...none, imported: true, ratings: 10 };
    expect(nextHint(c, levelOf(growthTotal(c)))).toMatch(/^3곳 이상 담은 리스트 \d+개면 레벨 업$/);
  });
  it("예전 점수로 받친 사람은 개수 대신 할 일만", () => {
    const c = { ...none, imported: true, ratings: 60, floorPoints: 2000 };
    expect(nextHint(c, levelOf(growthTotal(c)))).toBe("3곳 이상 담은 리스트를 만들어 보세요");
  });
  it("리스트를 다 채우면 가져오기 · 공유 · 평가 순", () => {
    const c = { ...none, imported: true, lists: 10, importedLists: 1 };
    expect(nextHint(c, levelOf(growthTotal(c)))).toBe("다른 지도 앱 리스트도 가져와 보세요");
    expect(nextHint({ ...c, importedLists: 5 }, levelOf(growthTotal(c)))).toBe("내 리스트를 공유하면 저장될 때마다 점수가 올라요");
    expect(nextHint({ ...c, importedLists: 5, listSaves: 30 }, levelOf(growthTotal(c)))).toBe("다녀온 곳을 평가해 보세요");
  });
});
