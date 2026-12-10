import { describe, expect, it } from "vitest";
import { subjectJosa, withObject } from "./josa";

describe("withObject", () => {
  it("받침이 있으면 을, 없으면 를", () => {
    expect(withObject("우동집")).toBe("우동집을");
    expect(withObject("카페")).toBe("카페를");
    expect(withObject("CAFE")).toBe("CAFE를");
  });
});

describe("subjectJosa", () => {
  it("받침이 있으면 이, 없으면 가", () => {
    expect(subjectJosa("비 오는 날 국물")).toBe("이");
    expect(subjectJosa("주말 데이트")).toBe("가");
    expect(subjectJosa("BBQ")).toBe("가");
  });
});
