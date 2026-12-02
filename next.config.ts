import type { NextConfig } from "next";

// 버전 — 날짜 버전(CalVer YY.M.D, 한국 시각 빌드 날짜) + 빌드(커밋 앞 7자리) (65)
// 앱 스토어 버전 형식(정수 세 마디)과 맞춤 · 같은 날 여러 번 배포하면 빌드로 구분
const kst = new Date(Date.now() + 9 * 3600_000);
const APP_VERSION = `${kst.getUTCFullYear() % 100}.${kst.getUTCMonth() + 1}.${kst.getUTCDate()}`;
const APP_BUILD = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local";

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_APP_VERSION: APP_VERSION, NEXT_PUBLIC_APP_BUILD: APP_BUILD },
  cacheComponents: true,
  devIndicators: false,
  // 공유 미리보기 그림(opengraph-image)이 서버에서 읽는 글꼴 · 업종 그림 — 운영 함수 묶음에 넣지 않으면 500 (125)
  // 글꼴은 assets/fonts 에 복사본(pnpm 의 node_modules 바로가기는 운영 묶음에서 안 풀림, OFL)
  outputFileTracingIncludes: {
    "/**/opengraph-image*": [
      "./assets/fonts/*.otf",
      "./public/food/flat/*.svg",
      "./public/food/3d/*.png",
    ],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
