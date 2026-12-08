import { isRated, type Tier } from "@/domain/tier";
import type { RatingVisibility } from "./rating";

// 첫 숟가락 시트를 띄울 때 (164) — 계정 기본값이 없고 다녀온 등급을 저장하려 할 때만. 가고 싶은 곳 · 평가 전엔 묻지 않는다
export function asksFirstVisibility(defaultVisibility: RatingVisibility | null, tier: Tier): boolean {
  return defaultVisibility === null && isRated(tier);
}
