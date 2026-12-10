// 키우는 캐릭터 · 레벨 (63) — 점수 규칙 한 곳. 개수는 DB my_growth() 가 지금 남은 기록에서 센다
// 양보다 기록의 질 · 넓이: 평가는 30곳이 넘으면 덜 주고, 사진 · 한 줄 평가 · 처음 간 동네 · 업종에 더 준다
// 173 리스트 쪽으로 — 리스트 만들기 · 내 리스트 저장됨 · 가져오기에 점수, 평가 · 사진 · 한 줄 평가는 상한을 낮춤
// 183 동네 · 메뉴 종류에 상한, 리스트 쪽 상한을 늘림 — 리스트만으로 Lv.8, 상한 있는 평가 항목만으로 Lv.7
// 바뀌기 전 점수는 DB growth_floor 에 한 번 적어 두고 그보다 내려가지 않는다(floorPoints)

export type GrowthCounts = {
  ratings: number;
  reviews: number;
  media: number;
  areas: number;
  kinds: number;
  ranked: number;
  likesPoints: number;
  listSaves: number;
  visits: number;
  imported: boolean;
  // 직접 만든 리스트 중 LIST_MIN_PLACES 곳 이상 담은 것 · 가져온 원본 리스트 수 (173)
  lists: number;
  importedLists: number;
  // 173 이전 식의 점수 — 새 식이 이보다 낮으면 이 점수 (기존 레벨 바닥)
  floorPoints: number;
  topKind: string | null;
  character: string | null;
};

// 리스트 점수는 이만큼 담은 리스트부터 — 빈 리스트를 찍어 내 점수를 받지 않게 (DB growth_of 의 3 과 같게)
export const LIST_MIN_PLACES = 3;

export const POINTS = {
  rating: 10,
  // 30곳이 넘으면 한 곳에 2점 — 개수 경쟁으로 평가가 부풀지 않게 (173, 50곳 3점에서 낮춤)
  ratingAfterCap: 2,
  ratingCap: 30,
  review: 5,
  reviewCap: 30,
  media: 5,
  mediaCap: 30,
  area: 20,
  areaCap: 10,
  kind: 15,
  kindCap: 10,
  ranked: 10,
  // DB growth_of 가 10위까지만 센다
  rankedCap: 10,
  list: 30,
  listCap: 20,
  listSave: 15,
  listSaveCap: 60,
  visit: 10,
  firstImport: 30,
  importList: 10,
  importListCap: 10,
} as const;

export type GrowthItem = { key: keyof typeof ITEM_LABEL; points: number };

export const ITEM_LABEL = {
  rating: "평가",
  review: "한 줄 평가",
  media: "사진",
  area: "다녀온 동네",
  kind: "먹어 본 메뉴 종류",
  ranked: "맛집 순위",
  likes: "받은 좋아요",
  list: "만든 리스트",
  listSave: "내 리스트 저장",
  visit: "함께 간 기록",
  firstImport: "첫 가져오기",
  importList: "가져온 리스트",
  floor: "예전 점수 유지",
} as const;

// 상한까지만 센 점수
const capped = (n: number, cap: number, each: number) => Math.min(n, cap) * each;

// 새 식의 항목들 — 바닥 점수는 빼고
function earnedItems(c: GrowthCounts): GrowthItem[] {
  const ratingPoints = capped(c.ratings, POINTS.ratingCap, POINTS.rating) + Math.max(0, c.ratings - POINTS.ratingCap) * POINTS.ratingAfterCap;
  return [
    { key: "list", points: capped(c.lists, POINTS.listCap, POINTS.list) },
    { key: "listSave", points: capped(c.listSaves, POINTS.listSaveCap, POINTS.listSave) },
    { key: "importList", points: capped(c.importedLists, POINTS.importListCap, POINTS.importList) },
    { key: "firstImport", points: c.imported ? POINTS.firstImport : 0 },
    { key: "rating", points: ratingPoints },
    { key: "review", points: capped(c.reviews, POINTS.reviewCap, POINTS.review) },
    { key: "media", points: capped(c.media, POINTS.mediaCap, POINTS.media) },
    { key: "area", points: capped(c.areas, POINTS.areaCap, POINTS.area) },
    { key: "kind", points: capped(c.kinds, POINTS.kindCap, POINTS.kind) },
    { key: "ranked", points: c.ranked * POINTS.ranked },
    { key: "likes", points: c.likesPoints },
    { key: "visit", points: c.visits * POINTS.visit },
  ];
}

// 받은 점수 내역 — 새 식이 예전 점수보다 낮으면 그 차이를 '예전 점수 유지'로 채워 합계가 맞게
export function growthItems(c: GrowthCounts): GrowthItem[] {
  const items = earnedItems(c);
  const earned = items.reduce((n, i) => n + i.points, 0);
  return [...items, { key: "floor", points: Math.max(0, c.floorPoints - earned) }];
}

// 레벨 화면 두 묶음 — 리스트로 · 평가로 (183)
export const LIST_KEYS = ["list", "listSave", "importList", "firstImport"] as const;
export const RATING_KEYS = ["rating", "review", "media", "area", "kind", "ranked", "likes", "visit"] as const;

// 줄마다 지금 개수 · 상한 — 상한이 없거나 개수로 말할 수 없는 줄은 null
export type GrowthLine = GrowthItem & { count: number | null; cap: number | null; full: boolean };

