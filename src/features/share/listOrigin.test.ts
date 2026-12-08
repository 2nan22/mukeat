import { describe, expect, it } from "vitest";
import { listOfOrigin, placeFromList } from "./listOrigin";

const P = "11111111-1111-1111-1111-111111111111";
const L = "22222222-2222-2222-2222-222222222222";

describe("리스트에서 연 가게 주소", () => {
  it("만든 주소를 다시 풀면 같은 리스트", () => {
    const url = new URL(placeFromList(P, L), "http://x.invalid");
    expect(url.pathname).toBe(`/p/${P}`);
    expect(listOfOrigin(url.searchParams.get("from"))).toBe(L);
  });

  it("모양이 다르면 없는 것으로", () => {
    expect(listOfOrigin(undefined)).toBeNull();
    expect(listOfOrigin(["l:" + L])).toBeNull();
    expect(listOfOrigin("u:" + L)).toBeNull();
    expect(listOfOrigin("l:abc")).toBeNull();
    expect(listOfOrigin("l:" + L + "x")).toBeNull();
  });
});
