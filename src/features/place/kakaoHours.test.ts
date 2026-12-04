import { describe, expect, it } from "vitest";
import { parseKakaoHours } from "./hours";
import sample from "./kakaoHours.fixture.json";

describe("parseKakaoHours", () => {
  it("오늘부터 7일 · 휴무 · 정기 휴무 안내", () => {
    const h = parseKakaoHours(sample)!;
    expect(h.days).toHaveLength(7);
    expect(h.days[0]).toEqual({ weekday: "금", month: 12, day: 4, hours: "11:00 ~ 22:00", breaks: ["15:00 ~ 17:00 브레이크타임"], off: false });
    expect(h.days.find((d) => d.weekday === "일")).toMatchObject({ off: true, hours: null });
    expect(h.offInfo).toContain("매주 일요일");
    expect(h.weekly.map((w) => w.weekday)).toEqual(["월", "화", "수", "목", "금", "토"]);
    expect(h.weekly[0]).toEqual({ weekday: "월", hours: "11:00 ~ 22:00", breaks: ["15:00 ~ 17:00 브레이크타임"] });
  });
  it("영업시간이 없으면 null", () => {
    expect(parseKakaoHours({})).toBeNull();
    expect(parseKakaoHours(null)).toBeNull();
  });
});
