import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Suspense } from "react";
import { NavTracker } from "@/lib/nav/NavTracker";
import { NavLoading } from "@/lib/nav/NavLoading";
import { GrowthWatcher } from "@/features/growth/GrowthWatcher";
import { LaunchSplash, SPLASH_SCRIPT } from "@/components/brand/LaunchSplash";
import { BRAND_NAME, ONE_LINER, SEARCH_DESCRIPTION, SEARCH_TITLE, SITE_URL } from "@/components/brand/Wordmark";

// 아이패드 사파리는 맥처럼 알리므로 터치 수로 가른다
// 아이폰은 홈 화면에 추가할 때 apple-mobile-web-app-title · manifest 이름 대신 탭 제목을 앱 이름으로 써서
// '먹킷 | 같이 채우는 음식 버킷리스트'가 잘려 붙었다 — 아이폰에서만 기본 제목을 '먹킷'으로 (159, 검색 제목은 그대로)
// 함수로 감싼다 — 맨 위 var 는 전역이라 실행 화면 스크립트의 d 를 덮어써 아이폰에서 로고가 안 닫혔다 (161)
const IOS_SCRIPT = `(function(){try{var n=navigator;if(/iP(hone|ad|od)/.test(n.userAgent)||(/Macintosh/.test(n.userAgent)&&n.maxTouchPoints>1)){document.documentElement.dataset.ios="";var t=function(){if(document.title===${JSON.stringify(SEARCH_TITLE)})document.title=${JSON.stringify(BRAND_NAME)}};t();new MutationObserver(t).observe(document.head,{childList:true,subtree:true,characterData:true})}}catch(e){}})()`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // 검색 결과 · 탭 제목 — 화면 제목 뒤에 '| 먹킷' (138)
  title: { default: SEARCH_TITLE, template: `%s | ${BRAND_NAME}` },
  description: SEARCH_DESCRIPTION,
  // 메신저 미리보기 — 그림은 app/opengraph-image
  openGraph: { title: "먹킷", description: ONE_LINER, siteName: "먹킷", type: "website", locale: "ko_KR" },
  // 홈 화면 앱 상태바는 default — 화면이 상태바 아래에서 시작한다. black-translucent 로 바꾸면 헤더가 상태바에 가리니
  // 그때는 모든 sticky top-0 헤더 · 실행 화면에 env(safe-area-inset-top) 을 더해야 한다 (68-3, viewportFit cover)
  appleWebApp: { capable: true, statusBarStyle: "default", title: "먹킷" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // 아이폰 홈 막대 · 둥근 모서리 여백(env(safe-area-inset-*))을 쓰려면 cover 가 있어야 값이 들어온다 (68-3)
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-splash 는 그리기 전 스크립트가 붙인다 — 서버 그림과 달라도 경고하지 않게
    <html lang="ko" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SPLASH_SCRIPT }} />
        {/* 아이폰 · 아이패드 표시 — 입력칸 확대 막기(globals.css html[data-ios]) · 홈 화면 앱 이름 */}
        <script dangerouslySetInnerHTML={{ __html: IOS_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <LaunchSplash />
        <Suspense fallback={null}>
          <NavTracker />
          <NavLoading />
          {/* 저장 직후 경험치 줄 · 단계 오름 시트 (133) */}
          <GrowthWatcher />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
