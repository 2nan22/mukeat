"use client";

import { useSyncExternalStore } from "react";
import { Character, DEFAULT_CHARACTER, isCharacterId } from "@/components/growth/Character";
import type { Branch } from "@/domain/growth";
import { readSnap } from "./growthClient";

// 서버를 다시 부르지 않고 기기에 기억한 내 캐릭터 모습으로 (133) — 없으면(로그인 전 · 안 고름) 상구 첫 단계
// calm: 눈 깜빡임만(빈 화면 · 오류) · 아니면 캐릭터 고유 움직임(끝낸 화면)
const noSubscribe = () => () => {};
function snapKey(): string {
  const s = readSnap();
  return s ? `${s.character}|${s.stage}|${s.branch ?? ""}` : "";
}

export function MyCharacter({ size, calm = false }: { size: number; calm?: boolean }) {
  const key = useSyncExternalStore(noSubscribe, snapKey, () => "");
  const [c, stage, branch] = key.split("|");
  const id = isCharacterId(c) ? c : DEFAULT_CHARACTER;
  return <Character id={id} stage={isCharacterId(c) ? Number(stage) || 1 : 1} branch={(branch || null) as Branch | null} size={size} motion={!calm} calm={calm} />;
}
