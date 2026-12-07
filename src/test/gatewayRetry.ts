// 로컬 DB 시험의 가끔 실패 (162) — 로컬 Supabase 의 Kong 이 PostgREST 와 맺어 둔 연결을 다시 쓰다
// 저쪽이 막 닫은 연결이면 "upstream prematurely closed" 로 502 를 돌려준다. GET 은 Kong 이 알아서 다시 보내지만
// POST · PATCH 는 그대로 502 라, 확인 안 하는 준비 insert 가 조용히 빠져 엉뚱한 단언이 실패했다
// (defaultVisibility 의 set_default_visibility · reactions 의 user_places insert · security98 의 PATCH).
// 요청이 PostgREST 에 닿기 전에 끊긴 것이라 시험에서는 한 번 더 보낸다 — 로컬 시험 주소에만, 앱 코드는 그대로
const localUrl = process.env.SUPABASE_TEST_URL;

if (localUrl) {
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const res = await original(input, init);
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (res.status !== 502 || !url.startsWith(localUrl) || input instanceof Request) return res;
    await res.body?.cancel();
    return original(input, init);
  };
}

export {};
