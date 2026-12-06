import { beforeEach, describe, expect, it, vi } from "vitest";
import fixture from "./kakaoHours.fixture.json";

// 메뉴 · 영업시간이 카카오 장소 정보 받기 하나를 나눠 쓴다 (155, 3차 QA T15)
vi.mock("next/cache", () => ({ cacheLife: () => {} }));
const timedFetch = vi.fn();
vi.mock("@/lib/http/timedFetch", () => ({ timedFetch: (...a: unknown[]) => timedFetch(...a) }));

const { getKakaoPlacePanel } = await import("./kakaoPlace");
const { getMenu } = await import("./menu");
const { getOpenHours } = await import("./hours");

const panel = { ...fixture, menu: { menus: { items: [{ name: " 칼국수 ", price: 9000, desc: null, is_recommend: true }], items_updated_at: "2026-12-01" } }, photo: { big: "x".repeat(1000) } };
const target = { name: "가게", lat: 37.5, lng: 127, kakaoPlaceId: "123" };

beforeEach(() => {
  timedFetch.mockReset();
  timedFetch.mockImplementation(async () => new Response(JSON.stringify(panel), { status: 200 }));
});

describe("getKakaoPlacePanel", () => {
  it("쓰는 두 칸만 담는다", async () => {
    const p = await getKakaoPlacePanel("123");
    expect(Object.keys(p ?? {}).sort()).toEqual(["menu", "open_hours"]);
  });

  it("404 는 없음, 5xx 는 던져 캐시에 남지 않게", async () => {
    timedFetch.mockResolvedValueOnce(new Response("", { status: 404 }));
    expect(await getKakaoPlacePanel("123")).toBeNull();
    timedFetch.mockResolvedValueOnce(new Response("", { status: 503 }));
    await expect(getKakaoPlacePanel("123")).rejects.toThrow();
  });
});

describe("메뉴 · 영업시간", () => {
  it("같은 장소 정보에서 각자 읽는다", async () => {
    const menu = await getMenu(target);
    const hours = await getOpenHours(target);
    expect(menu).toMatchObject({ source: "kakao", url: "https://place.map.kakao.com/123", items: [{ name: "칼국수", price: 9000, recommended: true }] });
    expect(hours?.days.length).toBeGreaterThan(0);
    expect(timedFetch.mock.calls.every(([url]) => String(url).includes("123"))).toBe(true);
  });
});
