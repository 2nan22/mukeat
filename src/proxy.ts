import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { readPublicEnv } from "@/config/env";
import { ACCOUNT_LINKS, isProtectedPath, NICKNAME_SETUP, ONBOARDED_COOKIE, safeNextPath, SIGNED_OUT_HOME, isPublicView } from "@/features/auth/paths";
import { needsAgreement, TERMS_VERSION } from "@/features/legal/legal";
import { afterSignup } from "@/features/auth/referrer";

// 요청마다 세션을 갱신하고, 로그인 여부로 보호 경로를 가른다
export async function proxy(request: NextRequest) {
  const env = readPublicEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const { pathname } = request.nextUrl;

  // 로그인 뒤 원래 화면으로 돌아오게 주소를 싣는다 (알림 링크 · 공유 시트로 바로 연 경우)
  if (!signedIn && isProtectedPath(pathname) && !isPublicView(pathname)) return redirectKeepingCookies(request, response, `${SIGNED_OUT_HOME}?next=${encodeURIComponent(pathname + request.nextUrl.search)}`);
  if (signedIn && pathname === SIGNED_OUT_HOME) return redirectKeepingCookies(request, response, safeNextPath(request.nextUrl.searchParams.get("next")));
  if (signedIn && isProtectedPath(pathname) && !pathname.startsWith("/onboarding")) {
    // 끝의 r152 — 운영에서 옛 동의 계정의 약관 버전을 되돌린 뒤(152, 3차 QA D6) 30일 쿠키가 확인을 건너뛰지 않게 한 번 모두 다시 확인
    const mark = `${data!.claims.sub}:${TERMS_VERSION}:r152`;
    if (request.cookies.get(ONBOARDED_COOKIE)?.value !== mark) {
      const step = await onboardingStep(supabase);
      const next = `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`;
      // 닉네임 전이면 새 계정 — 로그인 직후 나갔다 와도 캐릭터 · 가져오기 단계를 거치게 (afterSignup, 180)
      if (step === "nickname") return redirectKeepingCookies(request, response, `${NICKNAME_SETUP}?next=${encodeURIComponent(afterSignup(pathname + request.nextUrl.search))}`);
      // 계정 관리(맨 아래 탈퇴)는 동의 전에도 열림 — 다시 동의 화면의 '동의하지 않으면 탈퇴' 안내가 막다른 길이던 것 (152, 3차 QA T03)
      if (step === "terms" && pathname !== ACCOUNT_LINKS) return redirectKeepingCookies(request, response, "/onboarding/terms" + next);
      if (step === "done") response.cookies.set(ONBOARDED_COOKIE, mark, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30 });
    }
  }
  return response;
}

// 닉네임 · 약관을 마치기 전엔 어느 보호 화면에서든 그 단계로 — 홈에만 있던 확인을 한 곳으로 (계정이 없으면 화면이 처리)
async function onboardingStep(supabase: SupabaseClient): Promise<"nickname" | "terms" | "done" | "unknown"> {
  const { data, error } = await supabase.rpc("my_profile_flags").maybeSingle<{ nickname_set_at: string | null; terms_version: string | null }>();
  if (error || !data) return "unknown";
  if (!data.nickname_set_at) return "nickname";
  if (needsAgreement(data)) return "terms";
  return "done";
}

// 갱신된 세션 쿠키를 리다이렉트 응답에도 실어야 다음 요청에서 다시 갱신하지 않는다
function redirectKeepingCookies(request: NextRequest, from: NextResponse, path: string) {
  const redirect = NextResponse.redirect(new URL(path, request.url));
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2?)$).*)"],
};
