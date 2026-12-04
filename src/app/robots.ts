import type { MetadataRoute } from "next";
import { SITE_URL } from "@/components/brand/Wordmark";

// 검색 로봇 — 공개 화면은 열어 두고, 서버 처리 · 로그인 왕복 주소만 막는다 (138)
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
