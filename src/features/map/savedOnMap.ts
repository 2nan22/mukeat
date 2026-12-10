import { leastUsedColor, type ListColor } from "@/domain/listColor";
import type { PinIcon } from "@/domain/pinIcon";
import type { SavedList, SavedListItems } from "@/features/share/savedLists";

// 지도에 올리는 저장한 남의 리스트 (181) — 색 · 모양은 내 지도에서 쓰는 값
// colorMine · iconMine: 내가 고친 값인지(아니면 내 지도 규칙 색 · 주인 모양)
export type SavedMapList = {
  id: string;
  name: string;
  ownerNickname: string;
  count: number;
  onMap: boolean;
  color: ListColor;
  colorMine: boolean;
  icon: PinIcon | null;
  iconMine: boolean;
  ownerIcon: PinIcon | null;
  items: { placeId: string; addedAt: string }[];
};

// 내가 고른 모양 › 'none'(내가 고른 모양 없음) › 주인 모양
export function savedIcon(l: Pick<SavedList, "pinIcon" | "ownerIcon">): PinIcon | null {
  return l.pinIcon === "none" ? null : (l.pinIcon ?? l.ownerIcon);
}

// 색은 주인 색을 쓰지 않고 내 지도에서 덜 쓴 색부터 — 내 리스트 · 저장한 리스트끼리 겹치지 않게 (181 7절)
export function toSavedMapLists(saved: SavedList[], items: SavedListItems[], usedColors: ListColor[]): SavedMapList[] {
  const byList = new Map(items.map((l) => [l.listId, l.items]));
  const used = [...usedColors, ...saved.flatMap((l) => (l.pinColor ? [l.pinColor] : []))];
  return saved.map((l) => {
    const color = l.pinColor ?? leastUsedColor(used);
    if (!l.pinColor) used.push(color);
    return {
      id: l.id,
      name: l.name,
      ownerNickname: l.ownerNickname,
      count: l.count,
      onMap: l.onMap,
      color,
      colorMine: Boolean(l.pinColor),
      icon: savedIcon(l),
      iconMine: l.pinIcon !== null,
      ownerIcon: l.ownerIcon,
      items: byList.get(l.id) ?? [],
    };
  });
}
