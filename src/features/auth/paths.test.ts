import { describe, expect, it } from "vitest";
import { isProtectedPath, isPublicView, listIntent, placeIntent, safeNextPath } from "./paths";

describe("isProtectedPath", () => {
  it("보호 경로와 그 하위만 막는다", () => {
    expect(isProtectedPath("/home")).toBe(true);
    expect(isProtectedPath("/home/lists")).toBe(true);
    expect(isProtectedPath("/homework")).toBe(false);
    expect(isProtectedPath("/onboarding/nickname")).toBe(true);
    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath("/meet/new")).toBe(true);
    expect(isProtectedPath("/m/abc")).toBe(false);
    expect(isProtectedPath("/l/abc")).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("외부 주소로는 보내지 않는다", () => {
    expect(safeNextPath("/home/lists")).toBe("/home/lists");
    expect(safeNextPath("https://evil.example")).toBe("/home");
    expect(safeNextPath("//evil.example")).toBe("/home");
    expect(safeNextPath("/\\evil.example")).toBe("/home");
    expect(safeNextPath(null)).toBe("/home");
  });

  it("탭 · 줄바꿈이 섞여 브라우저가 외부 주소로 풀 값은 거절한다", () => {
    for (const bad of ["/\t/evil.example", "/\n/evil.example", "/\r//evil.example"]) {
      expect(safeNextPath(bad)).toBe("/home");
      expect(new URL(safeNextPath(bad), "http://localhost").host).toBe("localhost");
    }
  });

  it("같은 사이트 경로는 검색어 · 조각까지 그대로 둔다", () => {
    expect(safeNextPath("/l/abc?x=1#top")).toBe("/l/abc?x=1#top");
    expect(safeNextPath("/onboarding/import")).toBe("/onboarding/import");
  });
});

describe("safeNextPath — 풀면 '//' 가 되는 경로 (97 R01)", () => {
  it("점 경로로 다른 사이트를 만들지 못한다", () => {
    for (const n of ["/..//evil.example", "/.//evil.example", "/%2e%2e//evil.example", "/x/..//evil.example"]) expect(safeNextPath(n)).toBe("/home");
  });
  it("보통 경로는 그대로", () => {
    expect(safeNextPath("/meet/abc?x=1")).toBe("/meet/abc?x=1");
  });
});

// 117 — 가게 상세만 로그인 없이, 그 아래 화면(댓글)은 그대로 막음
describe("isPublicView · placeIntent", () => {
  it("가게 상세 주소만 공개", () => {
    expect(isPublicView("/p/378f7634-7f46-4023-b0cc-58d22926b61b")).toBe(true);
    expect(isPublicView("/p/378f7634-7f46-4023-b0cc-58d22926b61b/r/378f7634-7f46-4023-b0cc-58d22926b61b")).toBe(false);
    expect(isPublicView("/p/378f7634-7f46-4023-b0cc-58d22926b61b/opengraph-image")).toBe(true);
    expect(isPublicView("/p/abc")).toBe(false);
    expect(isPublicView("/map")).toBe(false);
  });
  it("정한 이어 하기만 받음", () => {
    expect(placeIntent("save")).toBe("save");
    expect(placeIntent("list")).toBe("list");
    expect(placeIntent("rate")).toBe("rate");
    expect(placeIntent("delete")).toBeNull();
    expect(placeIntent(["save"])).toBeNull();
  });
});

describe("listIntent — 공유 리스트 저장 · 좋아요 · 별로예요", () => {
  it("리스트 일만 받고 가게 일 · 다른 값은 거절", () => {
    expect(listIntent("savelist")).toBe("savelist");
    expect(listIntent("like")).toBe("like");
    expect(listIntent("dislike")).toBe("dislike");
    expect(listIntent("save")).toBeNull();
    expect(listIntent(["savelist"])).toBeNull();
    expect(listIntent(undefined)).toBeNull();
  });
});
