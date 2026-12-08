import type { SupabaseClient } from "@supabase/supabase-js";
import { branchOf, growthTotal, levelOf, type GrowthCounts } from "@/domain/growth";
import { DEFAULT_CHARACTER, isCharacterId } from "@/components/growth/Character";
import type { GrowthSnap } from "./growthClient";

export type GrowthRow = { ratings: number; reviews: number; media: number; areas: number; kinds: number; ranked: number; likes_points: number; list_saves: number; visits: number; imported: boolean; top_kind: string | null; growth_character: string | null; lists?: number; imported_lists?: number; floor_points?: number };

// 내 캐릭터가 자란 정도 — 개수만 DB 에서, 점수 · 레벨은 domain/growth 가 계산
export async function getMyGrowth(supabase: SupabaseClient): Promise<GrowthCounts> {
  const { data, error } = await supabase.rpc("my_growth").single<GrowthRow>();
  if (error) throw new Error(`성장 조회 실패: ${error.code}`);
  return countsOf(data);
}

export function countsOf(data: GrowthRow): GrowthCounts {
  return {
    ratings: data.ratings,
    reviews: data.reviews,
    media: data.media,
    areas: data.areas,
    kinds: data.kinds,
    ranked: data.ranked,
    likesPoints: data.likes_points,
    listSaves: data.list_saves,
    visits: data.visits,
    imported: data.imported,
    // 173 칸 — 마이그레이션 전 함수면 없음(0)
    lists: data.lists ?? 0,
    importedLists: data.imported_lists ?? 0,
    floorPoints: data.floor_points ?? 0,
    topKind: data.top_kind,
    character: data.growth_character,
  };
}

// 개수 › 지금 성장 값 한 덩어리 (133 · 134) — 캐릭터를 안 골랐으면 null
export function growthSnapOf(c: GrowthCounts): GrowthSnap | null {
  if (!isCharacterId(c.character)) return null;
  const total = growthTotal(c);
  const lv = levelOf(total);
  return { character: c.character, total, level: lv.level, stage: lv.stage, into: lv.into, need: lv.need, max: lv.max, branch: branchOf(c.topKind, lv.stage) };
}

// 남에게 보일 성장 값 — 안 고른 사람도 고른 사람과 같게 기본 캐릭터로 (139, 사용자 '안 고르면 기본 그냥 동일하게')
export function publicSnapOf(c: GrowthCounts): GrowthSnap {
  return growthSnapOf({ ...c, character: isCharacterId(c.character) ? c.character : DEFAULT_CHARACTER })!;
}
