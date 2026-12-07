import { beforeEach, describe, expect, it } from "vitest";
import { canGoBack, clearPaths, forgetCurrent, recordPath, restartAt } from "./history";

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
