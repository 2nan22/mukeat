import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sheet } from "./Sheet";

afterEach(cleanup);

// 공용 시트 머리 — 제목이 대화 상자 이름 · X 와 Esc 로 닫힘 · 안쪽 시트 Esc 는 바깥으로 안 올라감 (184 D10)
describe("Sheet", () => {
  it("제목을 대화 상자 이름으로 잇고 X 로 닫는다", () => {
    const onClose = vi.fn();
    render(
      <Sheet title="어느 리스트에 담을까요?" subtitle="소담 순댓국" onClose={onClose}>
        <p>본문</p>
      </Sheet>,
    );
    expect(screen.getByRole("dialog", { name: "어느 리스트에 담을까요?" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("안쪽 시트의 Esc 는 안쪽만 닫는다", () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(
      <div onKeyDown={(e) => e.key === "Escape" && outer()}>
        <Sheet title="신고" onClose={inner}>
          <p>본문</p>
        </Sheet>
      </div>,
    );
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });
});
