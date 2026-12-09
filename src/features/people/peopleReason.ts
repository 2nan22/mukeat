import { CUISINE_LABEL, CUISINES, type Cuisine } from "@/domain/cuisine";
import { honor } from "@/domain/honor";
import { withObject } from "@/domain/josa";
import type { TasteMatch } from "@/features/social/social";

// 가입 직후 팔로우할 사람 (163) — 왜 권하는지 한 줄. 근거는 DB 함수 onboarding_people 이 정한다
export type PersonReason = { kind: "followsRef" } | { kind: "area"; area: string; cuisine: Cuisine; count: number } | { kind: "saved"; count: number };
export type SuggestedPerson = { userId: string; nickname: string; reason: PersonReason };

export type PersonRow = { user_id: string; nickname: string; reason: string; area: string | null; cuisine: string | null; n: number | null };

// 모르는 이유는 버린다 — 이유 줄 없이 사람만 권하지 않는다
export function personFromRow(row: PersonRow): SuggestedPerson | null {
  const base = { userId: row.user_id, nickname: row.nickname };
  if (row.reason === "follows_ref") return { ...base, reason: { kind: "followsRef" } };
  if (row.reason === "area" && row.area && (CUISINES as readonly string[]).includes(row.cuisine ?? "") && row.n)
    return { ...base, reason: { kind: "area", area: row.area, cuisine: row.cuisine as Cuisine, count: row.n } };
  if (row.reason === "saved" && row.n) return { ...base, reason: { kind: "saved", count: row.n } };
  return null;
}

// 동네는 주소 앞 두 마디('서울 성동구')의 끝 — '성동구'
export function areaName(area: string): string {
  return area.trim().split(/\s+/).at(-1) ?? area;
}

// 숫자는 '많이'로 — 평가 수가 순위처럼 보이지 않게 (시안 질문 3 A)
export function reasonText(reason: PersonReason, senderNickname: string | null): string | null {
  if (reason.kind === "followsRef") return senderNickname ? `${withObject(honor(senderNickname))} 팔로우해요` : null;
  if (reason.kind === "area") return `${areaName(reason.area)} ${withObject(CUISINE_LABEL[reason.cuisine])} 많이 평가했어요`;
  return `내가 저장한 곳 ${reason.count}곳을 평가했어요`;
}

// 취향이 비슷한 사람 (172 · 175) — 점수에서 큰 항 하나만. 어느 항이 큰지는 DB 가 정한다(taste_matches.reason)
export function matchReasonText(m: Pick<TasteMatch, "reason" | "overlap" | "bothThree" | "saveOverlap" | "likedLists" | "listSaved">): string {
  if (m.reason === "saved") return `내가 저장한 곳 ${m.saveOverlap}곳이 겹쳐요`;
  if (m.reason === "liked") return `이 사람 리스트를 ${m.likedLists}개 좋아했어요`;
  if (m.reason === "list_saved") return `이 사람 리스트에서 ${m.listSaved}곳을 저장했어요`;
  return m.bothThree > 0 ? `같이 3숟가락 준 곳 ${m.bothThree}곳` : `같이 평가한 곳 ${m.overlap}곳`;
}
