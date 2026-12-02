import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BRAND_NAME, BRAND_NAME_EN, CHOPSTICKS, SPOON_HEAD, SPOON_STICK, SYMBOL_VIEWBOX, TAGLINE } from "@/components/brand/Wordmark";

export const OG_SIZE = { width: 1200, height: 630 };

const STATIC = join(process.cwd(), "node_modules/pretendard/dist/public/static");

// 카드 색 — 브랜드 주황을 아주 옅게 깐 따뜻한 바탕, 주황은 수저 심볼 한 곳만
const C = { bg: "#fbf6f0", arc: "#f8e9dc", plate: "#ffffff", line: "#ecdcce", ink: "#17181c", sub: "#5b5f69", faint: "#9a9ea7", brand: "#c8410b" };
// 메신저가 정사각으로 잘라도 남는 가운데 폭 — 글은 모두 이 안에 둔다
const SAFE = 590;
const TITLE_MAX = 26;

const SYMBOL_SRC = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SYMBOL_VIEWBOX}" fill="${C.brand}"><path d="${SPOON_STICK}"/><ellipse cx="${SPOON_HEAD.cx}" cy="${SPOON_HEAD.cy}" rx="${SPOON_HEAD.rx}" ry="${SPOON_HEAD.ry}"/>${CHOPSTICKS.map((d) => `<path d="${d}"/>`).join("")}</svg>`,
).toString("base64")}`;

// 글자 폭 어림 — 한글 1, 영문 · 숫자 0.65, 빈칸 0.3
function unit(ch: string): number {
  return ch === " " ? 0.3 : ch.charCodeAt(0) > 0x2e7f ? 1 : 0.65;
}

// 두 줄을 넘길 만큼 긴 제목은 말줄임
function clip(title: string): string {
  let n = 0;
  let out = "";
  for (const ch of title) {
    n += unit(ch);
    if (n > TITLE_MAX) return `${out.trimEnd()}…`;
    out += ch;
  }
  return out;
}

// 제목 길이에 맞춰 글자 크기 — 가운데 폭 안에서 두 줄 이내
function titleSize(title: string): number {
  const n = [...title].reduce((sum, ch) => sum + unit(ch), 0);
  return n <= 8 ? 80 : n <= 16 ? 64 : n <= 20 ? 56 : 48;
}

// 글자 로고 묶음 — 수저 심볼 + 먹킷 + 영문, 앱의 Wordmark 와 같은 비율 (h: 심볼 높이)
function Mark({ h }: { h: number }) {
  const ko = h * 0.66;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: h * 0.26 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 이미지 응답 안에서는 img 만 쓴다 */}
      <img src={SYMBOL_SRC} width={Math.round(h * 0.7)} height={h} alt="" />
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: h }}>
        <div style={{ display: "flex", fontSize: ko, fontWeight: 800, lineHeight: 0.8, letterSpacing: ko * -0.02, marginTop: h * 0.03 }}>{BRAND_NAME}</div>
        <div style={{ display: "flex", fontSize: ko * 0.378, fontWeight: 600, lineHeight: 0.75, letterSpacing: ko * 0.0324, color: C.sub }}>{BRAND_NAME_EN}</div>
      </div>
    </div>
  );
}

// 메신저 미리보기 카드 — 가운데 한 덩어리(접시 위 그림 › 제목 › 보조 줄 › 로고와 태그라인)라 정사각 · 가로 어느 쪽으로 잘려도 읽힌다
// title 이 없으면 브랜드만 · art: public/ 아래 그림 경로 · initial: 별명 첫 글자 · meta: 보조 줄 최대 두 칸
export async function ogCard({ title, meta = [], art, initial }: { title?: string; meta?: string[]; art?: string; initial?: string }) {
  const artPath = art ? join(process.cwd(), "public", art) : null;
  const [bold, semi, artSrc] = await Promise.all([
    readFile(join(STATIC, "Pretendard-ExtraBold.otf")),
    readFile(join(STATIC, "Pretendard-SemiBold.otf")),
    artPath
      ? readFile(artPath)
          .then((b) => `data:${artPath.endsWith(".svg") ? "image/svg+xml" : "image/png"};base64,${b.toString("base64")}`)
          .catch(() => null)
      : null,
  ]);
  const shown = title ? clip(title) : "";
  const size = titleSize(shown);
  const plate = initial || artSrc;
  // 제목이 두 줄이 될 만큼 길면 접시를 줄여 아래 글자 로고와 겹치지 않게 (122)
  const long = [...shown].reduce((sum, ch) => sum + unit(ch), 0) * size > SAFE * 1.05;
  const ring = long ? 176 : 232;
  const dish = long ? 140 : 184;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: C.bg, color: C.ink, fontFamily: "Pretendard" }}>
        {title ? (
          <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", width: "100%", height: "100%", padding: "30px 0 44px" }}>
            {/* 아래 글자 로고 줄과 띄움 — 정보 줄과 붙어 보였던 것 (123) */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, marginBottom: 36 }}>
              {plate && (
                // 접시 둘레 옅은 원 — 위로 걸친 큰 원호는 작게 보면 그림이 잘린 것처럼 보여 없앰 (122)
                <div style={{ width: ring, height: ring, marginBottom: long ? 10 : 18, borderRadius: 999, background: C.arc, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ width: dish, height: dish, borderRadius: 999, background: C.plate, border: `2px solid ${C.line}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {initial ? (
                    <div style={{ display: "flex", fontSize: long ? 72 : 96, fontWeight: 800 }}>{initial}</div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element -- 이미지 응답 안에서는 img 만 쓴다
                    <img src={artSrc ?? ""} width={long ? 100 : 128} height={long ? 100 : 128} alt="" />
                  )}
                </div>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "center", textAlign: "center", width: SAFE, fontSize: size, fontWeight: 800, lineHeight: 1.16, letterSpacing: size * -0.02, wordBreak: "keep-all" }}>{shown}</div>
              {meta.length > 0 && (
                <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 14, fontSize: 28, fontWeight: 600, color: C.sub }}>
                  <div style={{ display: "flex" }}>{meta[0]}</div>
                  {meta[1] && <div style={{ display: "flex", width: 2, height: 22, background: C.line }} />}
                  {meta[1] && <div style={{ display: "flex" }}>{meta[1]}</div>}
                </div>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 22, height: 56 }}>
              <Mark h={56} />
              <div style={{ display: "flex", width: 2, height: 36, background: C.line }} />
              <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                <div style={{ display: "flex", fontSize: 24, fontWeight: 600, color: C.sub }}>{TAGLINE.ko}</div>
                <div style={{ display: "flex", fontSize: 13, fontWeight: 600, letterSpacing: 1.56, color: C.faint }}>{TAGLINE.en}</div>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 44, width: "100%", height: "100%" }}>
            <Mark h={150} />
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
              <div style={{ display: "flex", fontSize: 44, fontWeight: 800, letterSpacing: -0.88 }}>{TAGLINE.ko}</div>
              <div style={{ display: "flex", fontSize: 20, fontWeight: 600, letterSpacing: 2.4, color: C.faint }}>{TAGLINE.en}</div>
            </div>
          </div>
        )}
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
