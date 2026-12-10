import { isListColor, type ListColor } from "./listColor";
import { isPinIcon, type PinIcon } from "./pinIcon";

// 등급 핀 설정 — 내 지도에서만(나만). 3 · 2 · 1숟가락은 색 고정 · 숫자/숟가락만, 추천 안 함은 고정
// null 은 기본(가고 싶은 곳 흰 깃발 · 평가 전 빈 숟가락)
export type PinStyle = { tier: "number" | "spoon"; wantColor: ListColor | null; wantIcon: PinIcon | null; unratedIcon: PinIcon | null };

export const DEFAULT_PIN_STYLE: PinStyle = { tier: "number", wantColor: null, wantIcon: null, unratedIcon: null };

// DB(profiles.pin_style)에서 — 모르는 값은 기본으로 읽는다(DB 검사가 이미 막아 정상이면 없음)
export function pinStyleFromDb(raw: unknown): PinStyle {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    tier: o.tier === "spoon" ? "spoon" : "number",
    wantColor: isListColor(o.want_color) ? o.want_color : null,
    wantIcon: isPinIcon(o.want_icon) ? o.want_icon : null,
    unratedIcon: isPinIcon(o.unrated_icon) ? o.unrated_icon : null,
  };
}

// 기본값인 칸은 적지 않는다 — 되돌리기는 빈 객체
export function pinStyleToDb(s: PinStyle): Record<string, string> {
  const out: Record<string, string> = {};
  if (s.tier === "spoon") out.tier = "spoon";
  if (s.wantColor) out.want_color = s.wantColor;
  if (s.wantIcon) out.want_icon = s.wantIcon;
  if (s.unratedIcon) out.unrated_icon = s.unratedIcon;
  return out;
}
