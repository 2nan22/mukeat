import type { Metadata } from "next";

// 검색 제외 (142, 사용자 결정 2026-12-04 A) — 별명 · 평가가 검색에 퍼지지 않게. 링크로 들어오면 그대로 보인다
// 출시 준비 때 다시 정함 · 같은 줄이 u · p · l 세 layout 에 있음
export const metadata: Metadata = { robots: { index: false } };

export default function NoIndexLayout({ children }: { children: React.ReactNode }) {
  return children;
}
