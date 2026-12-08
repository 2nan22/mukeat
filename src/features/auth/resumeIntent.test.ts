import { describe, expect, it } from "vitest";
import { forgetIntent, rememberIntent, RESUME_TTL_MS, takeIntent } from "./resumeIntent";

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

describe("이어 하기는 로그인 시트를 거친 때만 (152 T01)", () => {
  it("남긴 값이 없으면 링크의 intent 를 실행하지 않음", () => {
    expect(takeIntent(A, "save", memory(), 0)).toBe(false);
  });

  it("같은 가게 같은 일이면 한 번만 실행", () => {
    const s = memory();
    rememberIntent(A, "save", s, 1000);
    expect(takeIntent(A, "save", s, 2000)).toBe(true);
    expect(takeIntent(A, "save", s, 2000)).toBe(false);
  });

  it("다른 가게 · 다른 일이면 실행 안 하고 남은 값도 지움", () => {
    const s = memory();
    rememberIntent(A, "save", s, 0);
    expect(takeIntent(B, "save", s, 0)).toBe(false);
    expect(takeIntent(A, "save", s, 0)).toBe(false);
    rememberIntent(A, "list", s, 0);
    expect(takeIntent(A, "rate", s, 0)).toBe(false);
  });

  it("10분이 지나면 실행 안 함", () => {
    const s = memory();
    rememberIntent(A, "rate", s, 0);
    expect(takeIntent(A, "rate", s, RESUME_TTL_MS + 1)).toBe(false);
  });

  it("시트를 닫으면 지움", () => {
    const s = memory();
    rememberIntent(A, "save", s, 0);
    forgetIntent(s);
    expect(takeIntent(A, "save", s, 0)).toBe(false);
  });

  it("리스트 저장도 같은 규칙 — 그 리스트에서 시트를 연 때만", () => {
    const s = memory();
    rememberIntent(A, "savelist", s, 0);
    expect(takeIntent(B, "savelist", s, 0)).toBe(false);
    rememberIntent(A, "savelist", s, 0);
    expect(takeIntent(A, "save", s, 0)).toBe(false);
    rememberIntent(A, "savelist", s, 0);
    expect(takeIntent(A, "savelist", s, 0)).toBe(true);
  });
});
