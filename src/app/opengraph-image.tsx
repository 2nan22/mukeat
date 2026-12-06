import { BRAND_NAME, TAGLINE } from "@/components/brand/Wordmark";
import { brandCard } from "@/features/share/ogCard";

export const alt = `${BRAND_NAME}, ${TAGLINE.ko}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// 메신저 미리보기 기본 그림 — 따로 그림이 없는 화면이 모두 이 그림을 쓴다
export default function Image() {
  return brandCard();
}
