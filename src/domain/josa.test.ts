import { describe, expect, it } from "vitest";
import { withObject } from "./josa";

describe("withObject", () => {
  it("받침이 있으면 을, 없으면 를", () => {
    expect(withObject("우동집")).toBe("우동집을");
    expect(withObject("카페")).toBe("카페를");
    expect(withObject("CAFE")).toBe("CAFE를");
  });
});
