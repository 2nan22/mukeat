import { describe, expect, it } from "vitest";
import { autoMeetupTitle, cleanMeetupTitle } from "./meetup";

describe("cleanMeetupTitle", () => {
  it("공백을 하나로 · 비면 null", () => {
    expect(cleanMeetupTitle("  금요일   팀 회식 ")).toBe("금요일 팀 회식");
    expect(cleanMeetupTitle("   ")).toBeNull();
    expect(cleanMeetupTitle("​​")).toBeNull();
    expect(cleanMeetupTitle(null)).toBeNull();
  });
  it("DB 제약이 보이지 않는 글자로 보는 것만이면 null (156, 3차 QA T08)", () => {
    expect(cleanMeetupTitle("\u3164\u3164")).toBeNull();
    expect(cleanMeetupTitle("\u115F\u1160")).toBeNull();
    expect(cleanMeetupTitle("\u200D\u200E\u200F")).toBeNull();
    expect(cleanMeetupTitle("\u00A0\u3164 \u200D\u0085")).toBeNull();
    expect(cleanMeetupTitle("\u3164모임")).toBe("\u3164모임");
  });
  it("30글자로 자르되 이모지를 반쪽 내지 않는다 · 묶음 이모지는 그대로", () => {
    expect(Array.from(cleanMeetupTitle("가".repeat(29) + "🍜🍜")!)).toHaveLength(30);
    expect(cleanMeetupTitle("👨‍👩‍👧 모임")).toBe("👨‍👩‍👧 모임");
  });
});

describe("autoMeetupTitle", () => {
  it("혼자면 목적만, 함께면 가나다순 첫 사람과", () => {
    expect(autoMeetupTitle("식사", [])).toBe("식사 약속");
    expect(autoMeetupTitle("식사", ["준호"])).toBe("준호님과 식사");
    expect(autoMeetupTitle("술 한잔", ["준호", "민지", "서연"])).toBe("민지님 외 2명과 술 한잔");
  });
});
