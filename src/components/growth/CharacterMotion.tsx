"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";

// 움직이는 캐릭터 (129 · 130, 사용자 '김이 나거나 점프하거나 생동감 · 캐릭터 특성 살려서')
// 라이브러리 없이 SVG 를 부분으로 나눠 CSS 로 움직인다 — 상구는 흔들흔들 다리 콩콩 · 소복이는 통통 점프 · 두두는 말랑 흔들
// 따뜻한 음식은 김이 모락모락(그림에 김이 있으면 그 김을, 없으면 위에 김을 더함 · 빵은 김 없음)
// 단계가 오른 뒤 처음 볼 때 한 번 통 튀며 반짝 (celebrate) · 동작 줄이기면 globals.css 가 모두 멈춘다
// 교체 지점: 나중에 Rive / Lottie 로 바꿀 때 이 파일만

const cache = new Map<string, Promise<string>>();

// 그림 파일의 묶음에 이름표 (public/growth 그림 공통 구조)
// 첫 그림자 타원 › ch-shadow · 나머지 › ch-body · 눈 · 눈빛 › ch-eyes · 회색 김 선 › ch-wisp · 상구 다리(갈색 선) › ch-leg-l / -r
function mark(svg: string): string {
  let s = svg.trim().replace(/^(<svg[^>]*>)(<ellipse[^>]*\/>)/, '$1<g class="ch-shadow">$2</g><g class="ch-body">');
  if (!s.includes('class="ch-body"')) s = s.replace(/^(<svg[^>]*>)/, '$1<g class="ch-body">');
  s = s.replace(/<\/svg>$/, "</g></svg>");
  s = s.replace(/<g fill="#17181c">/g, '<g class="ch-eyes" fill="#17181c">').replace(/<g fill="#fff">/g, '<g class="ch-eyes" fill="#fff">');
  s = s.replace(/<path (d="[^"]*" fill="none" stroke="#9aa1ab")/g, '<path class="ch-wisp" $1');
  let leg = 0;
  s = s.replace(/<path (d="[^"]*" fill="none" stroke="#b57a42")/g, (_m, rest: string) => `<path class="ch-leg-${leg++ % 2 ? "r" : "l"}" ${rest}`);
  return s;
}

function load(src: string): Promise<string> {
  let p = cache.get(src);
  if (!p) {
    p = fetch(src).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))).then(mark);
    // 실패한 받기는 기억하지 않는다 — 한 번 실패하면 그 탭에서 다시 안 받던 것 (154, 3차 QA T22)
    p.catch((e: unknown) => {
      cache.delete(src);
      console.warn("[growth] 캐릭터 그림 받기 실패: %s %s", src, e instanceof Error ? e.message : "unknown");
    });
    cache.set(src, p);
  }
  return p;
}

const NS = "http://www.w3.org/2000/svg";
// 김이 그려지지 않은 따뜻한 음식 — 그림 맨 위에 김 세 줄을 더한다 (그림 단위 64)
function addSteam(svg: SVGSVGElement) {
  if (svg.querySelector(".ch-wisp")) return;
  const body = svg.querySelector<SVGGElement>(".ch-body");
  if (!body) return;
  const box = body.getBBox();
  const cx = box.x + box.width / 2;
  const top = Math.max(box.y - 1.5, 9);
  const g = document.createElementNS(NS, "g");
  g.setAttribute("fill", "none");
  g.setAttribute("stroke", "#9aa1ab");
  g.setAttribute("stroke-width", "1.8");
  g.setAttribute("stroke-linecap", "round");
  [-5, 0, 5].forEach((dx, i) => {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", `M${cx + dx} ${top}c-1.6-1.6 1.6-3.2 0-5.6`);
    p.setAttribute("class", "ch-wisp");
    p.style.animationDelay = `${i * 0.5}s`;
    g.appendChild(p);
  });
  body.appendChild(g);
}

const SEEN_KEY = "mukeat-growth-seen";
// 반짝이 여섯 개 — 가운데에서 바깥으로 (단위: 캐릭터 크기 대비 %)
const SPARKS: [number, number, string][] = [
  [-46, -30, "#f5b72e"], [44, -36, "#c8410b"], [-52, 10, "#c8410b"], [50, 6, "#f5b72e"], [-20, -52, "#6aa84f"], [24, -54, "#f5b72e"],
];

export function CharacterMotion({ src, size, character, seenKey, celebrate, hot, calm = false, tap = false }: { src: string; size: number; character: string; seenKey: string; celebrate: boolean; hot: boolean; calm?: boolean; tap?: boolean }) {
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

  // 김 더하기 — 그림을 넣은 뒤 크기를 재야 해서 화면에 붙은 다음
  useEffect(() => {
    const el = box.current?.querySelector("svg");
    if (svg && hot && el) addSteam(el);
  }, [svg, hot]);

  // 단계가 오른 뒤 처음 볼 때만 — 처음 쓰는 기기는 조용히 기억만 한다. 장면이 끝나면 평소 움직임으로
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
    if (!prev || pid !== id || Number(stage) <= Number(pstage)) return;
    const el = box.current;
    el?.classList.add("ch-grow");
    const t = window.setTimeout(() => el?.classList.remove("ch-grow"), 1400);
    return () => window.clearTimeout(t);
  }, [celebrate, svg, seenKey]);

  // 누르면 한 번 통 튄다 — 카드 링크 안이어도 이동하지 않고 움직이기만 · 동작 줄이기면 그대로
  const timer = useRef(0);
  const play = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const el = box.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.remove("ch-play");
    void el.offsetWidth;
    el.classList.add("ch-play");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => el.classList.remove("ch-play"), 900);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <span ref={box} onClick={tap ? play : undefined} className={`ch ch-${character}${calm ? " ch-calm" : ""}${tap ? " cursor-pointer" : ""}`} style={{ width: size, height: size }} aria-hidden="true">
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
