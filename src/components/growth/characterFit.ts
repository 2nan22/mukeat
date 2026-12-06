import type { Branch } from "@/domain/growth";
import type { CharacterId } from "./Character";

// 그림(64칸)마다 그림자를 뺀 몸의 영역 [x1, y1, x2, y2] — 단계마다 크기 · 자리가 달라 원 안에 맞출 때 쓴다
// 그림을 바꾸면 다시 잰다(브라우저에서 그림자 타원을 뺀 getBBox)
const BOX: Record<string, [number, number, number, number]> = {
  "sangu/stage1": [19, 29, 45, 55.8], "sangu/stage2": [16, 25.6, 48, 56.3], "sangu/stage3": [13, 25.1, 51, 56.8], "sangu/stage4": [10, 24.5, 54, 57.3], "sangu/stage5": [7, 12, 57, 57.8], "sangu/soup": [10, 13, 54, 57.3], "sangu/bread": [10, 20, 54, 57.3],
  "sobok/stage1": [19, 38, 45, 55], "sobok/stage2": [17, 32, 47, 54], "sobok/stage3": [11.2, 26, 52.8, 53], "sobok/stage4": [9.2, 21, 62.3, 53], "sobok/stage5": [7.2, 11.7, 64.3, 53], "sobok/soup": [9.2, 17, 62.3, 53], "sobok/bread": [9.2, 21.3, 54.8, 53],
  "dudu/stage1": [22, 39, 42, 51.5], "dudu/stage2": [19, 37.6, 45, 52.5], "dudu/stage3": [12.9, 34.6, 51.1, 52.5], "dudu/stage4": [9.9, 23, 55.6, 52.5], "dudu/stage5": [7, 18, 57, 54], "dudu/soup": [10, 20, 54, 53], "dudu/bread": [9.9, 21, 54.1, 51],
};

// 배율은 셋 중 작은 것 — 가로 지름의 90% · 세로 75% · 대각선 106%(넓적한 상구는 100%). 가장자리에 여백을 남겨 잘려 보이지 않게
// 긴 변 하나로 맞추면 밥공기 · 만두처럼 납작한 그림은 위아래가 비고(136-2), 원까지 채우면 잘려 보인다(136-3)
const MAX_SCALE = 2.6;
// 상구(상)처럼 넓은 상판 · 벌어진 다리가 몸 영역 네 귀퉁이까지 차는 그림은 대각선이 지름을 넘으면 귀퉁이가 원에 잘린다
// 그래서 가로로 넓은 상구 그림만 대각선 100% 까지 (154, 3차 QA T23 · 결정 5 A — 둥근 그릇 · 만두는 귀퉁이가 비어 그대로)
const CORNER_FILLED: CharacterId[] = ["sangu"];

export function characterBoxKey(id: CharacterId, stage: number, branch: Branch | null): string {
  return `${id}/${branch && stage >= 4 ? branch : `stage${stage}`}`;
}

// 원 안에 몸을 가운데로 — CSS transform 한 줄 (scale 먼저, 이동은 그림 크기 대비 %)
export function avatarFit(id: CharacterId, stage: number, branch: Branch | null): string {
  const b = BOX[characterBoxKey(id, stage, branch)];
  if (!b) return "translateY(6%) scale(1.28)";
  const [x1, y1, x2, y2] = b;
  const w = x2 - x1;
  const h = y2 - y1;
  const diag = CORNER_FILLED.includes(id) && w > h ? 1 : 1.06;
  const k = Math.min((0.9 * 64) / w, (0.75 * 64) / h, (diag * 64) / Math.hypot(w, h), MAX_SCALE);
  const dx = ((32 - (x1 + x2) / 2) / 64) * 100;
  const dy = ((32 - (y1 + y2) / 2) / 64) * 100;
  return `scale(${k.toFixed(3)}) translate(${dx.toFixed(2)}%, ${dy.toFixed(2)}%)`;
}

export const CHARACTER_BOX_KEYS = Object.keys(BOX);
