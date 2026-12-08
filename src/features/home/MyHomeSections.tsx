import { HomeMapStrip } from "./HomeMiniMap";
import type { MyHome } from "./myHome";

// 홈 위쪽 회색 줄 아래 내 지도 — 저장한 곳이 없으면 띠도 없음 (첫 행동은 위 가져오기 카드)
export function MyMap({ home }: { home: MyHome }) {
  if (home.points.length === 0) return null;
  return <HomeMapStrip points={home.points} />;
}
