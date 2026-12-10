import { describe, expect, it } from "vitest";
import { isRecapSeason, isRecapYear, pastRecapYear, recapYear, summarizeRecap, type RecapLists, type RecapRow } from "./recap";
import { shareHeadline, shareSections } from "./shareImage";

const row = (o: Partial<RecapRow>): RecapRow => ({
  placeId: o.placeId ?? Math.random().toString(36),
  name: o.name ?? "가게",
  tier: o.tier ?? "two",
  cuisine: o.cuisine ?? "korean",
  address: o.address ?? "서울특별시 마포구 양화로 1",
  ratedAt: o.ratedAt === undefined ? "2026-05-01T03:00:00Z" : o.ratedAt,
  savedAt: o.savedAt ?? "2026-05-01T03:00:00Z",
  tierRank: o.tierRank ?? null,
  isPrivate: o.isPrivate ?? false,
});

describe("결산 철 · 해", () => {
  it("12월은 올해, 1월은 지난해", () => {
    expect(recapYear(new Date("2026-12-10T03:00:00Z"))).toBe(2026);
    expect(recapYear(new Date("2027-01-10T03:00:00Z"))).toBe(2026);
  });
  it("12 · 1월만 결산 철 (한국 시간)", () => {
    expect(isRecapSeason(new Date("2026-11-30T14:59:00Z"))).toBe(false);
    expect(isRecapSeason(new Date("2026-11-30T15:00:00Z"))).toBe(true);
    expect(isRecapSeason(new Date("2027-02-01T03:00:00Z"))).toBe(false);
  });
  it("철이 지나면 지난 결산 — 결산을 낸 해부터", () => {
    expect(pastRecapYear(new Date("2026-11-20T03:00:00Z"))).toBeNull();
    expect(pastRecapYear(new Date("2027-01-20T03:00:00Z"))).toBeNull();
    expect(pastRecapYear(new Date("2027-03-01T03:00:00Z"))).toBe(2026);
  });
  it("열 수 있는 해 — 아직 안 온 결산 · 결산 전 해는 못 연다", () => {
    expect(isRecapYear(2026, new Date("2026-11-20T03:00:00Z"))).toBe(false);
    expect(isRecapYear(2026, new Date("2026-12-02T03:00:00Z"))).toBe(true);
    expect(isRecapYear(2026, new Date("2027-06-02T03:00:00Z"))).toBe(true);
    expect(isRecapYear(2027, new Date("2027-06-02T03:00:00Z"))).toBe(false);
    expect(isRecapYear(2025, new Date("2026-12-02T03:00:00Z"))).toBe(false);
  });
});

describe("summarizeRecap", () => {
  it("올해 등급을 매긴 곳만 세고 평가 전 · 가고 싶은 곳은 뺀다", () => {
    const r = summarizeRecap(
      [
        row({}),
        row({ ratedAt: "2025-12-31T14:00:00Z", savedAt: "2025-12-31T14:00:00Z" }),
        row({ ratedAt: "2025-12-31T16:00:00Z" }),
        row({ tier: "unrated", ratedAt: null }),
        row({ tier: "wantToGo", ratedAt: null }),
      ],
      2026,
    );
    expect(r.rated).toBe(2);
    expect(r.saved).toBe(4);
    expect(r.unrated).toBe(1);
    expect(r.full).toBe(false);
  });
  it("10곳부터 전체 카드", () => {
    expect(summarizeRecap(Array.from({ length: 10 }, () => row({})), 2026).full).toBe(true);
  });
  it("나만의 맛집 순위는 정한 순위대로 3곳, 순위가 없으면 뒤에 최근 것부터", () => {
    const r = summarizeRecap(
      [
        row({ tier: "three", name: "가", tierRank: 3 }),
        row({ tier: "three", name: "나", tierRank: 0 }),
        row({ tier: "three", name: "다", ratedAt: "2026-02-01T00:00:00Z" }),
        row({ tier: "three", name: "라", ratedAt: "2026-09-01T00:00:00Z" }),
      ],
      2026,
    );
    expect(r.ranking.map((p) => p.name)).toEqual(["나", "가", "라"]);
  });
  it("음식 · 동네는 두 곳 이상인 것만 상위 3, 기타 업종은 뺀다", () => {
    const r = summarizeRecap(
      [row({ cuisine: "japanese" }), row({ cuisine: "japanese" }), row({ cuisine: "chinese" }), row({ cuisine: "other" }), row({ cuisine: "other", address: "부산광역시 해운대구 1" })],
      2026,
    );
    expect(r.cuisines).toEqual([{ cuisine: "japanese", count: 2 }]);
    expect(r.regions).toEqual([{ region: "서울 마포구", count: 4 }]);
    expect(summarizeRecap([row({ cuisine: "japanese" })], 2026).cuisines).toEqual([]);
  });
});

// 평가 10곳 미만 리스트판 (183) — 리스트 숫자는 그때만, 이미지는 전체 공개 리스트 이름만
describe("결산 리스트판", () => {
  const lists: RecapLists = {
    made: 4,
    added: 58,
    savedOthers: 3,
    savers: 7,
    likers: 5,
    topSaved: "비 오는 날 국물",
    filled: [
      { id: "a", name: "성수 점심", count: 21, isPublic: true },
      { id: "b", name: "회사 근처", count: 14, isPublic: false },
      { id: "c", name: "주말 데이트", count: 9, isPublic: true },
    ],
  };
  const opts = { regions: false, people: false, lists: true };

  it("10곳 미만에만 리스트 숫자를 붙인다", () => {
    expect(summarizeRecap([row({})], 2026, [], lists).lists).toEqual(lists);
    expect(summarizeRecap(Array.from({ length: 10 }, () => row({})), 2026, [], lists).lists).toBeNull();
  });
  it("이미지 큰 숫자는 만든 리스트, 이름은 전체 공개만 · 받은 저장 · 좋아요 숫자는 없음", () => {
    const r = summarizeRecap([row({ tier: "three" })], 2026, [], lists);
    expect(shareHeadline(r)).toEqual({ label: "올해 만든 리스트", value: "4개" });
    const sections = shareSections(r, opts);
    expect(sections).toEqual([{ label: "가장 많이 채운 리스트", items: ["성수 점심", "주말 데이트"] }]);
    expect(JSON.stringify(sections)).not.toMatch(/7|5명|저장/);
  });
  it("이름 넣기를 끄면 리스트 칸 없음 · 순위는 리스트판에 안 넣음", () => {
    const r = summarizeRecap([row({ tier: "three" })], 2026, [], lists);
    expect(r.ranking).toHaveLength(1);
    expect(shareSections(r, { ...opts, lists: false })).toEqual([]);
  });
  it("만든 리스트 0개면 큰 숫자는 등급 그대로", () => {
    const r = summarizeRecap([row({ cuisine: "japanese" }), row({ cuisine: "japanese" })], 2026, [], { ...lists, made: 0 });
    expect(shareHeadline(r)).toEqual({ label: "올해 등급을 매긴 곳", value: "2곳" });
    expect(shareSections(r, opts).map((s) => s.label)).toEqual(["가장 많이 채운 리스트", "많이 찾은 음식 종류"]);
  });
  it("10곳 이상은 예전 이미지 그대로", () => {
    const r = summarizeRecap(Array.from({ length: 10 }, () => row({ cuisine: "japanese" })), 2026, [], lists);
    expect(shareHeadline(r).label).toBe("올해 등급을 매긴 곳");
    expect(shareSections(r, opts).map((s) => s.label)).toEqual(["많이 찾은 음식 종류"]);
  });
});
