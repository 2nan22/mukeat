import { describe, expect, it } from "vitest";
import { pinMarkup } from "./PlaceMap";
import { DEFAULT_PIN_STYLE } from "@/domain/pinStyle";

// 핀 겉모습 문자열을 실제 DOM 으로 읽어 모양을 본다 (글자 대조가 아니라 구조로)
function read(html: string): HTMLElement {
  const box = document.createElement("div");
  box.innerHTML = html;
  return box.firstElementChild as HTMLElement;
}
const BLUE = { bg: "#1c7ed6", text: "#ffffff" };

describe("pinMarkup", () => {
  it("저장한 리스트 핀은 흰 속 · 3px 색 테두리 · 색 모양", () => {
    const el = read(pinMarkup({ tier: null, color: BLUE, icon: "coffee", saved: true }, false));
    expect(el.style.background).toBe("rgb(255, 255, 255)");
    expect(el.style.border).toBe("3px solid rgb(28, 126, 214)");
    expect(el.querySelector("svg")?.getAttribute("stroke")).toBe("#1c7ed6");
  });

  it("넓게 보면 저장한 리스트는 모양 없는 작은 점, 고른 핀은 그대로 큼", () => {
    const wide = read(pinMarkup({ tier: null, color: BLUE, icon: "coffee", saved: true }, false, DEFAULT_PIN_STYLE, true));
    expect(wide.style.width).toBe("10px");
    expect(wide.querySelector("svg")).toBeNull();
    const picked = read(pinMarkup({ tier: null, color: BLUE, icon: "coffee", saved: true }, true, DEFAULT_PIN_STYLE, true));
    expect(picked.style.width).toBe("30px");
  });

  it("내 리스트 핀 — 모양이 있으면 숫자 대신 흰 모양, 없으면 등급 숫자", () => {
    const withIcon = read(pinMarkup({ tier: "three", color: BLUE, icon: "rice" }, false));
    expect(withIcon.style.background).toBe("rgb(28, 126, 214)");
    expect(withIcon.querySelector("svg")?.getAttribute("stroke")).toBe("#ffffff");
    expect(withIcon.textContent).toBe("");
    expect(read(pinMarkup({ tier: "three", color: BLUE }, false)).textContent).toBe("3");
  });

  it("등급 핀 설정 — 숟가락이면 숫자 대신 숟가락, 색은 등급 색 그대로", () => {
    const spoon = read(pinMarkup({ tier: "two" }, false, { ...DEFAULT_PIN_STYLE, tier: "spoon" }));
    expect(spoon.textContent).toBe("");
    expect(spoon.querySelector("svg")).not.toBeNull();
    expect(spoon.style.background).toBe("rgb(232, 89, 12)");
  });

  it("가고 싶은 곳 — 고른 색 바탕 · 흰 모양, 추천 안 함은 설정과 무관", () => {
    const style = { ...DEFAULT_PIN_STYLE, wantColor: "blue" as const, wantIcon: "heart" as const, unratedIcon: "star" as const };
    const want = read(pinMarkup({ tier: "wantToGo" }, false, style));
    expect(want.style.background).toBe("rgb(28, 126, 214)");
    expect(want.querySelector("svg path")?.getAttribute("d")).toContain("M12 19.5");
    expect(pinMarkup({ tier: "notRecommended" }, false, style)).toBe(pinMarkup({ tier: "notRecommended" }, false));
  });

  it("리스트 없는 곳 · 팔로잉 리스트 가게는 그대로", () => {
    expect(read(pinMarkup({ tier: "three", color: null }, false)).style.width).toBe("14px");
    expect(read(pinMarkup({ tier: null }, false)).style.border).toBe("2px solid rgb(23, 24, 28)");
  });
});
