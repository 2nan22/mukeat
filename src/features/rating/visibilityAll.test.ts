import { describe, expect, it } from "vitest";
import { widenedCount } from "./VisibilityAll";

describe("widenedCount", () => {
  const now = { private: 5, followers: 3, public: 2 };
  it("전체 공개로 가면 비공개와 팔로워 공개였던 곳", () => expect(widenedCount(now, "public")).toBe(8));
  it("팔로워 공개로 가면 비공개였던 곳만", () => expect(widenedCount(now, "followers")).toBe(5));
  it("비공개로 좁히거나 고르지 않았으면 0", () => {
    expect(widenedCount(now, "private")).toBe(0);
    expect(widenedCount(now, null)).toBe(0);
  });
});
