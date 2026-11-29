import { describe, expect, it } from "vitest";
import { kstInputParts, kstRangeToIso, meetListWhen, meetShort, meetWhen, timeRange } from "./meetTime";

// 2026-11-24 23:00 KST
const NOW = Date.UTC(2026, 10, 24, 14, 0);

describe("약속 시간 표기 (67)", () => {
  it("같은 때면 끝은 시각만", () => {
    expect(timeRange(19 * 60, 21 * 60 + 30)).toBe("저녁 7:00 ~ 9:30");
    expect(timeRange(20 * 60, 23 * 60)).toBe("저녁 8:00 ~ 밤 11:00");
  });
  it("내일 · 요일 · 자정 넘김", () => {
    expect(meetWhen("2026-11-25T10:00:00.000Z", "2026-11-25T12:30:00.000Z", NOW)).toBe("내일 25일(수) 저녁 7:00 ~ 9:30");
    expect(meetWhen("2026-11-25T14:00:00.000Z", "2026-11-25T16:00:00.000Z", NOW)).toBe("내일 25일(수) 밤 11:00 ~ 새벽 1:00");
    expect(meetWhen("2026-11-28T03:00:00.000Z", null, NOW)).toBe("11월 28일(토) 점심 12:00");
  });
});

describe("meetShort", () => {
  const now = new Date("2026-11-28T03:00:00Z").getTime(); // 한국 28일 낮
  it("사흘 안은 오늘 · 내일 · 모레", () => {
    expect(meetShort("2026-11-29T10:00:00Z", now)).toEqual({ day: "내일", part: "저녁", clock: "7:00" });
    expect(meetShort("2026-11-28T03:30:00Z", now)).toEqual({ day: "오늘", part: "점심", clock: "12:30" });
  });
  it("그 밖은 날짜 · 시간 미정은 null", () => {
    expect(meetShort("2026-12-03T10:00:00Z", now)?.day).toBe("12월 3일(목)");
    expect(meetShort(null, now)).toBeNull();
  });
});

describe("meetListWhen", () => {
  it("오전 · 오후 대신 때로 — 목록도 다른 화면과 같은 말", () => {
    expect(meetListWhen("2026-11-29T10:00:00Z", false)).toBe("11월 29일(일) 저녁 7:00");
    expect(meetListWhen("2026-11-29T10:00:00Z", true)).toBe("저녁 7:00");
    expect(meetListWhen("2026-11-29T03:30:00Z", true)).toBe("점심 12:30");
  });
});

describe("약속 시간 입력칸 (109)", () => {
  it("저장 시각 → 한국 날짜 · 시각", () => {
    expect(kstInputParts("2026-11-29T10:30:00Z")).toEqual({ date: "2026-11-29", time: "19:30" });
  });
  it("입력 → 저장 시각, 끝이 이르면 다음 날", () => {
    expect(kstRangeToIso("2026-11-29", "19:00", "21:30")).toEqual({ startsAt: "2026-11-29T10:00:00.000Z", endsAt: "2026-11-29T12:30:00.000Z" });
    expect(kstRangeToIso("2026-11-29", "23:00", "01:00")?.endsAt).toBe("2026-11-29T16:00:00.000Z");
    expect(kstRangeToIso("bad", "19:00", "21:00")).toBeNull();
  });
});
