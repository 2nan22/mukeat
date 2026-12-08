import { describe, expect, it } from "vitest";
import { afterSignup, parseRefCookie, refCookieValue, referrerOf } from "./referrer";

const ID = "0f1e2d3c-4b5a-4968-8776-655443322110";

describe("referrerOf — 가입 next 에서 보낸 사람 고르기", () => {
  it("공유 리스트 · 프로필 링크만, 이어 하기 쿼리가 붙어도", () => {
    expect(referrerOf(`/l/${ID}`)).toEqual({ kind: "list", id: ID });
    expect(referrerOf(`/l/${ID}?intent=savelist`)).toEqual({ kind: "list", id: ID });
    expect(referrerOf(`/u/${ID}`)).toEqual({ kind: "profile", id: ID });
  });

  it("가게 · 프로필 하위 화면 · 모양이 다른 값은 보낸 사람이 아님", () => {
    expect(referrerOf(`/p/${ID}?intent=save`)).toBeNull();
    expect(referrerOf(`/u/${ID}/follows`)).toBeNull();
    expect(referrerOf(`/l/${ID}x`)).toBeNull();
    expect(referrerOf("/home")).toBeNull();
    expect(referrerOf(`/x/l/${ID}`)).toBeNull();
  });
});

describe("mk_ref 쿠키", () => {
  it("쓴 값을 그대로 읽고, 손댄 값은 버린다", () => {
    for (const ref of [{ kind: "list", id: ID }, { kind: "profile", id: ID }] as const) expect(parseRefCookie(refCookieValue(ref))).toEqual(ref);
    expect(parseRefCookie(undefined)).toBeNull();
    expect(parseRefCookie(`p:${ID}`)).toBeNull();
    expect(parseRefCookie(`l:${ID};x`)).toBeNull();
  });
});

describe("afterSignup — 처음 가입한 뒤 갈 곳", () => {
  it("링크로 왔으면 그 화면 먼저(가져오기보다 이어 하기)", () => {
    expect(afterSignup(`/l/${ID}?intent=savelist`)).toBe(`/l/${ID}?intent=savelist`);
    expect(afterSignup(`/p/${ID}?intent=save`)).toBe(`/p/${ID}?intent=save`);
  });

  it("그냥 가입이면 캐릭터 고르기 › 가져오기", () => {
    expect(afterSignup("/home")).toBe("/onboarding/character?next=%2Fonboarding%2Fimport");
  });
});
