import { describe, expect, it } from "vitest";
import { matchReasonText, personFromRow, reasonText } from "./peopleReason";

const row = { user_id: "u1", nickname: "수아", area: null, cuisine: null, n: null };

describe("팔로우할 사람 이유 한 줄", () => {
  it("동네는 구 이름만, 업종 조사는 받침 따라", () => {
    expect(reasonText({ kind: "area", area: "서울 성동구", cuisine: "korean", count: 4 }, null)).toBe("성동구 한식을 많이 평가했어요");
    expect(reasonText({ kind: "area", area: "서울 마포구", cuisine: "cafe", count: 2 }, null)).toBe("마포구 카페를 많이 평가했어요");
  });

  it("내가 저장한 곳 · 보낸 사람을 팔로우", () => {
    expect(reasonText({ kind: "saved", count: 6 }, null)).toBe("내가 저장한 곳 6곳을 평가했어요");
    expect(reasonText({ kind: "followsRef" }, "지은")).toBe("지은님을 팔로우해요");
    expect(reasonText({ kind: "followsRef" }, null)).toBeNull();
  });
});

describe("personFromRow — DB 줄을 이유로", () => {
  it("아는 이유만 받고 값이 빠진 줄은 버린다", () => {
    expect(personFromRow({ ...row, reason: "area", area: "서울 성동구", cuisine: "korean", n: 3 })?.reason).toEqual({ kind: "area", area: "서울 성동구", cuisine: "korean", count: 3 });
    expect(personFromRow({ ...row, reason: "saved", n: 2 })?.reason).toEqual({ kind: "saved", count: 2 });
    expect(personFromRow({ ...row, reason: "follows_ref" })?.reason).toEqual({ kind: "followsRef" });
    expect(personFromRow({ ...row, reason: "area", area: "서울 성동구", cuisine: "pizza", n: 3 })).toBeNull();
    expect(personFromRow({ ...row, reason: "saved" })).toBeNull();
    expect(personFromRow({ ...row, reason: "taste", n: 3 })).toBeNull();
  });
});

describe("matchReasonText — 취향이 비슷한 사람 이유 (172 · 175)", () => {
  const base = { overlap: 0, bothThree: 0, saveOverlap: 0, likedLists: 0, listSaved: 0 };
  it("저장 항이 크면 저장 겹침", () => {
    expect(matchReasonText({ ...base, reason: "saved", saveOverlap: 12 })).toBe("내가 저장한 곳 12곳이 겹쳐요");
    expect(matchReasonText({ ...base, reason: "saved", overlap: 2, bothThree: 1, saveOverlap: 30 })).toBe("내가 저장한 곳 30곳이 겹쳐요");
  });

  it("평가 항이 크면 둘 다 3숟가락 먼저, 없으면 같이 평가한 곳", () => {
    expect(matchReasonText({ ...base, reason: "rating", overlap: 5, bothThree: 4, saveOverlap: 9 })).toBe("같이 3숟가락 준 곳 4곳");
    expect(matchReasonText({ ...base, reason: "rating", overlap: 3, saveOverlap: 3 })).toBe("같이 평가한 곳 3곳");
  });

  it("좋아요 항이 크면 좋아한 리스트 수", () => {
    expect(matchReasonText({ ...base, reason: "liked", likedLists: 3, saveOverlap: 2 })).toBe("이 사람 리스트를 3개 좋아했어요");
    expect(matchReasonText({ ...base, reason: "liked", likedLists: 1 })).toBe("이 사람 리스트를 1개 좋아했어요");
  });

  it("리스트에서 저장 항이 크면 저장한 곳 수", () => {
    expect(matchReasonText({ ...base, reason: "list_saved", listSaved: 5, saveOverlap: 2 })).toBe("이 사람 리스트에서 5곳을 저장했어요");
  });
});
