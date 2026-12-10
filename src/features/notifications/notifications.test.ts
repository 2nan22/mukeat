import { describe, expect, it } from "vitest";
import { groupNotifications, type AppNotification } from "./notifications";

const base: Omit<AppNotification, "id" | "kind" | "actorId" | "createdAt"> = {
  actorNickname: "a", ownerId: "me", placeId: "p1", placeName: "가게", meetupId: null, visitId: null, read: true, pointKind: null, firstReady: false, meetupStartsAt: null, listId: null, listName: null, saveCount: 0,
};
const n = (id: string, kind: AppNotification["kind"], actorId: string, extra: Partial<AppNotification> = {}): AppNotification => ({ ...base, id, kind, actorId, createdAt: "2026-11-23T00:00:00Z", ...extra });

describe("groupNotifications", () => {
  it("같은 평가의 댓글은 한 줄 · 다른 사람 수를 센다 · 하나라도 안 읽었으면 안 읽음", () => {
    const g = groupNotifications([n("1", "comment", "x"), n("2", "comment", "x", { read: false }), n("3", "comment", "y"), n("4", "like", "x"), n("5", "follow", "x")]);
    expect(g.map((r) => [r.id, r.count, r.otherActors, r.read])).toEqual([
      ["1", 3, 1, false],
      ["4", 1, 0, true],
      ["5", 1, 0, true],
    ]);
  });
  it("다른 평가는 묶지 않는다", () => {
    expect(groupNotifications([n("1", "like", "x"), n("2", "like", "x", { placeId: "p2" })])).toHaveLength(2);
  });
  it("같은 리스트의 좋아요는 한 줄 · 다른 리스트는 따로", () => {
    const g = groupNotifications([
      n("1", "list_like", "x", { ownerId: null, placeId: null, listId: "l1" }),
      n("2", "list_like", "y", { ownerId: null, placeId: null, listId: "l1" }),
      n("3", "list_like", "x", { ownerId: null, placeId: null, listId: "l2" }),
    ]);
    expect(g.map((r) => [r.id, r.count, r.otherActors])).toEqual([
      ["1", 2, 1],
      ["3", 1, 0],
    ]);
  });
  it("같은 리스트의 저장 줄은 숫자를 더해 한 줄 — 저장한 사람은 모름", () => {
    const g = groupNotifications([
      n("1", "list_save", "me", { ownerId: null, placeId: null, listId: "l1", saveCount: 3, read: false }),
      n("2", "list_save", "me", { ownerId: null, placeId: null, listId: "l1", saveCount: 2 }),
      n("3", "list_save", "me", { ownerId: null, placeId: null, listId: "l2", saveCount: 1 }),
    ]);
    expect(g.map((r) => [r.id, r.saveCount, r.read])).toEqual([
      ["1", 5, false],
      ["3", 1, true],
    ]);
  });
});
