// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// 원본 새로 고침 호출 제한 (153, 3차 QA T09) — 기록 없는 원본 id 로 외부 조회를 되풀이하지 못하게
const rows: Record<string, unknown[]> = {};
function query(table: string) {
  const q = {
    select: () => q,
    eq: () => q,
    limit: async () => ({ data: rows[table] ?? [] }),
    maybeSingle: async () => ({ data: (rows[table] ?? [])[0] ?? null }),
    update: () => q,
  };
  return q;
}
let user = "u1";
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { getClaims: async () => ({ data: { claims: { sub: user } } }) }, from: query }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
const refreshImport = vi.fn(async () => ({ status: "unavailable" as const }));
vi.mock("./refreshImport", () => ({ refreshImport, importSourcesWriter: (c: unknown) => c }));

const { refreshImportSource } = await import("./refreshActions");

describe("refreshImportSource 호출 제한", () => {
  beforeEach(() => {
    for (const k of Object.keys(rows)) delete rows[k];
    refreshImport.mockClear();
  });

  it("가져온 적 없는 원본 id 는 외부 조회 없이 거절", async () => {
    user = "u-none";
    expect((await refreshImportSource("naver", "made-up", "three")).error).toBeTruthy();
    expect(refreshImport).not.toHaveBeenCalled();
  });

  it("기록 없는 옛 원본은 실패해도 1시간에 한 번만 외부 조회", async () => {
    user = "u-old";
    rows.imported_items = [{ source_place_id: "p1" }];
    await refreshImportSource("naver", "old-list", "three");
    const again = await refreshImportSource("naver", "old-list", "three");
    expect(refreshImport).toHaveBeenCalledTimes(1);
    expect(again.done).toContain("조금 전에");
  });

  it("기록 있는 원본도 1분에 30번까지", async () => {
    user = "u-many";
    rows.import_sources = [{ mode: "plain", tier: null, last_synced_at: null, status: "ok" }];
    const results = [];
    for (let i = 0; i < 31; i += 1) results.push(await refreshImportSource("kakao", `L${i}`));
    expect(refreshImport).toHaveBeenCalledTimes(30);
    expect(results.at(-1)?.error).toContain("잠깐만요");
  });
});
