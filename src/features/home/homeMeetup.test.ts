import { describe, expect, it } from "vitest";
import { homeNotices, homeTools, type HomeMeetup } from "./homeMeetup";

const none: HomeMeetup = { invites: { count: 0, meetupId: null, host: null }, next: null };
const now = new Date("2026-11-28T03:00:00Z").getTime();

describe("homeTools", () => {
  it("네 칸, 주황은 뭐 먹지 하나", () => {
    const tools = homeTools({ empty: false });
    expect(tools.filter((t) => t.primary).map((t) => t.title)).toEqual(["뭐 먹지"]);
    expect(tools.map((t) => t.href)).toEqual(["/eat", "/meet/new", "/lists/new", "/import"]);
  });
  it("저장 0곳이면 가져오기 칸 없이 세 칸 모두 회색 — 가져오기 카드가 주황", () => {
    const tools = homeTools({ empty: true });
    expect(tools.some((t) => t.primary)).toBe(false);
    expect(tools.map((t) => t.href)).toEqual(["/eat", "/meet/new", "/lists/new"]);
  });
});

describe("homeNotices", () => {
  it("아무것도 없으면 줄 없음", () => {
    expect(homeNotices({ meetup: none, visitTags: 0, now })).toEqual([]);
  });
  it("초대 · 함께 방문 요청은 답할 줄", () => {
    const got = homeNotices({ meetup: { ...none, invites: { count: 1, meetupId: "m1", host: "민지" } }, visitTags: 2, now });
    expect(got).toEqual([
      { href: "/meet/m1", text: "민지님이 약속에 초대했어요", answer: true },
      { href: "/visits", text: "함께 방문 요청 2개", answer: true },
    ]);
    expect(homeNotices({ meetup: { ...none, invites: { count: 3, meetupId: "m1", host: "민지" } }, visitTags: 0, now })[0]).toMatchObject({ href: "/meet", text: "받은 약속 초대 3개" });
  });
  it("다음 약속 — 이름이 없으면 상세 · 목록과 같은 자동 이름", () => {
    const next = { id: "m2", title: null, purpose: "meal" as const, startsAt: "2026-11-29T10:00:00Z", others: ["준호", "민지"] };
    expect(homeNotices({ meetup: { ...none, next }, visitTags: 0, now })[0]).toEqual({ href: "/meet/m2", text: "내일 저녁 7:00, 민지님 외 1명과 식사", answer: false });
    expect(homeNotices({ meetup: { ...none, next: { ...next, title: "팀 회식", startsAt: null } }, visitTags: 0, now })[0].text).toBe("시간 미정, 팀 회식");
  });
});
