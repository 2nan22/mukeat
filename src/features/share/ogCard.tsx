import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BRAND_NAME } from "@/components/brand/Wordmark";

export const OG_SIZE = { width: 1200, height: 630 };

const fontPath = join(process.cwd(), "node_modules/pretendard/dist/public/static/Pretendard-Bold.otf");
const iconPath = join(process.cwd(), "public/icon-512.png");

// 메신저 미리보기 카드 — 위 앱 아이콘과 이름, 아래 제목과 한 줄. 리스트 · 프로필이 같은 틀을 쓴다
export async function ogCard({ title, sub }: { title: string; sub: string }) {
  const [font, icon] = await Promise.all([readFile(fontPath), readFile(iconPath)]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#ffffff", color: "#17181c", fontFamily: "Pretendard" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- 이미지 응답 안에서는 img 만 쓴다 */}
          <img src={`data:image/png;base64,${icon.toString("base64")}`} width={56} height={56} alt="" style={{ borderRadius: 13 }} />
          <div style={{ fontSize: 34 }}>{BRAND_NAME}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 76, lineHeight: 1.15, letterSpacing: -2 }}>{title}</div>
          <div style={{ fontSize: 36, color: "#5b5f69" }}>{sub}</div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: [{ name: "Pretendard", data: font, weight: 700, style: "normal" }] },
  );
}
