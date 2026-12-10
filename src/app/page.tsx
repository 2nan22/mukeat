import Link from "next/link";
import { Suspense } from "react";
import { LoginButtons } from "@/features/onboarding/LoginButtons";
import { LoginErrorNotice } from "@/features/onboarding/LoginErrorNotice";
import { IntroSlides } from "@/features/onboarding/IntroSlides";
import { safeNextPath } from "@/features/auth/paths";
import type { Metadata } from "next";
import { CUISINE_LABEL } from "@/domain/cuisine";
import { regionOf } from "@/domain/region";
import { getPlace } from "@/features/place/place";
import { createSupabaseAnonClient } from "@/lib/supabase/anon";
import { BRAND_NAME, BRAND_NAME_EN, SITE_URL } from "@/components/brand/Wordmark";

// 검색 결과 사이트 이름 — 구글은 첫 화면의 WebSite 구조화 데이터로 정한다 (138)
const SITE_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: BRAND_NAME,
  alternateName: [BRAND_NAME_EN, BRAND_NAME_EN.toLowerCase()],
  url: `${SITE_URL}/`,
});

// 가게 공유 링크로 온 비로그인 방문 · 메신저 미리보기 — 가게 이름과 동네만 (평가 · 사진은 싣지 않는다)
export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  const { next } = await searchParams;
  const placeId = typeof next === "string" ? /^\/p\/([0-9a-f-]{36})$/.exec(next)?.[1] : undefined;
  const place = placeId ? await getPlace(createSupabaseAnonClient(), placeId) : null;
  // 첫 화면은 ?next= 가 붙어도 한 주소로 — 검색에 여러 개로 잡히지 않게
  if (!place) return { alternates: { canonical: "/" } };
  const description = `${[regionOf(place.address), CUISINE_LABEL[place.cuisine]].filter(Boolean).join(" ")}, 아는 사람이 몇 숟가락 줬는지 먹킷에서 봐요`;
  // 검색에는 가게 화면이 따로 잡히지 않게 — 첫 화면 대표 주소로 (142)
  return { title: place.name, description, alternates: { canonical: "/" }, robots: { index: false }, openGraph: { title: place.name, description, siteName: "먹킷", type: "website", locale: "ko_KR" } };
}

export default function StartPage({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: SITE_JSON_LD }} />
      <IntroSlides />

      <div className="flex flex-col gap-2.5 px-5 pb-5 pt-4">
        <Suspense fallback={null}>
          <LoginErrorNotice searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={<LoginButtons />}>
          <StartLoginButtons searchParams={searchParams} />
        </Suspense>
        <p className="pt-2 text-center text-caption leading-normal text-muted">
          시작하기 전에{" "}
          <Link href="/terms" className="-my-3 inline-flex min-h-11 items-center underline underline-offset-2">
            이용약관
          </Link>
          과{" "}
          <Link href="/privacy" className="-my-3 inline-flex min-h-11 items-center underline underline-offset-2">
            개인정보 처리방침
          </Link>
          을 확인해 주세요.
        </p>
      </div>
    </main>
  );
}

// 공유 리스트 · 프로필 · 보호 화면에서 왔으면 로그인 뒤 그 화면으로 (next)
async function StartLoginButtons({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const { next } = await searchParams;
  return <LoginButtons next={typeof next === "string" ? safeNextPath(next) : undefined} />;
}
