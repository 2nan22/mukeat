import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CharacterMotion } from "./CharacterMotion";

// 그림 받기가 한 번 실패해도 다음에 다시 받는다 (154, 3차 QA T22)
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("CharacterMotion", () => {
  it("실패한 받기는 기억하지 않고 기록을 남긴다", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(new Response('<svg viewBox="0 0 64 64"><ellipse/><path d="M0 0"/></svg>', { status: 200 }));
    const props = { src: "/growth/sangu/stage1.svg", size: 64, character: "sangu", seenKey: "sangu:1", celebrate: false, hot: false };
    const first = render(<CharacterMotion {...props} />);
    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith(expect.stringContaining("캐릭터 그림 받기 실패"), props.src, "503"));
    first.unmount();
    const second = render(<CharacterMotion {...props} />);
    await vi.waitFor(() => expect(second.container.querySelector(".ch-art svg")).not.toBeNull());
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
