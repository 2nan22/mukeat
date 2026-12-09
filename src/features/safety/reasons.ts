export const REPORT_REASONS = ["ad", "list_ad", "inappropriate", "fake", "harassment", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REASON_LABEL: Record<ReportReason, string> = {
  ad: "광고, 홍보",
  list_ad: "광고 리스트",
  inappropriate: "불쾌한 사진이나 내용",
  fake: "가 보지 않고 쓴 평가",
  harassment: "욕설, 괴롭힘",
  other: "기타",
};

// 고를 수 있는 이유 — 리스트는 '광고 리스트'를 맨 위에(174), 평가만 '가 보지 않고 쓴 평가'
export function reasonsFor(target: "rating" | "list" | "other"): ReportReason[] {
  if (target === "list") return ["list_ad", "inappropriate", "harassment", "other"];
  return REPORT_REASONS.filter((r) => r !== "list_ad" && (target === "rating" || r !== "fake"));
}
