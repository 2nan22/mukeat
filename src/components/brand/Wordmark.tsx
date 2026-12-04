// 먹킷 글자 로고 — 수저 심볼 + 영문 대문자. 이름은 임시(2026-11-23 결정) · 바꾸면 이 파일과 앱 아이콘만 고친다
// 심볼 도형은 public/app-icon.svg 의 숟가락 · 젓가락을 평면으로 옮긴 것
export const BRAND_NAME = "먹킷";
// 영문 표기 — 먹 + eat
export const BRAND_NAME_EN = "MUKEAT";
// 태그라인 — 실행 화면 · 시작 화면 · 미리보기 카드 · 결산 이미지 (121, 사용자 결정 2026-12-02 · 상용 레퍼런스 뒤 1번 안)
export const TAGLINE = { ko: "같이 채우는 음식 버킷리스트", en: "EAT THE LIST." } as const;
// 한 줄 소개 — 미리보기 설명 · 홈 화면 앱 설명
export const ONE_LINER = "광고도 별점 평균도 없이, 먹고 싶던 곳과 먹어 본 곳을 아는 사람과 나눠요";
// 검색 결과 — 제목은 '이름 | 태그라인', 설명은 무엇을 할 수 있는지 (138, 캐치테이블 · 테이블링 · 당근 틀)
export const SEARCH_TITLE = `${BRAND_NAME} | ${TAGLINE.ko}`;
export const SEARCH_DESCRIPTION = "네이버 지도, 카카오맵에 저장한 맛집을 링크 하나로 가져와 지도로 봐요. 아는 사람이 준 숟가락 등급만 보여요. 광고도 별점 평균도 없어요.";
// 사이트 주소 — 검색 · 미리보기 절대 주소, 구조화 데이터
export const SITE_URL = "https://mukeat.com";

// 심볼 도형 — 실행 애니메이션도 이 도형을 숟가락 · 젓가락으로 나눠 움직인다 (components/brand/LaunchSplash)
export const SYMBOL_VIEWBOX = "220 120 548 780";
export const SPOON_STICK = "M336 470C356 496 372 522 374 554L358 850a42 42 0 0 0 84 0L426 554C428 522 444 496 464 470Z";
export const SPOON_HEAD = { cx: 400, cy: 312, rx: 172, ry: 184 };
export const CHOPSTICKS = ["M596 170a30 30 0 0 1 60 0L647 870a21 21 0 0 1 -42 0Z", "M700 170a30 30 0 0 1 60 0L751 870a21 21 0 0 1 -42 0Z"] as const;

// 도형에 딱 맞게 잘라 높이 기준으로 그린다 (가로는 약 0.7배)
export function BrandSymbol({ height = 22, className = "fill-brand" }: { height?: number; className?: string }) {
  return (
    <svg height={height} width={Math.round(height * 0.7)} viewBox={SYMBOL_VIEWBOX} aria-hidden="true" className={`shrink-0 ${className}`}>
      <g>
        <path d={SPOON_STICK} />
        <ellipse {...SPOON_HEAD} />
        {CHOPSTICKS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

// 글자 로고 — 한글 '먹킷'을 크게, 영문 MUKEAT 을 아래 작게 (44, 사용자 결정 2026-11-23 B안: 영문만이면 '무킷'으로 읽힘)
// 두 줄 글자 묶음의 위 · 아래를 수저 심볼 높이에 맞춘다
export const MARK = {
  // 실행 화면 — md 를 1.75배로
  lg: { h: 56, ko: 37, en: 14, gap: 16, nudge: 1.75 },
  md: { h: 32, ko: 21, en: 8, gap: 9, nudge: 1 },
  sm: { h: 26, ko: 17, en: 6.6, gap: 7, nudge: 0.8 },
} as const;

export function Wordmark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const m = MARK[size];
  return (
    <span className="flex items-center" style={{ gap: m.gap }} role="img" aria-label={BRAND_NAME}>
      <BrandSymbol height={m.h} />
      <span aria-hidden="true" className="flex flex-col justify-between" style={{ height: m.h }}>
        {/* nudge: 한글 글자 윗선을 숟가락 머리 윗선에 맞추는 보정 */}
        <span className="block leading-[0.8] font-bold tracking-[-0.02em] text-ink" style={{ fontSize: m.ko, marginTop: m.nudge }}>
          먹킷
        </span>
        {/* 영문은 한글 묶음과 너비를 맞춘다 — 마지막 글자 뒤 자간은 빼기 */}
        <span className="block leading-[0.75] font-bold tracking-[0.06em] text-muted" style={{ fontSize: m.en, marginRight: "-0.06em" }}>
          {BRAND_NAME_EN}
        </span>
      </span>
    </span>
  );
}
