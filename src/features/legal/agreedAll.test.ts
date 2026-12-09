import { describe, expect, it } from "vitest";
import { agreedAll, pendingRevisions, REVISIONS, revisedDocName, revisedItems, revisionReason, severalVersions, TERMS_VERSION } from "./legal";

const form = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

describe("agreedAll", () => {
  it("모든 항목을 체크하면 통과", () => {
    expect(agreedAll(form({ agree_items: "age,terms,privacy", agree_age: "on", agree_terms: "on", agree_privacy: "on" }), ["age", "terms", "privacy"])).toBe(true);
  });
  it("하나라도 빠지면 실패", () => {
    expect(agreedAll(form({ agree_items: "age,terms,privacy", agree_age: "on", agree_terms: "on" }), ["age", "terms", "privacy"])).toBe(false);
  });
  it("필수 항목을 목록에서 빼도 실패", () => {
    expect(agreedAll(form({ agree_items: "terms", agree_terms: "on" }), ["age", "terms", "privacy"])).toBe(false);
  });
  it("개정 동의는 이용약관만", () => {
    expect(agreedAll(form({ agree_items: "terms", agree_terms: "on" }))).toBe(true);
  });
  it("목록이 없거나 모르는 항목이면 실패", () => {
    expect(agreedAll(form({}))).toBe(false);
    expect(agreedAll(form({ agree_items: "terms,x", agree_terms: "on", agree_x: "on" }))).toBe(false);
  });
});

describe("밀린 개정 모두 받기 (152 T02)", () => {
  it("마지막 개정이 지금 버전", () => {
    expect(REVISIONS.at(-1)?.version).toBe(TERMS_VERSION);
  });
  it("11-26 계정은 이용약관 두 번과 처리방침을 모두", () => {
    const p = pendingRevisions("2026-11-26");
    expect(p.map((r) => r.version)).toEqual(["2026-11-27", "2026-12-02", "2026-12-04", "2026-12-09", "2026-12-09"]);
    expect(revisedItems(p)).toEqual(["terms", "privacy"]);
    expect(revisedDocName(p)).toBe("이용약관과 개인정보 처리방침");
  });
  it("옛 이름 버전 '2026-11-25-memo' 도 11-27 앞", () => {
    expect(pendingRevisions("2026-11-25-memo")[0].version).toBe("2026-11-27");
  });
  it("12-02 계정은 12-04 처리방침과 12-09 두 문서", () => {
    const p = pendingRevisions("2026-12-02");
    expect(revisedItems(p)).toEqual(["terms", "privacy"]);
    expect(severalVersions(p)).toBe(true);
    expect(revisionReason(p)).toBe("서비스 개선에 따라");
  });
  it("12-04 계정은 12-09 한 버전 두 문서 — 까닭을 적고 시행일은 한 번 (174)", () => {
    const p = pendingRevisions("2026-12-04");
    expect(revisedDocName(p)).toBe("이용약관과 개인정보 처리방침");
    expect(severalVersions(p)).toBe(false);
    expect(revisionReason(p)).toBe("리스트 좋아요와 별로예요가 생겨");
  });
  it("최신이거나 처음이면 개정 안내 없음", () => {
    expect(pendingRevisions(TERMS_VERSION)).toEqual([]);
    expect(pendingRevisions(null)).toEqual([]);
  });
});
