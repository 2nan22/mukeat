import { beforeEach, describe, expect, it, vi } from "vitest";

// 탈퇴 액션 — 사진 파일을 먼저 지우고 계정을 지운다 (전체 QA 97 R38). 저장소 · DB 는 가짜
const state = { avatars: [] as string[], folders: [] as string[], files: new Map<string, string[]>(), removed: [] as string[][], failList: false, failRemove: false, deleted: 0, signedOut: 0, calls: [] as string[] };
const page = (all: string[], opts: { limit: number; offset: number }) => all.slice(opts.offset, opts.offset + opts.limit).map((name) => ({ name }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getClaims: async () => ({ data: { claims: { sub: "me" } } }), signOut: async () => void (state.signedOut += 1) },
    storage: {
      from: (bucket: string) => ({
        list: async (prefix: string, opts: { limit: number; offset: number }) => {
          if (state.failList) return { data: null, error: { message: "x" } };
          if (bucket === "avatars") return { data: page(state.avatars, opts), error: null };
          return { data: page(prefix === "me" ? state.folders : (state.files.get(prefix.split("/")[1]) ?? []), opts), error: null };
        },
        remove: async (paths: string[]) => {
          state.calls.push("remove");
          if (state.failRemove) return { data: null, error: { message: "x" } };
          state.removed.push(paths);
          return { data: paths, error: null };
        },
      }),
    },
    rpc: async (name: string) => {
      state.calls.push(name);
      state.deleted += 1;
      return { error: null };
    },
  }),
}));
vi.mock("next/navigation", () => ({
  RedirectType: { replace: "replace" },
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));

const form = (confirm: string) => {
  const f = new FormData();
  f.set("confirm", confirm);
  return f;
};

describe("withdraw", () => {
  beforeEach(() => {
    Object.assign(state, { avatars: [], folders: [], files: new Map(), removed: [], failList: false, failRemove: false, deleted: 0, signedOut: 0, calls: [] });
  });

  it("확인 글자가 다르면 아무것도 지우지 않는다", async () => {
    const { withdraw } = await import("./withdraw");
    expect((await withdraw({}, form("네"))).error).toContain("탈퇴");
    expect(state.calls).toEqual([]);
  });

  it("폴더가 1000개를 넘어도 모든 사진을 100개씩 지운 뒤 계정을 지운다", async () => {
    const { withdraw } = await import("./withdraw");
    state.folders = Array.from({ length: 1005 }, (_, i) => `p${i}`);
    for (const f of state.folders) state.files.set(f, ["a.jpg", "a.t.jpg"]);
    await expect(withdraw({}, form(" 탈퇴 "))).rejects.toThrow("REDIRECT /?bye=1");
    expect(state.removed.flat()).toHaveLength(2010);
    expect(state.removed.every((part) => part.length <= 100)).toBe(true);
    expect(state.removed.flat()).toContain("me/p1004/a.t.jpg");
    // 계정 삭제는 파일을 다 지운 뒤 한 번
    expect(state.calls.at(-1)).toBe("delete_my_account");
    expect(state.calls.filter((c) => c === "delete_my_account")).toHaveLength(1);
    expect(state.signedOut).toBe(1);
  });

  it("사진을 못 읽거나 못 지우면 계정을 지우지 않는다", async () => {
    const { withdraw } = await import("./withdraw");
    state.folders = ["p0"];
    state.files.set("p0", ["a.jpg"]);
    state.failRemove = true;
    expect((await withdraw({}, form("탈퇴"))).error).toBeTruthy();
    state.failRemove = false;
    state.failList = true;
    expect((await withdraw({}, form("탈퇴"))).error).toBeTruthy();
    expect(state.deleted).toBe(0);
  });

  it("프로필 사진도 계정보다 먼저 지운다 (139)", async () => {
    const { withdraw } = await import("./withdraw");
    state.avatars = ["a.jpg"];
    await expect(withdraw({}, form("탈퇴"))).rejects.toThrow("REDIRECT /?bye=1");
    expect(state.removed).toContainEqual(["me/a.jpg"]);
    expect(state.calls.at(-1)).toBe("delete_my_account");
  });
});
