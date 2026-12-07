// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

// 로컬 Kong 502 한 번 더 보내기 (162)
describe("gatewayRetry", () => {
  const realFetch = globalThis.fetch;
  const realUrl = process.env.SUPABASE_TEST_URL;
  afterEach(() => {
    globalThis.fetch = realFetch;
    process.env.SUPABASE_TEST_URL = realUrl;
    if (realUrl === undefined) delete process.env.SUPABASE_TEST_URL;
  });

  async function load(statuses: number[]) {
    const stub = vi.fn(async () => new Response("x", { status: statuses.shift() ?? 200 }));
    globalThis.fetch = stub as unknown as typeof fetch;
    process.env.SUPABASE_TEST_URL = "http://127.0.0.1:55321";
    vi.resetModules();
    await import("./gatewayRetry");
    return stub;
  }

  it("로컬 주소의 502 는 같은 요청을 한 번 더 보낸다", async () => {
    const stub = await load([502, 201]);
    const res = await fetch("http://127.0.0.1:55321/rest/v1/user_places", { method: "POST", body: "{}" });
    expect(res.status).toBe(201);
    expect(stub).toHaveBeenCalledTimes(2);
    expect(stub.mock.calls[1]).toEqual(stub.mock.calls[0]);
  });

  it("다른 주소 · 다른 오류는 그대로, 두 번째 502 도 그대로", async () => {
    let stub = await load([502]);
    expect((await fetch("https://example.com/x")).status).toBe(502);
    expect(stub).toHaveBeenCalledTimes(1);
    stub = await load([500]);
    expect((await fetch("http://127.0.0.1:55321/rest/v1/x")).status).toBe(500);
    expect(stub).toHaveBeenCalledTimes(1);
    stub = await load([502, 502]);
    expect((await fetch("http://127.0.0.1:55321/rest/v1/x")).status).toBe(502);
    expect(stub).toHaveBeenCalledTimes(2);
  });
});
