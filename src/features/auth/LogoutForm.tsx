"use client";

import { forgetGrowthDevice } from "@/features/growth/growthClient";

// 로그아웃 — 이 탭에 기억한 지도 자리 · 이동 기록(sessionStorage)도 지운다 (151, 96 QA)
// 같은 탭에서 다른 계정으로 로그인하면 앞 사람이 보던 동네로 지도가 열리던 것
// 기기에 남긴 성장 기억도 (154, 3차 QA T12)
export function LogoutForm() {
  return (
    <form
      action="/auth/logout"
      method="post"
      onSubmit={() => {
        try {
          sessionStorage.clear();
        } catch {}
        forgetGrowthDevice();
      }}
      className="flex justify-center px-5 pt-10 pb-[calc(2rem+env(safe-area-inset-bottom))]"
    >
      <button type="submit" className="h-11 px-3 text-meta text-muted">
        로그아웃
      </button>
    </form>
  );
}
