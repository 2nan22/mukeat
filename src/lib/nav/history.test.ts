import { beforeEach, describe, expect, it } from "vitest";
import { canGoBack, clearPaths, forgetCurrent, historyGrew, recordPath, restartAt } from "./history";

// 158 — 로그인으로 들어온 화면에서 상위 화면으로 바꿔 들어간 뒤, 다음 뒤로가기가 앱 밖으로 나가던 것
describe("앱 안 기록", () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.pushState(null, "", "/a");
    window.history.pushState(null, "", "/b");
  });

  it("상위 화면으로 바꿔 들어가면 지금 화면은 기록에서 빠짐", () => {
    restartAt("/meet/1");
    expect(canGoBack()).toBe(false);
    forgetCurrent();
    recordPath("/meet");
    expect(canGoBack()).toBe(false);
  });

  it("앱 안에서 지나온 화면이 있으면 뒤로", () => {
    restartAt("/home");
    recordPath("/meet");
    expect(canGoBack()).toBe(true);
  });
});

// 160 — 시작 화면을 거쳐 로그인하면 시작 화면은 뒤로가기 대상이 아님
describe("시작 화면", () => {
  it("시작 화면에서 기록을 비우면 다음 화면에서 뒤로 대신 상위 화면", () => {
    sessionStorage.clear();
    recordPath("/home");
    clearPaths();
    recordPath("/meet");
    expect(canGoBack()).toBe(false);
  });
});

// 180 — 주소로 바로 연 화면이 Suspense 안 redirect 로 넘어가면 기록은 한 칸인데 앱 기록이 두 칸이 되어 뒤로가 앱 밖으로 나가던 것
describe("브라우저 기록이 늘지 않은 이동", () => {
  beforeEach(() => sessionStorage.clear());

  it("바꿔 넣은 이동은 맨 위를 바꿈 — 바로 연 화면에서 넘어가도 뒤로 대신 상위 화면", () => {
    recordPath("/meet/1/course", true);
    recordPath("/meet/1", false);
    expect(canGoBack()).toBe(false);
  });

  it("앞 화면으로 돌아간 이동은 그대로 한 칸 뺌", () => {
    recordPath("/meet", true);
    recordPath("/meet/1", true);
    recordPath("/meet", false);
    expect(canGoBack()).toBe(false);
  });

  it("늘어난 이동은 쌓음", () => {
    recordPath("/meet", true);
    recordPath("/meet/1", true);
    expect(canGoBack()).toBe(true);
  });

  it("기록 길이는 처음엔 늘었다고 보고, 같으면 안 늘었다고 봄", () => {
    expect(historyGrew()).toBe(true);
    expect(historyGrew()).toBe(false);
    window.history.pushState(null, "", "/c");
    expect(historyGrew()).toBe(true);
  });
});
