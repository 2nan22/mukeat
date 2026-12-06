import { act, cleanup, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 주소 ?pick=image 는 라우터로 지우고, 주소가 바뀐 뒤 시트를 연다 (156, 3차 QA T11)
const nav = vi.hoisted(() => ({ search: "pick=image", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace }),
  usePathname: () => "/my/edit",
  useSearchParams: () => new URLSearchParams(nav.search),
}));
vi.mock("./avatarActions", () => ({ chooseProfileImage: vi.fn(), removePhoto: vi.fn(), saveAvatar: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createSupabaseBrowserClient: vi.fn() }));

import { ProfileImagePicker } from "./ProfileImagePicker";

const props = { me: "u1", nickname: "먹보", initial: "initial" as const, character: { character: "sanggu", stage: 1 } as never, characterName: "상구", photoUrl: null };

describe("ProfileImagePicker ?pick=image", () => {
  beforeEach(() => {
    cleanup();
    nav.search = "pick=image";
    nav.replace.mockClear();
  });

  it("라우터로 주소를 지우고, 지운 뒤에 시트를 연다", async () => {
    vi.useFakeTimers();
    const { rerender } = render(<ProfileImagePicker {...props} />);
    expect(nav.replace).toHaveBeenCalledWith("/my/edit", { scroll: false });
    expect(screen.queryByRole("dialog")).toBeNull();

    nav.search = "";
    rerender(<ProfileImagePicker {...props} />);
    await act(async () => {
      vi.runAllTimers();
    });
    vi.useRealTimers();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("닉네임 첫 글자")).toBeTruthy();
  });

  it("다른 쿼리는 남긴다 · pick 이 없으면 열지 않는다", () => {
    nav.search = "pick=image&from=growth";
    const { unmount } = render(<ProfileImagePicker {...props} />);
    expect(nav.replace).toHaveBeenCalledWith("/my/edit?from=growth", { scroll: false });
    unmount();

    nav.replace.mockClear();
    nav.search = "";
    render(<ProfileImagePicker {...props} />);
    expect(nav.replace).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
