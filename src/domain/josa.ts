// 이름 뒤 목적격 조사 — 받침이 있으면 '을', 없으면 '를' (한글이 아니면 '를')
export function withObject(name: string): string {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  const batchim = code >= 0 && code <= 11171 && code % 28 !== 0;
  return `${name}${batchim ? "을" : "를"}`;
}
