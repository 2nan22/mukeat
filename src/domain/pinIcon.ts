// 지도 핀 모양 — 선 아이콘(24 격자, 선 2.4). 숟가락 · 깃발은 등급 아이콘이라 넣지 않는다
// 이름은 DB 검사(lists.icon · saved_lists.pin_icon · profiles.pin_style)와 같다 — 하나를 바꾸면 마이그레이션도
export const PIN_ICONS = {
  star: { label: "별", svg: '<path d="M12 3.6l2.5 5.3 5.8.7-4.3 4 1.1 5.8L12 16.6l-5.1 2.8 1.1-5.8-4.3-4 5.8-.7z"/>' },
  heart: { label: "하트", svg: '<path d="M12 19.5s-7-4.3-7-9.6A4 4 0 0112 7.3a4 4 0 017 2.6c0 5.3-7 9.6-7 9.6z"/>' },
  rice: { label: "밥", svg: '<path d="M4 13h16a8 8 0 01-16 0z"/><path d="M6.5 13a5.5 5.5 0 0111 0z" fill="currentColor"/>' },
  soup: { label: "국", svg: '<path d="M4 11h16v2a6 6 0 01-6 6h-4a6 6 0 01-6-6z"/><path d="M2.5 11h19"/><path d="M9.5 4.5v3M14.5 4.5v3"/>' },
  noodle: { label: "면", svg: '<path d="M4 12h16a8 8 0 01-16 0z"/><path d="M11 12l4-9M14.5 12L20 4.5"/>' },
  coffee: { label: "커피", svg: '<path d="M5 9h11v5a5 5 0 01-5 5h-1a5 5 0 01-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 010 5H16"/><path d="M9 3.5v3M12.5 3.5v3"/>' },
  wine: { label: "와인", svg: '<path d="M7.5 3h9l-.8 6a3.7 3.7 0 01-7.4 0z"/><path d="M12 13v7M8.5 20.5h7"/>' },
  beer: { label: "맥주", svg: '<path d="M6 7h9v13H6z"/><path d="M15 10h2a2 2 0 012 2v3a2 2 0 01-2 2h-2"/><path d="M5.5 7a3 3 0 013-3.5h4A3 3 0 0115.5 7"/>' },
  bread: { label: "빵", svg: '<path d="M3.5 15.5C3.5 10 7.3 6.5 12 6.5s8.5 3.5 8.5 9V18h-17z"/><path d="M8.5 9.5l-1.5 3M12.5 8.5l-1.5 3.5M16.5 9.5l-1.5 3"/>' },
  cake: { label: "케이크", svg: '<path d="M3.5 19.5h17v-8L3.5 15z"/><path d="M3.5 15v4.5"/><path d="M3.5 17.3l17-3"/><circle cx="16.5" cy="7.5" r="1.8" fill="currentColor"/>' },
  meat: {
    label: "고기",
    svg: '<path d="M11 13C8.3 10.3 9 5.8 12.3 4.3s7.6.2 7.9 3.6-2.4 6.8-6 6.4c-1.3-.1-2.4-.6-3.2-1.3z" fill="currentColor"/><path d="M11 13l-5 5"/><path d="M4 16.5a1.7 1.7 0 112.6 2.1M7.5 20a1.7 1.7 0 11-2.1-2.6"/>',
  },
  fish: { label: "생선", svg: '<path d="M2.5 12c3-3.6 6.6-5 9.8-5 3.4 0 6 2.3 7.7 5-1.7 2.7-4.3 5-7.7 5-3.2 0-6.8-1.4-9.8-5z"/><path d="M20 12l2-3v6z"/>' },
  pizza: {
    label: "피자",
    svg: '<path d="M12 20.5L4 7c5-2.7 11-2.7 16 0z"/><circle cx="10" cy="10.5" r="1.4" fill="currentColor"/><circle cx="14" cy="11" r="1.4" fill="currentColor"/><circle cx="12" cy="15" r="1.3" fill="currentColor"/>',
  },
  home: { label: "집", svg: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>' },
  work: { label: "회사", svg: '<path d="M3.5 8h17v11h-17z"/><path d="M9 8V5h6v3"/><path d="M3.5 13h17"/>' },
  travel: { label: "여행", svg: '<path d="M21 3L3 10.5l7 3.2 3.2 7.3z"/><path d="M10 13.7L21 3"/>' },
  night: { label: "밤", svg: '<path d="M19.5 14.5A8 8 0 019.5 4.5a8 8 0 1010 10z"/>' },
} as const;

export type PinIcon = keyof typeof PIN_ICONS;
export const PIN_ICON_KEYS = Object.keys(PIN_ICONS) as PinIcon[];

export function isPinIcon(v: unknown): v is PinIcon {
  return typeof v === "string" && v in PIN_ICONS;
}

// 선 아이콘 한 개 — 지도 핀(DOM 문자열)과 고르기 시트가 같이 쓴다
export function pinIconSvg(icon: PinIcon, size: number, color: string): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="color:${color}" aria-hidden="true">${PIN_ICONS[icon].svg}</svg>`;
}
