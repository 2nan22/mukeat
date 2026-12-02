import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BRAND_NAME, TAGLINE } from "@/components/brand/Wordmark";

export const alt = "먹킷, 아는 사람의 맛집 지도";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const fontPath = join(process.cwd(), "node_modules/pretendard/dist/public/static/Pretendard-Bold.otf");
const iconPath = join(process.cwd(), "public/icon-512.png");

// 메신저 미리보기 기본 그림 — 따로 그림이 없는 화면(시작 화면 · 가게 · 프로필 링크)이 모두 이 그림을 쓴다
export default async function Image() {
  const [font, icon] = await Promise.all([readFile(fontPath), readFile(iconPath)]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 64, padding: 96, background: "#ffffff", color: "#17181c", fontFamily: "Pretendard" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 이미지 응답 안에서는 img 만 쓴다 */}
        <img src={`data:image/png;base64,${icon.toString("base64")}`} width={260} height={260} alt="" style={{ borderRadius: 58 }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 112, lineHeight: 1, letterSpacing: -3 }}>{BRAND_NAME}</div>
          <div style={{ fontSize: 48, letterSpacing: -1 }}>{TAGLINE.ko}</div>
          <div style={{ fontSize: 26, letterSpacing: 2, color: "#8a8f99" }}>{TAGLINE.en}</div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Pretendard", data: font, weight: 700, style: "normal" }] },
  );
}
