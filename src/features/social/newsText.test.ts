import { describe, expect, it } from "vitest";
import { newsDateLabel, newsRest, newsSentence } from "./newsText";

describe("리스트 소식 문장 (176)", () => {
  it("종류마다 문장", () => {
    expect(newsSentence({ kind: "created", added: 0, lists: [] })).toBe("리스트를 만들었어요");
    expect(newsSentence({ kind: "added", added: 3, lists: [] })).toBe("리스트에 3곳을 담았어요");
    expect(newsSentence({ kind: "bundle", added: 3, lists: [{ id: "a", name: "a", count: 3 }, { id: "b", name: "b", count: 3 }, { id: "c", name: "c", count: 4 }] })).toBe("리스트 3개를 공개했어요");
  });
  it("외 N곳 — 담기는 그날 담은 곳, 만들기는 전체", () => {
    const places = [1, 2, 3].map((i) => ({ placeId: `${i}`, name: `${i}`, cuisine: "korean" as const, foodKind: null }));
    expect(newsRest({ kind: "added", added: 5, total: 27, places })).toBe(2);
    expect(newsRest({ kind: "created", added: 0, total: 8, places })).toBe(5);
    expect(newsRest({ kind: "added", added: 3, total: 27, places })).toBe(0);
  });
  it("오늘 · 어제 · 그 뒤 날짜 (한국 시간)", () => {
    const now = new Date("2026-12-10T03:00:00Z"); // 한국 12월 10일 낮
    expect(newsDateLabel("2026-12-09T16:00:00Z", now)).toBe("오늘"); // 한국 10일 01시
    expect(newsDateLabel("2026-12-09T14:00:00Z", now)).toBe("어제"); // 한국 9일 23시
    expect(newsDateLabel("2026-12-08T03:00:00Z", now)).toBe("12월 8일");
  });
});
