import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TasteMatches } from "./TasteMatches";
import type { TasteMatch } from "./social";

vi.mock("./FollowButton", () => ({ FollowButton: () => null }));
vi.mock("@/components/ui/Avatar", () => ({ Avatar: () => null }));

afterEach(cleanup);

const match = (over: Partial<TasteMatch>): TasteMatch => ({ userId: "u1", nickname: "도윤", overlap: 0, bothThree: 0, similarity: 0, threeRatio: 0, saveOverlap: 0, reason: "rating", ...over });

// 사람 찾기 '취향이 비슷한 사람' (172) — 저장만 겹친 사람도 보이고, 그 줄엔 0% 를 붙이지 않는다
describe("TasteMatches", () => {
  it("평가 겹침 0곳이어도 저장 겹침 이유로 보인다", () => {
    render(<TasteMatches matches={[match({ reason: "saved", saveOverlap: 4 })]} />);
    expect(screen.getByText("도윤")).toBeTruthy();
    expect(screen.getByText("내가 저장한 곳 4곳이 겹쳐요")).toBeTruthy();
    expect(screen.queryByText(/취향 일치/)).toBeNull();
  });

  it("평가가 겹치면 이유와 취향 일치를 함께", () => {
    render(<TasteMatches matches={[match({ overlap: 3, bothThree: 1, similarity: 0.82 })]} />);
    expect(screen.getByText("같이 3숟가락 준 곳 1곳")).toBeTruthy();
    expect(screen.getByText("취향 일치 82%")).toBeTruthy();
  });
});
