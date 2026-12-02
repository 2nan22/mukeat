"use client";

import { useEffect } from "react";
import { writeSnap, type GrowthSnap } from "./growthClient";

// 내 정보 · 성장 화면을 볼 때 지금 값을 기기에 — 저장 직후 경험치 줄의 시작점 · 빈 화면 캐릭터 모습 (133)
export function RememberGrowth({ snap }: { snap: GrowthSnap }) {
  useEffect(() => writeSnap(snap), [snap]);
  return null;
}
