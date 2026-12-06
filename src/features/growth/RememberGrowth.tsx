"use client";

import { useEffect } from "react";
import { claimGrowthDevice, writeSnap, type GrowthSnap } from "./growthClient";

// 내 정보 · 성장 화면을 볼 때 지금 값을 기기에 — 저장 직후 경험치 줄의 시작점 · 빈 화면 캐릭터 모습 (133)
// 기억의 주인도 이때 맞춘다 (154, 3차 QA T12) — 성장 화면은 주인만
export function RememberGrowth({ snap, user }: { snap?: GrowthSnap; user: string }) {
  useEffect(() => {
    claimGrowthDevice(user);
    if (snap) writeSnap(snap);
  }, [snap, user]);
  return null;
}
