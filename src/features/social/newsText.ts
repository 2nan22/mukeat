import { dateLabel } from "./RatingCard";
import type { ListNews } from "./listNews";

// 리스트 소식 카드 문장 (176) — 사람은 머리 줄, 리스트 이름은 상자 제목에 있어 문장에서는 뺀다
export function newsSentence(n: Pick<ListNews, "kind" | "added" | "lists">): string {
  if (n.kind === "bundle") return `리스트 ${n.lists.length}개를 공개했어요`;
  if (n.kind === "added") return `리스트에 ${n.added}곳을 담았어요`;
  return "리스트를 만들었어요";
}

// 상자 아래 가게 줄 뒤 '외 N곳' — 담기는 그날 담은 곳, 만들기는 담긴 곳 모두에서
export function newsRest(n: Pick<ListNews, "kind" | "added" | "total" | "places">): number {
  return Math.max(0, (n.kind === "added" ? n.added : n.total) - n.places.length);
}

// 날짜 — 오늘 · 어제, 그 뒤는 평가 카드와 같은 'N월 N일'(한국 시간)
export function newsDateLabel(iso: string, now = new Date()): string {
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(d);
  const that = day(new Date(iso));
  if (that === day(now)) return "오늘";
  if (that === day(new Date(now.getTime() - 86_400_000))) return "어제";
  return dateLabel(iso, now);
}
