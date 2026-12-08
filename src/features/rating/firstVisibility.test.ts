import { describe, expect, it } from "vitest";
import { TIERS } from "@/domain/tier";
import { asksFirstVisibility } from "./firstVisibility";

describe("asksFirstVisibility — 첫 숟가락 시트", () => {
  it("기본값이 없으면 3 · 2 · 1숟가락 · 추천 안 함에만", () => {
    expect(TIERS.filter((t) => asksFirstVisibility(null, t))).toEqual(["three", "two", "one", "notRecommended"]);
  });

  it("기본값이 있으면 어떤 등급에도 안 띄움", () => {
    for (const v of ["private", "followers", "public"] as const) expect(TIERS.some((t) => asksFirstVisibility(v, t))).toBe(false);
  });
});
