import { afterEach, describe, expect, it, vi } from "vitest";

// 프로필 원 모습 · 성장 값 액션 (154, 3차 QA T13 · T12 · T22) — DB 는 가짜
const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";
const state = { growth: [] as unknown[], people: [] as unknown[], me: "me" as string | null, afters: [] as (() => unknown)[] };
const fill = vi.fn(async (ids: string[]) => new Map(ids.map((id) => [id, { character: "sangu", stage: 1, branch: null, level: 1 }])));
const publish = vi.fn(async () => {});

vi.mock("next/server", () => ({ after: (fn: () => unknown) => void state.afters.push(fn) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`REDIRECT ${to}`); } }));
vi.mock("./publish", () => ({ fillMissingGrowth: (ids: string[]) => fill(ids), publishGrowth: () => publish() }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getClaims: async () => ({ data: state.me ? { claims: { sub: state.me } } : null }) },
    from: (table: string) => ({ select: () => ({ in: async () => ({ data: table === "growth_public" ? state.growth : state.people }) }) }),
    rpc: (name: string) => (name === "people_public" ? Promise.resolve({ data: state.people }) : { single: async () => ({ data: { ratings: 3, reviews: 0, media: 0, areas: 0, kinds: 0, ranked: 0, likes_points: 0, list_saves: 0, visits: 0, imported: false, top_kind: null, growth_character: "dudu" }, error: null }) }),
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: `https://x/${p}` } }) }) },
  }),
}));

afterEach(() => {
  Object.assign(state, { growth: [], people: [], me: "me", afters: [] });
  fill.mockClear();
});

describe("avatarLooks", () => {
  it("줄 없는 사람 채우기는 응답 뒤로 미룬다 — 이번 응답에서는 빠짐", async () => {
    const { avatarLooks } = await import("./actions");
    state.growth = [{ user_id: A, character: "sobok", stage: 2, branch: null, level: 8, shown: true }];
    state.people = [{ id: A, avatar_url: null }, { id: B, avatar_url: null }];
    const out = await avatarLooks([A, B]);
    expect(out).toEqual({ [A]: { character: "sobok", stage: 2, branch: null, level: 8 } });
    expect(fill).not.toHaveBeenCalled();
    expect(state.afters).toHaveLength(1);
    await state.afters[0]();
    expect(fill).toHaveBeenCalledWith([B]);
  });

  it("비회원 요청은 채우지 않는다", async () => {
    const { avatarLooks } = await import("./actions");
    state.me = null;
    state.people = [{ id: B, avatar_url: null }];
    expect(await avatarLooks([B])).toEqual({});
    expect(state.afters).toHaveLength(0);
  });
});

describe("growthSnapshot", () => {
  it("누구의 값인지 함께 돌려준다 — 기기 기억을 계정별로", async () => {
    const { growthSnapshot } = await import("./actions");
    const snap = await growthSnapshot();
    expect(snap?.user).toBe("me");
    expect(snap?.character).toBe("dudu");
  });
});
