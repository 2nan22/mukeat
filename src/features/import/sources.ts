import type { PlaceSource, PlaceSourceName } from "@/domain/importedPlace";
import { KakaoFolderSource } from "./kakao/kakaoFolderSource";
import { NaverSharedListSource } from "./naver/naverSharedListSource";

// 링크 판별 · 출처 이름은 브라우저 화면도 쓰므로 sourceLinks.ts 에 — 여기서는 서버 쪽 호출을 위해 다시 내보냄
export { extractLink, extractLinks, SOURCE_LABEL, sourceNameForLink } from "./sourceLinks";

export function placeSourceFor(name: PlaceSourceName): PlaceSource {
  return name === "naver" ? new NaverSharedListSource() : new KakaoFolderSource();
}
