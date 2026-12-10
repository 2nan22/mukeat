import { describe, expect, it } from "vitest";
import { branchOf, cappedNotice, growthItems, growthLine, growthTotal, isHeld, levelOf, nextHint, pointsForLevel, type GrowthCounts } from "./growth";

const none: GrowthCounts = { ratings: 0, reviews: 0, media: 0, areas: 0, kinds: 0, ranked: 0, likesPoints: 0, listSaves: 0, visits: 0, imported: false, lists: 0, importedLists: 0, floorPoints: 0, topKind: null, character: null };

describe("growthTotal", () => {
  it("평가는 30곳까지 10점, 그 뒤 2점", () => {
    expect(growthTotal({ ...none, ratings: 30 })).toBe(300);
    expect(growthTotal({ ...none, ratings: 60 })).toBe(360);
  });
  it("한 줄 평가 · 사진은 30곳까지", () => {
    expect(growthTotal({ ...none, reviews: 40, media: 40 })).toBe(150 + 150);
  });
  it("리스트 만들기 30점 20개까지 · 저장됨 15점 60번까지 · 가져온 리스트 10점 10개까지 (183)", () => {
    expect(growthTotal({ ...none, lists: 22 })).toBe(600);
    expect(growthTotal({ ...none, listSaves: 70 })).toBe(900);
    expect(growthTotal({ ...none, imported: true, importedLists: 12 })).toBe(30 + 100);
  });
  it("동네 10곳 · 메뉴 종류 10가지까지 (183)", () => {
    expect(growthTotal({ ...none, areas: 12, kinds: 22 })).toBe(200 + 150);
  });
  it("리스트만으로 1,630점 Lv.8 · 상한 있는 평가 항목만으로 1,050점 Lv.7 (183 Q4 A)", () => {
    const lists = growthTotal({ ...none, lists: 20, listSaves: 60, importedLists: 10, imported: true });
    expect(lists).toBe(1630);
    expect(levelOf(lists).level).toBe(8);
    const ratings = growthTotal({ ...none, ratings: 30, reviews: 30, media: 30, areas: 10, kinds: 10, ranked: 10 });
    expect(ratings).toBe(1050);
    expect(levelOf(ratings).level).toBe(7);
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
    const c = { ...none, imported: true, lists: 20, importedLists: 1 };
    expect(nextHint(c, levelOf(growthTotal(c)))).toBe("다른 지도 앱 리스트도 가져와 보세요");
    expect(nextHint({ ...c, importedLists: 10 }, levelOf(growthTotal(c)))).toBe("내 리스트를 공유하면 저장될 때마다 점수가 올라요");
    expect(nextHint({ ...c, importedLists: 10, listSaves: 60 }, levelOf(growthTotal(c)))).toBe("다녀온 곳을 평가해 보세요");
  });
  it("평가 30곳 뒤엔 새 동네, 동네도 다 받으면 평가 (상한 없는 2점)", () => {
    const c = { ...none, imported: true, lists: 20, importedLists: 10, listSaves: 60, ratings: 40 };
    expect(nextHint(c, levelOf(growthTotal(c)))).toBe("처음 가는 동네에서 평가해 보세요");
    expect(nextHint({ ...c, areas: 10 }, levelOf(growthTotal(c)))).toBe("다녀온 곳을 평가해 보세요");
  });
});

describe("레벨 화면 줄 · 상한 안내 (183)", () => {
  it("줄마다 지금 개수 · 상한 · 다 받음", () => {
    const c = { ...none, kinds: 22, areas: 9 };
    const line = (key: string) => growthLine(c, growthItems(c).find((i) => i.key === key)!);
    expect(line("kind")).toMatchObject({ count: 22, cap: 10, full: true, points: 150 });
    expect(line("area")).toMatchObject({ count: 9, cap: 10, full: false, points: 180 });
    expect(line("rating")).toMatchObject({ cap: null, full: false });
  });
  it("상자는 다 받은 항목 하나 · 평가 쪽 새 상한부터 · 리스트 쪽이 남았는지", () => {
    expect(cappedNotice(none)).toBeNull();
    const c = { ...none, kinds: 22, reviews: 30, ranked: 10, lists: 2 };
    expect(cappedNotice(c)).toMatchObject({ line: { key: "kind" }, listLeft: true });
    expect(cappedNotice({ ...c, areas: 10 })?.line.key).toBe("area");
    const allLists = { ...c, lists: 20, listSaves: 60, importedLists: 10, imported: true };
    expect(cappedNotice(allLists)?.listLeft).toBe(false);
  });
  it("예전 점수 유지 중인지", () => {
    expect(isHeld({ ...none, ratings: 60, floorPoints: 2000 })).toBe(true);
    expect(isHeld({ ...none, ratings: 60, floorPoints: 100 })).toBe(false);
  });
});
