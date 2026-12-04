import { describe, expect, it } from "vitest";
import { parseKakaoHours } from "./hours";
import sample from "./kakaoHours.fixture.json";

describe("parseKakaoHours", () => {
  it("오늘부터 7일 · 휴무 · 정기 휴무 안내", () => {
    const h = parseKakaoHours(sample)!;
    expect(h.days).toHaveLength(7);
    expect(h.days[0]).toEqual({ weekday: "금", month: 12, day: 4, hours: "11:00 ~ 22:00", breaks: ["15:00 ~ 17:00 브레이크타임"], lastOrders: [], off: false });
    expect(h.days.find((d) => d.weekday === "일")).toMatchObject({ off: true, hours: null });
    expect(h.offInfo).toContain("매주 일요일");
    expect(h.weekly.map((w) => w.weekday)).toEqual(["월", "화", "수", "목", "금", "토"]);
    expect(h.weekly[0]).toEqual({ weekday: "월", hours: "11:00 ~ 22:00", breaks: ["15:00 ~ 17:00 브레이크타임"], lastOrders: [] });
  });
  it("영업시간이 없으면 null", () => {
    expect(parseKakaoHours({})).toBeNull();
    expect(parseKakaoHours(null)).toBeNull();
  });
});

describe("매일 · 라스트오더 (147)", () => {
  it("매일은 일곱 요일로 · 라스트오더 읽기", () => {
    const on = { start_end_time_desc: "10:30 ~ 21:00", last_order_times_desc: ["20:30 라스트오더"] };
    const json = { open_hours: { week_from_today: { week_periods: [{ days: [{ day_of_the_week_desc: "금(12/4)", on_days: on }] }] }, all: { periods: [{ days: [{ day_of_the_week: "매일", on_days: on }] }] } } };
    const hours = parseKakaoHours(json)!;
    expect(hours.days[0].lastOrders).toEqual(["20:30 라스트오더"]);
    expect(hours.weekly.map((w) => w.weekday)).toEqual(["월", "화", "수", "목", "금", "토", "일"]);
  });
});

describe("기본 영업시간 없는 곳 (147)", () => {
  it("7일 줄로 요일 표", () => {
    const desc = ["금(12/4)", "토(12/5)", "일(12/6)", "월(12/7)", "화(12/8)", "수(12/9)", "목(12/10)"];
    const days = desc.map((d, i) => (i === 3 ? { day_of_the_week_desc: d, off_days_desc: "휴무일" } : { day_of_the_week_desc: d, on_days: { start_end_time_desc: "11:00 ~ 22:00" } }));
    const hours = parseKakaoHours({ open_hours: { week_from_today: { week_periods: [{ days }] } } })!;
    expect(hours.weekly.map((w) => w.weekday)).toEqual(["금", "토", "일", "화", "수", "목"]);
  });
});
