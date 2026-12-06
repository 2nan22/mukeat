import { beforeEach, describe, expect, it } from "vitest";
import { claimGrowthDevice, forgetGrowthDevice, readSnap, writeSnap, type GrowthSnap } from "./growthClient";

// 성장 기억은 계정별 (154, 3차 QA T12) — 같은 기기에서 계정을 바꾸면 앞 계정 값과 견주지 않는다
const SNAP: GrowthSnap = { character: "sangu", total: 40, level: 3, stage: 1, into: 5, need: 20, max: false, branch: null };

beforeEach(() => localStorage.clear());

describe("claimGrowthDevice", () => {
  it("같은 계정이면 기억을 그대로 둔다", () => {
    claimGrowthDevice("a");
    writeSnap(SNAP);
    localStorage.setItem("mukeat-growth-seen", "sangu:1");
    claimGrowthDevice("a");
    expect(readSnap()).toEqual(SNAP);
    expect(localStorage.getItem("mukeat-growth-seen")).toBe("sangu:1");
  });

  it("다른 계정이면 지난 값 · 본 단계를 지우고 주인을 바꾼다", () => {
    claimGrowthDevice("a");
    writeSnap(SNAP);
    localStorage.setItem("mukeat-growth-seen", "sangu:1");
    claimGrowthDevice("b");
    expect(readSnap()).toBeNull();
    expect(localStorage.getItem("mukeat-growth-seen")).toBeNull();
    expect(localStorage.getItem("mukeat-growth-user")).toBe("b");
  });

  it("주인이 없던 옛 기억도 처음 한 번은 지운다 — 누구 것인지 몰라서", () => {
    writeSnap(SNAP);
    claimGrowthDevice("a");
    expect(readSnap()).toBeNull();
  });

  it("로그아웃하면 주인 · 기억 모두 지운다", () => {
    claimGrowthDevice("a");
    writeSnap(SNAP);
    forgetGrowthDevice();
    expect(readSnap()).toBeNull();
    expect(localStorage.getItem("mukeat-growth-user")).toBeNull();
  });
});
