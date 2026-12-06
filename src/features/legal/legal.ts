// 약관 · 처리방침 버전 — 내용이 바뀌면 올리고, 이전 버전에 동의한 사람은 다시 동의를 받는다
// 2026-11-27: 제6조 메모 공개 범위 (68-5 메모 공개 범위에 맞춤) — 옛 값(2026-11-26)보다 뒤 날짜로
// 2026-12-02: 제6조 전체 공개는 비회원도 봄 (117 가게 화면 로그인 없이 보기)
// 2026-12-04: 처리방침 제2조 프로필 사진 · 제11조 지도 · 뭐 먹지를 열 때 위치 (139 · 137, 사용자 결정 B 다시 동의)
export const TERMS_VERSION = "2026-12-04";
export const EFFECTIVE_DATE = "2026년 12월 4일";

// 개정 이력 — 버전을 올릴 때 여기에 한 줄 더한다 (152, 3차 QA T02)
// 다시 동의 화면은 동의한 버전 뒤의 개정을 모두 보여 주고, 그 문서들의 동의를 받는다 (두 번 이상 밀린 계정이 앞 개정을 건너뛰지 않게)
// 이 목록보다 앞(2026-11-26 이전)은 비공개 배포 전 다듬던 버전 — 그 계정은 아래 개정을 모두 받는다
export type LegalDoc = "terms" | "privacy";
export type Revision = { version: string; doc: LegalDoc; effective: string; changes: { article: string; body: string[] }[] };
export const REVISIONS: Revision[] = [
  {
    version: "2026-11-27",
    doc: "terms",
    effective: "2026년 11월 25일",
    changes: [
      {
        article: "제6조 (게시물의 권리와 이용)",
        body: ["평가와 마찬가지로 메모도 공개 범위를 설정할 수 있습니다.", "메모의 공개 범위는 평가보다 넓게 설정할 수 없습니다.", "기존 메모는 비공개로 설정되었습니다."],
      },
    ],
  },
  {
    version: "2026-12-02",
    doc: "terms",
    effective: "2026년 12월 2일",
    changes: [
      {
        article: "제6조 (게시물의 권리와 이용)",
        body: ["전체 공개로 설정한 평가, 사진, 메모는 회원이 아닌 이용자도 장소 화면, 프로필, 공유 링크에서 볼 수 있습니다.", "팔로워 공개와 비공개 게시물은 지금과 같이 회원이 아닌 이용자에게 보이지 않습니다."],
      },
    ],
  },
  {
    version: "2026-12-04",
    doc: "privacy",
    effective: "2026년 12월 4일",
    changes: [
      {
        article: "제2조 (처리하는 개인정보의 항목)",
        body: ["회원이 올린 프로필 사진을 처리하는 항목에 더했습니다."],
      },
      {
        article: "제11조 (위치정보의 처리)",
        body: [
          "단말기에서 위치 사용을 허용한 회원은 지도와 여기서 뭐 먹지를 열 때 내 위치 주변을 먼저 보여 드리기 위해 위치정보를 이용합니다.",
          "이때 위치정보는 화면 표시와 주변 장소 검색에만 쓰며 저장하지 않습니다.",
        ],
      },
    ],
  },
];

export const DOC_NAME: Record<LegalDoc, string> = { terms: "이용약관", privacy: "개인정보 처리방침" };

// 동의한 버전 뒤의 개정 — 버전은 날짜 글자라 글자 순서가 곧 시간 순서 ('2026-11-25-memo' 도 11-27 앞)
// 처음 동의하는 사람(null)은 개정 안내가 아니라 전체 동의라 빈 목록
export function pendingRevisions(agreed: string | null, revisions: Revision[] = REVISIONS): Revision[] {
  if (agreed === null) return [];
  return revisions.filter((r) => r.version > agreed);
}

// 받을 동의 항목 — 개정된 문서만, 이용약관 먼저
export function revisedItems(pending: Revision[]): LegalDoc[] {
  return (["terms", "privacy"] as const).filter((d) => pending.some((r) => r.doc === d));
}

// 화면 제목 · 첫 문장의 문서 이름 — '이용약관' · '개인정보 처리방침' · '이용약관과 개인정보 처리방침'
export function revisedDocName(pending: Revision[]): string {
  return revisedItems(pending).map((d) => DOC_NAME[d]).join("과 ");
}

// 운영자 · 문의처 — 공개 출시 전에 실제 값을 넣는다 (비어 있으면 해당 줄을 숨김)
export const OPERATOR_NAME = process.env.NEXT_PUBLIC_OPERATOR_NAME ?? "";
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "";

export function needsAgreement(profile: { terms_version: string | null } | null): boolean {
  return !profile || profile.terms_version !== TERMS_VERSION;
}

// 동의 화면에서 보낸 항목을 모두 체크했는지 — agree_items 에 적힌 항목마다 agree_<항목>=on (70-6)
// 항목 목록이 비었거나 모르는 항목이면 동의 안 한 것으로 본다
const AGREE_ITEMS = new Set(["age", "terms", "privacy"]);
export function agreedAll(formData: FormData, required: string[] = ["terms"]): boolean {
  const items = String(formData.get("agree_items") ?? "").split(",").filter(Boolean);
  if (!items.length || items.some((i) => !AGREE_ITEMS.has(i))) return false;
  if (required.some((r) => !items.includes(r))) return false;
  return items.every((i) => formData.get(`agree_${i}`) === "on");
}