export function growthLine(c: GrowthCounts, item: GrowthItem): GrowthLine {
  const of = (count: number, cap: number) => ({ ...item, count, cap, full: count >= cap });
  switch (item.key) {
    case "list":
      return of(c.lists, POINTS.listCap);
    case "listSave":
      return of(c.listSaves, POINTS.listSaveCap);
    case "importList":
      return of(c.importedLists, POINTS.importListCap);
    case "firstImport":
      return { ...item, count: null, cap: null, full: c.imported };
    case "review":
      return of(c.reviews, POINTS.reviewCap);
    case "media":
      return of(c.media, POINTS.mediaCap);
    case "area":
      return of(c.areas, POINTS.areaCap);
    case "kind":
      return of(c.kinds, POINTS.kindCap);
    case "ranked":
      return of(c.ranked, POINTS.rankedCap);
    case "rating":
      return { ...item, count: c.ratings, cap: null, full: false };
    case "visit":
      return { ...item, count: c.visits, cap: null, full: false };
    default:
      return { ...item, count: null, cap: null, full: false };
  }
}

// 상한 안내 상자 — 다 받은 항목 하나(평가 쪽 새 상한부터), 리스트 쪽이 남았는지
const CAP_ORDER = ["area", "kind", "review", "media", "ranked", "list", "importList", "listSave"] as const;

export function cappedNotice(c: GrowthCounts): { line: GrowthLine; listLeft: boolean } | null {
  const lines = growthItems(c).map((i) => growthLine(c, i));
  const line = CAP_ORDER.map((k) => lines.find((l) => l.key === k)!).find((l) => l.full);
  if (!line) return null;
  const listLeft = lines.some((l) => (LIST_KEYS as readonly string[]).includes(l.key) && !l.full);
  return { line, listLeft };
}

// 예전 점수 유지로 받치는 중인지 — 그동안은 '다음 레벨까지 N점'이 참이 아니라 숫자를 보이지 않는다
export function isHeld(c: GrowthCounts): boolean {
  return growthItems(c).some((i) => i.key === "floor" && i.points > 0);
}

export function growthTotal(c: GrowthCounts): number {
  return growthItems(c).reduce((n, i) => n + i.points, 0);
}

export const MAX_LEVEL = 30;
// 6레벨마다 캐릭터가 한 단계 자란다 (1 ~ 5단계)
export const LEVELS_PER_STAGE = 6;

// 레벨 L 까지 필요한 누적 점수 — 25·L·(L−1): 2레벨 50점, 10레벨 2,250점, 20레벨 9,500점
export function pointsForLevel(level: number): number {
  return 25 * level * (level - 1);
}

export type Level = { level: number; stage: number; into: number; need: number; max: boolean };

export function levelOf(total: number): Level {
  let level = 1;
  while (level < MAX_LEVEL && total >= pointsForLevel(level + 1)) level++;
  const max = level === MAX_LEVEL;
  const base = pointsForLevel(level);
  return {
    level,
    stage: Math.min(5, Math.floor((level - 1) / LEVELS_PER_STAGE) + 1),
    into: total - base,
    need: max ? 0 : pointsForLevel(level + 1) - base,
    max,
  };
}

// 4단계부터 국물 · 빵 쪽을 가장 많이 평가했으면 모습이 갈린다 (그 밖은 기본 모습)
export const BRANCHES = ["soup", "bread"] as const;
export type Branch = (typeof BRANCHES)[number];

export const BRANCH_LABEL: Record<Branch, string> = { soup: "국물파", bread: "빵파" };

const KIND_BRANCH: Record<string, Branch> = {
  gukbap: "soup", jjigae: "soup", noodle: "soup", naengmyeon: "soup", ramen: "soup", pho: "soup", udon: "soup", mala: "soup",
  bakery: "bread", coffee: "bread", dessert: "bread", brunch: "bread",
};

export function branchOf(topKind: string | null, stage: number): Branch | null {
  if (stage < 4 || !topKind) return null;
  return KIND_BRANCH[topKind] ?? null;
}

// 다음 레벨까지 무엇을 하면 되는지 한 줄 — 리스트 행동부터 (173), 지금 할 수 있는 것부터
// 예전 점수 유지로 받은 사람은 새 식 점수가 따라잡을 때까지 더 해야 해서 숫자 대신 할 일만
export function nextHint(c: GrowthCounts, lv: Level): string {
  if (lv.max) return "최고 레벨이에요";
  const left = lv.need - lv.into;
  const held = isHeld(c);
  const listsLeft = POINTS.listCap - c.lists;
  const needLists = Math.max(1, Math.ceil(left / POINTS.list));
  if (!c.imported && c.lists === 0) return "저장해 둔 맛집 리스트를 가져와 보세요";
  if (listsLeft > 0) return !held && needLists <= listsLeft ? `${LIST_MIN_PLACES}곳 이상 담은 리스트 ${needLists}개면 레벨 업` : `${LIST_MIN_PLACES}곳 이상 담은 리스트를 만들어 보세요`;
  if (c.importedLists < POINTS.importListCap) return "다른 지도 앱 리스트도 가져와 보세요";
  if (c.listSaves < POINTS.listSaveCap) return "내 리스트를 공유하면 저장될 때마다 점수가 올라요";
  if (c.ratings < POINTS.ratingCap) return "다녀온 곳을 평가해 보세요";
  if (c.areas < POINTS.areaCap) return "처음 가는 동네에서 평가해 보세요";
  return "다녀온 곳을 평가해 보세요";
}
