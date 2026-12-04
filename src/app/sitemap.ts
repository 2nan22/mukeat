import type { MetadataRoute } from "next";
import { SITE_URL } from "@/components/brand/Wordmark";

// 로그인 없이 보는 고정 화면만 — 가게 · 프로필 · 공유 리스트는 링크로 찾아 들어온다 (138)
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/terms", "/privacy"].map((path) => ({ url: `${SITE_URL}${path}` }));
}
