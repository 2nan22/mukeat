import type { Branch } from "@/domain/growth";
import { CharacterMotion } from "./CharacterMotion";

// 키우는 캐릭터 셋 — 사용자가 고른다. 그림 교체 지점: public/growth/{id}/stage{1~5}.svg · 4단계부터 {soup|bread}.svg
export const CHARACTERS = ["sangu", "sobok", "dudu"] as const;
export type CharacterId = (typeof CHARACTERS)[number];

export const CHARACTER_INFO: Record<CharacterId, { name: string; line: string }> = {
  sangu: { name: "상구", line: "상이 차려져요" },
  sobok: { name: "소복이", line: "밥이 소복해져요" },
  dudu: { name: "두두", line: "주름이 늘어요" },
};

// 아직 안 고른 사람의 모습 — 내 빈 화면 · 남의 프로필 이미지 모두
export const DEFAULT_CHARACTER: CharacterId = "sangu";

export function isCharacterId(v: string | null | undefined): v is CharacterId {
  return !!v && (CHARACTERS as readonly string[]).includes(v);
}

export function characterSrc(id: CharacterId, stage: number, branch: Branch | null): string {
  return branch && stage >= 4 ? `/growth/${id}/${branch}.svg` : `/growth/${id}/stage${stage}.svg`;
}

// motion: 숨쉬기 · 눈 깜빡임 (129) · celebrate: 단계가 오른 뒤 처음 볼 때 한 번 통 튀기 — 내 캐릭터를 크게 보여 주는 곳만
// tap: 누르면 한 번 통 튀기 — 내 정보 카드 · 성장 화면만 (피드 · 홈의 작은 원은 아님)
// calm: 눈 깜빡임만 — 빈 화면 · 오류처럼 읽을 것이 있는 자리 (133)
export function Character({ id, stage, branch, size = 64, motion = false, celebrate = false, calm = false, tap = false }: { id: CharacterId; stage: number; branch: Branch | null; size?: number; motion?: boolean; celebrate?: boolean; calm?: boolean; tap?: boolean }) {
  const src = characterSrc(id, stage, branch);
  // 빵 갈래는 김 없음 — 따뜻한 밥 · 국 · 만두 · 상차림만 (130)
  if (motion || calm) return <CharacterMotion src={src} size={size} character={id} seenKey={`${id}:${stage}`} celebrate={celebrate} hot={!calm && !(branch === "bread" && stage >= 4)} calm={calm} tap={tap} />;
  // eslint-disable-next-line @next/next/no-img-element -- 작은 SVG 라 이미지 최적화가 필요 없다
  return <img src={src} width={size} height={size} alt="" aria-hidden="true" className="shrink-0" />;
}
