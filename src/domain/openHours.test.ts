import { describe, expect, it } from "vitest";
import { extraOffs, groupHours, openStatus, parseDayDesc, type OpenDay } from "./openHours";

const day = (d: number, hours: string | null, breaks: string[] = [], off = false, weekday = "금"): OpenDay => ({ month: 12, day: d, weekday, hours, breaks, off });
// 한국 시간 2026-12-04 hh:mm
const at = (hh: number, mm = 0, d = 4) => new Date(Date.UTC(2026, 11, d, hh - 9, mm));

describe("openStatus", () => {
  const days = [day(4, "11:00 ~ 22:00", ["15:00 ~ 17:00 브레이크타임"]), day(5, null, [], true)];
  it("영업 전 · 영업 중 · 브레이크타임 · 영업 끝", () => {
    expect(openStatus(days, at(10, 30))).toEqual({ kind: "before", label: "영업 전", info: "11:00 오픈", open: false });
    expect(openStatus(days, at(12))).toEqual({ kind: "open", label: "영업 중", info: "22:00까지", open: true });
    expect(openStatus(days, at(15, 30))).toEqual({ kind: "break", label: "브레이크타임", info: "17:00 오픈", open: false });
    expect(openStatus(days, at(22))).toEqual({ kind: "closed", label: "영업 종료", info: null, open: false });
  });
  it("휴무일", () => {
    expect(openStatus(days, at(12, 0, 5))).toEqual({ kind: "off", label: "오늘 휴무", info: null, open: false });
  });
  it("새벽까지 여는 곳은 다음 날 새벽에도 영업 중", () => {
    const late = [day(4, "17:00 ~ 02:00"), day(5, null, [], true)];
    expect(openStatus(late, at(23))).toEqual({ kind: "open", label: "영업 중", info: "02:00까지", open: true });
    expect(openStatus(late, at(0, 30, 5))).toEqual({ kind: "open", label: "영업 중", info: "02:00까지", open: true });
    expect(openStatus(late, at(1, 0, 5))).toEqual({ kind: "closing", label: "곧 영업 종료", info: "02:00까지", open: true });
    expect(openStatus(late, at(3, 0, 5))).toEqual({ kind: "off", label: "오늘 휴무", info: null, open: false });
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

describe("영업 종료 뒤 다음 영업 (145)", () => {
  it("내일 · N요일", () => {
    const days = [day(4, "11:00 ~ 22:00"), day(5, "11:00 ~ 22:00", [], false, "토")];
    expect(openStatus(days, at(23))).toEqual({ kind: "closed", label: "영업 종료", info: "내일 11:00 오픈", open: false });
    const skip = [day(4, "11:00 ~ 22:00"), day(5, null, [], true, "토"), day(6, "12:00 ~ 20:00", [], false, "일")];
    expect(openStatus(skip, at(23))?.info).toBe("일요일 12:00 오픈");
    expect(openStatus([day(4, "11:00 ~ 22:00")], at(23))?.info).toBeNull();
  });
});

describe("groupHours", () => {
  const six = ["월", "화", "수", "목", "금", "토"].map((weekday) => ({ weekday, hours: "11:00 ~ 22:00", breaks: ["15:00 ~ 17:00 브레이크타임"] }));
  const week = [day(4, "11:00 ~ 22:00"), day(6, null, [], true, "일"), day(9, null, [], true, "수")];
  it("같은 시간 요일 묶기 · 정기 휴무 · 이날만 휴무", () => {
    const { groups, dayOffs } = groupHours(six, week, { month: 12, day: 4 });
    expect(groups).toEqual([
      { label: "월 ~ 토", hours: "11:00 ~ 22:00", breaks: ["브레이크타임 15:00 ~ 17:00"], lastOrder: null, today: true },
      { label: "일", hours: null, breaks: [], lastOrder: null, today: false },
    ]);
    expect(dayOffs).toEqual([{ label: "12/9 (수)", today: false }]);
  });
  it("떨어진 요일은 쉼표 · 7일이면 매일", () => {
    const mixed = [...six.filter((w) => w.weekday !== "화"), { weekday: "화", hours: "17:00 ~ 23:00", breaks: [] }, { weekday: "일", hours: "17:00 ~ 23:00", breaks: [] }];
    expect(groupHours(mixed, [], { month: 1, day: 1 }).groups.map((g) => g.label)).toEqual(["월, 수 ~ 토", "화, 일"]);
    const all = [...six, { weekday: "일", hours: "11:00 ~ 22:00", breaks: ["15:00 ~ 17:00 브레이크타임"] }];
    expect(groupHours(all, [], { month: 1, day: 1 }).groups.map((g) => g.label)).toEqual(["매일"]);
  });
});

describe("extraOffs", () => {
  it("매주 빼고 나머지", () => {
    expect(extraOffs("매주 일요일, 1월1일, 설전날")).toEqual(["1월 1일", "설 전날"]);
    expect(extraOffs("매주 일요일, 1월1일, 설전날, 설당일, 설다음날, 추석전날, 추석당일, 추석다음날")).toEqual(["1월 1일", "설 연휴", "추석 연휴"]);
    expect(extraOffs(null)).toEqual([]);
  });
});

describe("곧 영업 종료 · 라스트오더 (147)", () => {
  const lo = (d: number, hours: string, breaks: string[], lastOrders: string[]): OpenDay => ({ ...day(d, hours, breaks), lastOrders });
  const days = [lo(4, "11:00 ~ 22:00", ["15:00 ~ 17:00 브레이크타임"], ["14:30 라스트오더", "21:00 라스트오더"])];
  it("라스트오더 30분 전부터 · 지나면 주문 마감", () => {
    expect(openStatus(days, at(20, 0))).toEqual({ kind: "open", label: "영업 중", info: "22:00까지", open: true });
    expect(openStatus(days, at(20, 40))).toEqual({ kind: "closing", label: "곧 영업 종료", info: "21:00 라스트오더", open: true });
    expect(openStatus(days, at(21, 10))).toEqual({ kind: "closing", label: "곧 영업 종료", info: "주문 마감, 22:00까지", open: true });
  });
  it("브레이크타임 앞도 같은 규칙", () => {
    expect(openStatus(days, at(14, 10))).toEqual({ kind: "closing", label: "곧 브레이크타임", info: "14:30 라스트오더", open: true });
    expect(openStatus(days, at(14, 40))?.info).toBe("주문 마감, 15:00까지");
    expect(openStatus(days, at(17, 30))?.kind).toBe("open");
  });
  it("라스트오더가 없으면 닫기 1시간 전부터", () => {
    const plain = [day(4, "11:00 ~ 22:00")];
    expect(openStatus(plain, at(20, 59))?.kind).toBe("open");
    expect(openStatus(plain, at(21, 0))).toEqual({ kind: "closing", label: "곧 영업 종료", info: "22:00까지", open: true });
  });
  it("새벽까지 여는 곳의 새벽 라스트오더", () => {
    const late = [lo(4, "17:00 ~ 02:00", [], ["01:30 라스트오더"]), day(5, null, [], true)];
    expect(openStatus(late, at(23))?.kind).toBe("open");
    expect(openStatus(late, at(1, 10, 5))).toEqual({ kind: "closing", label: "곧 영업 종료", info: "01:30 라스트오더", open: true });
  });
  it("표에는 라스트오더 줄", () => {
    const w = ["월", "화"].map((weekday) => ({ weekday, hours: "11:00 ~ 22:00", breaks: [], lastOrders: ["21:00 라스트오더"] }));
    expect(groupHours(w, [], { month: 1, day: 1 }).groups[0].lastOrder).toBe("라스트오더 21:00");
  });
});
