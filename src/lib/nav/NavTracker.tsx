"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { clearPaths, historyGrew, recordPath, restartAt } from "./history";

// 외부 로그인 콜백은 도착 주소에 from=auth 를 붙인다 — 그 화면부터 앱 기록을 새로 시작하고 표시는 주소에서 지운다
export const FROM_AUTH = "auth";

export function NavTracker() {
  const pathname = usePathname();
  const from = useSearchParams().get("from");
  useEffect(() => {
    const grew = historyGrew();
    // 시작 화면의 ?next= 는 로그인 버튼에 이미 실렸다 — 주소에 남기면 뒤로가기 · 홈 화면 앱 시작 주소가 되어
    // 로그인된 뒤엔 열 때마다 그 화면으로 튕겼다(약속 목록에 갇힘, 160 아이폰 제보). 기록도 여기서 비운다
    if (pathname === "/") {
      clearPaths();
      const url = new URL(window.location.href);
      if (url.searchParams.has("next")) {
        url.searchParams.delete("next");
        window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      }
      return;
    }
    if (from !== FROM_AUTH) return recordPath(pathname, grew);
    restartAt(pathname);
    const url = new URL(window.location.href);
    url.searchParams.delete("from");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [pathname, from]);
  return null;
}
