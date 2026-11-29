// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hasLocalDb, runId, signUpTestUser, testAdminClient } from "@/test/localSupabase";
import { countImportSources } from "@/features/import/importSources";
import { getMyPlacesByIds } from "@/features/map/myPlaces";
import { getThreeRanking, getThreeTop } from "@/features/rank/rank";
import { addPlaces, createList, getMyListThumbs } from "./lists";

// 로컬 Supabase 에 실제로 쓴다 — `pnpm test:local-db` 로만 돈다 (101, 전체 QA 97)
async function makePlaces(n: number, cuisine = "korean"): Promise<string[]> {
  const rows = Array.from({ length: n }, (_, i) => ({
    source: "naver",
    source_place_id: `perf-${runId}-${Math.random().toString(36).slice(2, 8)}-${i}`,
    name: `가게 ${i}`,
    lat: 37.5,
    lng: 127,
    cuisine,
  }));
  const { data, error } = await testAdminClient().from("places").insert(rows).select("id");
  if (error) throw error;
  return data.map((r) => r.id as string);
}

async function save(supabase: SupabaseClient, userId: string, rows: { place_id: string; tier?: string; tier_rank?: number | null; note?: string }[]) {
  const { error } = await supabase.from("user_places").insert(rows.map((r) => ({ user_id: userId, ...r })));
  if (error) throw error;
}

describe.skipIf(!hasLocalDb)("큰 데이터 조회 묶음 (로컬 DB)", () => {
  it("리스트 썸네일은 리스트마다 따로 모이고, 남의 비공개 리스트는 비어 있다", async () => {
    const me = await signUpTestUser();
    const other = await signUpTestUser();
    const korean = await makePlaces(3, "korean");
    const cafe = await makePlaces(2, "cafe");
    const a = await createList(me.supabase, me.userId, { name: "한식", description: "" });
    const b = await createList(me.supabase, me.userId, { name: "카페", description: "" });
    await addPlaces(me.supabase, me.userId, a, korean);
    await addPlaces(me.supabase, me.userId, b, cafe);

    const thumbs = await getMyListThumbs(me.supabase, [a, b]);
    expect(thumbs.get(a)?.cuisines[0]).toBe("korean");
    expect(thumbs.get(b)?.cuisines[0]).toBe("cafe");

    const raw = await me.supabase.rpc("list_thumb_items", { p_lists: [a, b], p_per: 2 });
    expect(raw.data?.filter((r: { list_id: string }) => r.list_id === a)).toHaveLength(2);
    expect((await getMyListThumbs(other.supabase, [a, b])).size).toBe(0);
  }, 30_000);

  it("홈 순위는 3곳과 안 정한 곳 수만, 순위 화면은 전부", async () => {
    const me = await signUpTestUser();
    const ids = await makePlaces(6);
    await save(me.supabase, me.userId, [
      ...ids.slice(0, 4).map((place_id, i) => ({ place_id, tier: "three", tier_rank: i })),
      { place_id: ids[4], tier: "three", tier_rank: null },
      { place_id: ids[5], tier: "two" },
    ]);

    const top = await getThreeTop(me.supabase, me.userId);
    expect(top.top.map((p) => p.placeId)).toEqual(ids.slice(0, 3));
    expect(top.unranked).toBe(1);
    const all = await getThreeRanking(me.supabase, me.userId);
    expect(all.ranked.map((p) => p.placeId)).toEqual(ids.slice(0, 4));
    expect(all.unranked.map((p) => p.placeId)).toEqual([ids[4]]);
  }, 30_000);

  it("고른 곳만 읽고, 남의 저장은 섞이지 않는다", async () => {
    const me = await signUpTestUser();
    const other = await signUpTestUser();
    const ids = await makePlaces(3);
    await save(me.supabase, me.userId, ids.slice(0, 2).map((place_id) => ({ place_id })));
    await save(other.supabase, other.userId, [{ place_id: ids[2] }]);

    const got = await getMyPlacesByIds(me.supabase, me.userId, [ids[0], ids[2], ids[0]]);
    expect(got.map((p) => p.placeId)).toEqual([ids[0]]);
  }, 30_000);

  it("원본 메모 반영은 내 메모가 그대로일 때만, 남의 줄은 못 바꾼다", async () => {
    const me = await signUpTestUser();
    const other = await signUpTestUser();
    const [a, b, c] = await makePlaces(3);
    await save(me.supabase, me.userId, [{ place_id: a, note: "" }, { place_id: b, note: "내가 고친 메모" }]);
    await save(other.supabase, other.userId, [{ place_id: c, note: "" }]);

    const items = [
      { place_id: a, prev: "", memo: "원본 메모" },
      { place_id: b, prev: "", memo: "덮으면 안 됨" },
    ];
    expect((await me.supabase.rpc("fill_imported_notes", { p_user: me.userId, p_items: items })).data).toBe(1);
    const mine = await me.supabase.from("user_places").select("place_id, note").eq("user_id", me.userId);
    expect(Object.fromEntries((mine.data ?? []).map((r) => [r.place_id, r.note]))).toEqual({ [a]: "원본 메모", [b]: "내가 고친 메모" });

    expect((await me.supabase.rpc("fill_imported_notes", { p_user: other.userId, p_items: [{ place_id: c, prev: "", memo: "남의 메모" }] })).data).toBe(0);
    expect((await other.supabase.from("user_places").select("note").eq("user_id", other.userId).single()).data?.note).toBe("");
  }, 30_000);

  it("가져온 원본 수는 리스트 단위로 센다", async () => {
    const me = await signUpTestUser();
    expect(await countImportSources(me.supabase, me.userId)).toBe(0);
    const [a, b] = await makePlaces(2);
    const row = (source_list_id: string, place_id: string, i: number) => ({ user_id: me.userId, source: "naver", source_list_id, source_place_id: `p-${runId}-${i}`, place_id });
    const { error } = await testAdminClient().from("imported_items").insert([row("L1", a, 0), row("L1", b, 1), row("L2", a, 2)]);
    if (error) throw error;
    expect(await countImportSources(me.supabase, me.userId)).toBe(2);
  }, 30_000);

  it("외부 호출 하루 상한을 넘기면 거절한다", async () => {
    const admin = testAdminClient();
    const api = `test-${runId}`;
    expect((await admin.rpc("claim_api_calls", { p_api: api, p_n: 2, p_cap: 3 })).data).toBe(true);
    expect((await admin.rpc("claim_api_calls", { p_api: api, p_n: 2, p_cap: 3 })).data).toBe(false);
    expect((await admin.rpc("claim_api_calls", { p_api: api, p_n: 1, p_cap: 3 })).data).toBe(true);
    await admin.from("api_usage").delete().eq("api", api);
    const me = await signUpTestUser();
    expect((await me.supabase.rpc("claim_api_calls", { p_api: api, p_n: 1, p_cap: 3 })).error).not.toBeNull();
  }, 30_000);
});
