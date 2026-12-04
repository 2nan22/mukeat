import { describe, expect, it } from "vitest";
import { openStatus, parseDayDesc, type OpenDay } from "./openHours";

const day = (d: number, hours: string | null, breaks: string[] = [], off = false, weekday = "금"): OpenDay => ({ month: 12, day: d, weekday, hours, breaks, off });
// 한국 시간 2026-12-04 hh:mm
const at = (hh: number, mm = 0, d = 4) => new Date(Date.UTC(2026, 11, d, hh - 9, mm));

describe("openStatus", () => {
  const days = [day(4, "11:00 ~ 22:00", ["15:00 ~ 17:00 브레이크타임"]), day(5, null, [], true)];
  it("영업 전 · 영업 중 · 브레이크타임 · 영업 끝", () => {
    expect(openStatus(days, at(10, 30))).toEqual({ label: "영업 전", info: "11:00 오픈", open: false });
    expect(openStatus(days, at(12))).toEqual({ label: "영업 중", info: "22:00까지", open: true });
    expect(openStatus(days, at(15, 30))).toEqual({ label: "브레이크타임", info: "17:00 오픈", open: false });
    expect(openStatus(days, at(22))).toEqual({ label: "영업 끝", info: null, open: false });
  });
  it("휴무일", () => {
    expect(openStatus(days, at(12, 0, 5))).toEqual({ label: "오늘 휴무", info: null, open: false });
  });
  it("새벽까지 여는 곳은 다음 날 새벽에도 영업 중", () => {
    const late = [day(4, "17:00 ~ 02:00"), day(5, null, [], true)];
    expect(openStatus(late, at(23))).toEqual({ label: "영업 중", info: "02:00까지", open: true });
    expect(openStatus(late, at(1, 0, 5))).toEqual({ label: "영업 중", info: "02:00까지", open: true });
    expect(openStatus(late, at(3, 0, 5))).toEqual({ label: "오늘 휴무", info: null, open: false });
  });
  it("오늘 정보가 없거나 읽을 수 없으면 상태 없음", () => {
    expect(openStatus(days, at(12, 0, 9))).toBeNull();
    expect(openStatus([day(4, "24시간 영업")], at(12))).toBeNull();
  });
});

describe("parseDayDesc", () => {
  it("요일과 날짜", () => {
    expect(parseDayDesc("금(12/4)")).toEqual({ weekday: "금", month: 12, day: 4 });
    expect(parseDayDesc("이상한 값")).toBeNull();
  });
});
