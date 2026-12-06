import { act, cleanup, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

// 프로필 원 (154, 3차 QA T13 · T14) — 서버가 준 모습으로 바로 그림 · 200명씩 나눠 부름 · 빠진 사람만 한 번 더
const avatarLooks = vi.fn<(ids: string[]) => Promise<Record<string, unknown>>>();
vi.mock("@/features/growth/actions", () => ({ avatarLooks: (ids: string[]) => avatarLooks(ids) }));

const uid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const LOOK = { character: "sangu", stage: 2, branch: null, level: 9 };

afterEach(() => {
  cleanup();
  avatarLooks.mockReset();
  vi.useRealTimers();
  vi.resetModules();
});

describe("Avatar", () => {
  it("서버가 준 모습이 있으면 첫 HTML 부터 캐릭터 · 다시 부르지 않는다", async () => {
    const { Avatar, AvatarLooksProvider } = await import("./Avatar");
    const html = renderToString(
      <AvatarLooksProvider looks={{ [uid(1)]: LOOK }}>
        <Avatar name="가나" userId={uid(1)} />
      </AvatarLooksProvider>,
    );
    expect(html).toContain("/growth/sangu/stage2.svg");
    expect(html).not.toContain("가</span>");
    vi.useFakeTimers();
    render(
      <AvatarLooksProvider looks={{ [uid(1)]: LOOK }}>
        <Avatar name="가나" userId={uid(1)} />
      </AvatarLooksProvider>,
    );
    await act(async () => void vi.advanceTimersByTime(100));
    expect(avatarLooks).not.toHaveBeenCalled();
  });

  it("한 화면 250명은 200명 · 50명으로 나눠 부른다", async () => {
    vi.useFakeTimers();
    avatarLooks.mockImplementation(async (ids) => Object.fromEntries(ids.map((id) => [id, LOOK])));
    const { Avatar } = await import("./Avatar");
    render(
      <>
        {Array.from({ length: 250 }, (_, i) => (
          <Avatar key={i} name="가" userId={uid(i)} />
        ))}
      </>,
    );
    await act(async () => void vi.advanceTimersByTime(50));
    expect(avatarLooks.mock.calls.map(([ids]) => ids.length)).toEqual([200, 50]);
  });

  it("모습이 없던 사람은 1.5초 뒤 한 번만 더 묻는다 — 서버가 뒤에서 채우는 사이", async () => {
    vi.useFakeTimers();
    avatarLooks.mockResolvedValueOnce({}).mockResolvedValueOnce({ [uid(1)]: LOOK }).mockResolvedValue({});
    const { Avatar } = await import("./Avatar");
    const { container } = render(<Avatar name="가나" userId={uid(1)} />);
    await act(async () => void vi.advanceTimersByTime(50));
    expect(container.querySelector("img")).toBeNull();
    await act(async () => void vi.advanceTimersByTime(1600));
    expect(avatarLooks).toHaveBeenCalledTimes(2);
    expect(container.querySelector("img")?.getAttribute("src")).toContain("/growth/sangu/stage2.svg");
    await act(async () => void vi.advanceTimersByTime(5000));
    expect(avatarLooks).toHaveBeenCalledTimes(2);
  });
});
