import { afterEach, describe, expect, it, vi } from "vitest";

// 공개 모습 쓰기 실패가 기록 없이 사라지지 않게 (154, 3차 QA T22) — 서비스 키 클라이언트는 가짜
const state = { upsertError: null as { code: string } | null, rpcError: null as { code: string } | null, upserts: 0 };
const ROW = { ratings: 1, reviews: 0, media: 0, areas: 0, kinds: 0, ranked: 0, likes_points: 0, list_saves: 0, visits: 0, imported: false, top_kind: null, growth_character: null };

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    from: (table: string) => ({
      upsert: async () => {
        state.upserts += 1;
        return { error: state.upsertError };
      },
      select: () => ({ in: async (_c: string, ids: string[]) => ({ data: table === "profiles" ? ids.map((id) => ({ id })) : [], error: null }) }),
    }),
    rpc: () => ({ single: async () => ({ data: state.rpcError ? null : ROW, error: state.rpcError }) }),
  }),
}));

afterEach(() => {
  Object.assign(state, { upsertError: null, rpcError: null, upserts: 0 });
  vi.restoreAllMocks();
});

const SNAP = { character: "sangu", total: 10, level: 2, stage: 1, into: 0, need: 10, max: false, branch: null };

describe("publishGrowth", () => {
  it("저장 실패는 사용자 id 와 코드만 남긴다", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { publishGrowth } = await import("./publish");
    state.upsertError = { code: "42501" };
    await publishGrowth("u1", SNAP);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("공개 모습 저장 실패"), "u1", "42501");
  });

  it("성공하면 아무것도 남기지 않는다", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { publishGrowth } = await import("./publish");
    await publishGrowth("u1", SNAP);
    expect(state.upserts).toBe(1);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("fillMissingGrowth", () => {
  it("계산 · 저장 실패는 기록하고 그 사람은 돌려주지 않는다", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { fillMissingGrowth } = await import("./publish");
    state.rpcError = { code: "P0001" };
    expect((await fillMissingGrowth(["u1"])).size).toBe(0);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("모습 계산 실패"), "u1", "P0001");
    state.rpcError = null;
    state.upsertError = { code: "23503" };
    expect((await fillMissingGrowth(["u2"])).size).toBe(0);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("모습 채우기 저장 실패"), "u2", "23503");
  });

  it("채운 사람은 기본 캐릭터 모습으로 돌려준다", async () => {
    const { fillMissingGrowth } = await import("./publish");
    expect((await fillMissingGrowth(["u3"])).get("u3")?.character).toBe("sangu");
  });
});
