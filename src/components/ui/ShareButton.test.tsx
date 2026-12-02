import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShareButton } from "./ShareButton";

const setShare = (share: unknown) => Object.defineProperty(navigator, "share", { value: share, configurable: true });
const setClipboard = (writeText: unknown) => Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

afterEach(() => {
  cleanup();
  setShare(undefined);
});

describe("ShareButton", () => {
  it("공유 창이 있으면 지금 주소 기준 전체 주소를 넘긴다", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    render(<ShareButton path="/p/abc" title="가게" />);
    fireEvent.click(screen.getByRole("button", { name: "공유" }));
    await vi.waitFor(() => expect(share).toHaveBeenCalledWith({ title: "가게", url: `${window.location.origin}/p/abc` }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("공유 창을 닫으면 복사하지 않는다", async () => {
    const writeText = vi.fn();
    setShare(vi.fn().mockRejectedValue(new DOMException("닫음", "AbortError")));
    setClipboard(writeText);
    render(<ShareButton path="/p/abc" title="가게" />);
    fireEvent.click(screen.getByRole("button", { name: "공유" }));
    await new Promise((r) => setTimeout(r, 0));
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("공유 창이 없으면 링크를 복사하고 알린다", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard(writeText);
    render(<ShareButton variant="bar" path="/l/xyz" title="리스트" />);
    fireEvent.click(screen.getByRole("button", { name: "공유하기" }));
    expect((await screen.findByRole("status")).textContent).toContain("링크를 복사했어요");
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/l/xyz`);
  });

  it("복사도 안 되면 주소를 보여 준다", async () => {
    setClipboard(vi.fn().mockRejectedValue(new Error("denied")));
    render(<ShareButton path="/u/me" title="프로필" />);
    fireEvent.click(screen.getByRole("button", { name: "공유" }));
    expect((await screen.findByRole("status")).textContent).toContain(`${window.location.origin}/u/me`);
  });
});
