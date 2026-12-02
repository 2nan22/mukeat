import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BRAND_NAME, TAGLINE } from "@/components/brand/Wordmark";

export const OG_SIZE = { width: 1200, height: 630 };

const STATIC = join(process.cwd(), "node_modules/pretendard/dist/public/static");
const iconPath = join(process.cwd(), "public/icon-512.png");

// 카드 색 — 앱 브랜드 주황(#c8410b)을 아주 옅게 깐 따뜻한 바탕 (119-2, 사용자 '미리보기 이쁘게')
const C = { bg: "#fbf6f0", ink: "#17181c", sub: "#5b5f69", faint: "#9a9ea7", brand: "#c8410b", halo: "#f8e3d3", chip: "#ffffff", line: "#ecdcce" };

async function dataUri(path: string, mime: string): Promise<string> {
  return `data:${mime};base64,${(await readFile(path)).toString("base64")}`;
}

// 제목 길이에 맞춰 글자 크기 — 두 줄 안에 들어가게
function titleSize(title: string): number {
  const n = [...title].length;
  return n <= 8 ? 88 : n <= 12 ? 76 : n <= 18 ? 64 : 54;
}

// 메신저 미리보기 카드 — 왼쪽 위 로고, 가운데 큰 제목과 칩, 아래 태그라인, 오른쪽 큰 원 안 그림
// art: public/ 아래 그림 경로(업종 그림 등) · initial: 사람 별명 첫 글자(프로필) · 둘 다 없으면 앱 아이콘. 가게 · 프로필 · 리스트가 같은 틀
export async function ogCard({ title, chips = [], art, initial }: { title: string; chips?: string[]; art?: string; initial?: string }) {
  const artPath = art ? join(process.cwd(), "public", art) : iconPath;
  const artMime = artPath.endsWith(".svg") ? "image/svg+xml" : "image/png";
  const [bold, semi, icon, artSrc] = await Promise.all([
    readFile(join(STATIC, "Pretendard-ExtraBold.otf")),
    readFile(join(STATIC, "Pretendard-SemiBold.otf")),
    dataUri(iconPath, "image/png"),
    dataUri(artPath, artMime).catch(() => dataUri(iconPath, "image/png")),
  ]);
  const isIcon = artSrc.startsWith("data:image/png") && !art;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: C.bg, color: C.ink, fontFamily: "Pretendard" }}>
        {/* 오른쪽 큰 원 — 화면 밖으로 조금 걸쳐 움직임이 있게 */}
        <div style={{ position: "absolute", right: -70, top: 95, width: 520, height: 520, borderRadius: 999, background: C.halo, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {initial ? (
            <div style={{ width: 300, height: 300, marginRight: 60, borderRadius: 999, background: C.chip, border: `6px solid ${C.line}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 150, fontWeight: 800, color: C.brand }}>
              {initial}
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- 이미지 응답 안에서는 img 만 쓴다
            <img src={artSrc} width={isIcon ? 300 : 330} height={isIcon ? 300 : 330} alt="" style={{ marginRight: 60, borderRadius: isIcon ? 68 : 0 }} />
          )}
        </div>
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", width: 760, height: "100%", padding: "72px 0 68px 80px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- 이미지 응답 안에서는 img 만 쓴다 */}
            <img src={icon} width={52} height={52} alt="" style={{ borderRadius: 12 }} />
            <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -0.5 }}>{BRAND_NAME}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
            <div style={{ fontSize: titleSize(title), fontWeight: 800, lineHeight: 1.12, letterSpacing: -2.5, maxWidth: 620, wordBreak: "keep-all" }}>{title}</div>
            {chips.length > 0 && (
              <div style={{ display: "flex", gap: 12 }}>
                {chips.map((c) => (
                  <div key={c} style={{ display: "flex", fontSize: 30, fontWeight: 600, color: C.sub, background: C.chip, border: `2px solid ${C.line}`, borderRadius: 999, padding: "8px 24px" }}>
                    {c}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, fontWeight: 600, color: C.faint }}>
            <div style={{ width: 28, height: 4, borderRadius: 2, background: C.brand }} />
            {TAGLINE.ko}
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Pretendard", data: bold, weight: 800, style: "normal" },
        { name: "Pretendard", data: semi, weight: 600, style: "normal" },
      ],
    },
  );
}
