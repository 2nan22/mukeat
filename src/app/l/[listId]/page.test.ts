import { describe, expect, it, vi } from "vitest";

// 전체 공개 리스트도 검색 제외 (142 · 153, 3차 QA T07) — page 머리말이 layout 의 robots 를 덮지 않게
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({}) }));
vi.mock("@/features/share/publicList", () => ({
  getPublicList: async () => ({ name: "성수 국밥", description: "", ownerNickname: "먹보", visibility: "public", places: [] }),
}));

const { generateMetadata } = await import("./page");

describe("/l 머리말", () => {
  it("전체 공개 리스트도 robots 를 넘기지 않아 layout 의 noindex 를 따른다", async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ listId: "x" }) } as never);
    expect(meta.title).toBe("성수 국밥");
    expect("robots" in meta).toBe(false);
  });
});
