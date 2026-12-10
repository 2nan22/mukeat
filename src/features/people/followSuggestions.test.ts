import { describe, expect, it } from "vitest";
import { suggestionWhy } from "./followSuggestions";

describe("팔로우할 사람 이유 — DB 줄을 사실대로 한 줄로", () => {
  it("가입할 때 본 것은 본 것만 말함", () => {
    expect(suggestionWhy({ reason: "ref_list", n: null, list_name: null })).toBe("가입할 때 본 리스트를 만든 사람이에요");
    expect(suggestionWhy({ reason: "ref_profile", n: null, list_name: null })).toBe("가입할 때 본 프로필이에요");
  });

  it("리스트 저장 · 좋아요 · 겹침", () => {
    expect(suggestionWhy({ reason: "saved_list", n: 1, list_name: null })).toBe("이 사람 리스트를 저장했어요");
    expect(suggestionWhy({ reason: "liked", n: 2, list_name: null })).toBe("이 사람 리스트를 2개 좋아했어요");
    expect(suggestionWhy({ reason: "saved", n: 3, list_name: null })).toBe("내가 저장한 곳 3곳이 겹쳐요");
    expect(suggestionWhy({ reason: "rating_three", n: 2, list_name: null })).toBe("같이 3숟가락 준 곳 2곳");
  });

  it("많이 저장된 리스트는 이름과 받침 맞는 조사", () => {
    expect(suggestionWhy({ reason: "popular", n: null, list_name: "주말 데이트" })).toBe("'주말 데이트'가 요즘 많이 저장됐어요");
    expect(suggestionWhy({ reason: "popular", n: null, list_name: "비 오는 날 국물" })).toBe("'비 오는 날 국물'이 요즘 많이 저장됐어요");
  });

  it("모르는 이유 · 빠진 값은 버림", () => {
    expect(suggestionWhy({ reason: "follows_ref", n: null, list_name: null })).toBeNull();
    expect(suggestionWhy({ reason: "liked", n: 0, list_name: null })).toBeNull();
    expect(suggestionWhy({ reason: "popular", n: null, list_name: null })).toBeNull();
  });
});
