function hasBatchim(name: string): boolean {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
}

// 이름 뒤 목적격 조사 — 받침이 있으면 '을', 없으면 '를' (한글이 아니면 '를')
export function withObject(name: string): string {
  return `${name}${hasBatchim(name) ? "을" : "를"}`;
}

// 주격 조사만 — 따옴표로 감싼 이름 뒤에 붙일 때 (한글이 아니면 '가')
export function subjectJosa(name: string): "이" | "가" {
  return hasBatchim(name) ? "이" : "가";
}
