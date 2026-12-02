"use client";

import { useEffect, useRef, useState } from "react";

// 움직이는 캐릭터 (129, 사용자 '캐릭터 애니메이션 · 너가 만들기') — 라이브러리 없이 SVG 를 부분으로 나눠 CSS 로 움직인다
// 평소: 숨쉬기 · 그림자 · 눈 깜빡임. 단계가 오른 뒤 처음 볼 때 한 번 통 튀며 반짝 (celebrate)
// 동작 줄이기를 켠 기기는 globals.css 가 모두 멈춘다 · 교체 지점: 나중에 Rive / Lottie 로 바꿀 때 이 파일만

const cache = new Map<string, Promise<string>>();

// 그림 파일의 묶음에 이름표 — 첫 그림자 타원 › ch-shadow, 나머지 › ch-body, 눈 · 눈빛 › ch-eyes (public/growth 그림 공통 구조)
function mark(svg: string): string {
  let s = svg.trim().replace(/^(<svg[^>]*>)(<ellipse[^>]*\/>)/, '$1<g class="ch-shadow">$2</g><g class="ch-body">');
  if (!s.includes('class="ch-body"')) s = s.replace(/^(<svg[^>]*>)/, '$1<g class="ch-body">');
  s = s.replace(/<\/svg>$/, "</g></svg>");
  return s.replace(/<g fill="#17181c">/g, '<g class="ch-eyes" fill="#17181c">').replace(/<g fill="#fff">/g, '<g class="ch-eyes" fill="#fff">');
}

function load(src: string): Promise<string> {
  let p = cache.get(src);
  if (!p) {
    p = fetch(src).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))).then(mark);
    cache.set(src, p);
  }
  return p;
}

const SEEN_KEY = "mukeat-growth-seen";
// 반짝이 여섯 개 — 가운데에서 바깥으로 (단위: 캐릭터 크기 대비 %)
const SPARKS: [number, number, string][] = [
  [-46, -30, "#f5b72e"], [44, -36, "#c8410b"], [-52, 10, "#c8410b"], [50, 6, "#f5b72e"], [-20, -52, "#6aa84f"], [24, -54, "#f5b72e"],
];

export function CharacterMotion({ src, size, seenKey, celebrate }: { src: string; size: number; seenKey: string; celebrate: boolean }) {
  const [svg, setSvg] = useState<string | null>(null);
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let alive = true;
    load(src)
      .then((s) => alive && setSvg(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [src]);

  // 단계가 오른 뒤 처음 볼 때만 — 처음 쓰는 기기는 조용히 기억만 한다
  useEffect(() => {
    if (!celebrate || !svg) return;
    let prev: string | null = null;
    try {
      prev = localStorage.getItem(SEEN_KEY);
      localStorage.setItem(SEEN_KEY, seenKey);
    } catch {
      return;
    }
    const [pid, pstage] = (prev ?? "").split(":");
    const [id, stage] = seenKey.split(":");
    if (prev && pid === id && Number(stage) > Number(pstage)) box.current?.classList.add("ch-grow");
  }, [celebrate, svg, seenKey]);

  return (
    <span ref={box} className="ch" style={{ width: size, height: size }} aria-hidden="true">
      {svg ? (
        <span className="ch-art" dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- 그림을 받기 전 같은 모양으로 먼저
        <img src={src} width={size} height={size} alt="" className="block" />
      )}
      {celebrate &&
        SPARKS.map(([dx, dy, c], i) => (
          <span key={i} className="ch-spark" style={{ background: c, ["--dx" as string]: `${dx}%`, ["--dy" as string]: `${dy}%`, animationDelay: `${0.2 + i * 0.04}s` }} />
        ))}
    </span>
  );
}
