import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { fromSupabaseProvider, LOGIN_PROVIDER_LABEL, LOGIN_PROVIDER_ORDER } from "@/features/auth/providers";
import { CONTACT_EMAIL } from "@/features/legal/legal";
import { getMyDefaultVisibility } from "@/features/profile/flags";
import { PushStateValue } from "@/features/push/PushToggle";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "설정" };

const VISIBILITY_LABEL = { private: "비공개", followers: "팔로워 공개", public: "전체 공개" } as const;

// 설정 (42 › 148 A안 보완) — 한 줄짜리 묶음을 합쳐 네 줄과 정보, 줄마다 지금 값
// 프로필은 내 정보 › 프로필 수정에서만 · 가져온 원본은 가져오기 화면 아래 · 탈퇴는 계정 관리 안
export default function SettingsPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <AppHeader kind="back" fallback="/my" title="설정" />
      <section className="flex flex-col px-5 pt-2">
        <Suspense fallback={<MainRows />}>
          <MainRowsWithValues />
        </Suspense>
      </section>
      <section className="flex flex-col px-5 pt-6">
        <h2 className="pb-1 text-meta text-muted">정보</h2>
        <Row href="/terms" label="이용약관" />
        <Row href="/privacy" label="개인정보 처리방침" />
        {CONTACT_EMAIL && <Row href={`mailto:${CONTACT_EMAIL}`} label="문의하기" />}
        <div className="flex min-h-14 items-center justify-between border-b border-line text-body">
          버전
          <span className="text-meta text-muted">
            {process.env.NEXT_PUBLIC_APP_VERSION} ({process.env.NEXT_PUBLIC_APP_BUILD})
          </span>
        </div>
      </section>
      <div className="flex-1" />
      <form action="/auth/logout" method="post" className="flex justify-center px-5 pt-10 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <button type="submit" className="h-11 px-3 text-meta text-muted">
          로그아웃
        </button>
      </form>
    </main>
  );
}

function MainRows({ visibility, blocked, accounts }: { visibility?: string; blocked?: string; accounts?: string }) {
  return (
    <>
      <Row href="/settings/notifications" label="알림" value={<PushStateValue />} />
      <Row href="/settings/visibility" label="평가 공개 범위" value={visibility} />
      <Row href="/settings/blocked" label="차단한 사람" value={blocked} />
      <Row href="/settings/accounts" label="계정 관리" value={accounts} />
    </>
  );
}

async function MainRowsWithValues() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  const [visibility, blocked, identities] = await Promise.all([
    getMyDefaultVisibility(supabase),
    supabase.from("blocks").select("blocked_id", { count: "exact", head: true }).eq("blocker_id", me),
    supabase.auth.getUserIdentities(),
  ]);
  const linked = new Set((identities.data?.identities ?? []).map((i) => fromSupabaseProvider(i.provider)));
  const accounts = LOGIN_PROVIDER_ORDER.filter((p) => linked.has(p))
    .map((p) => LOGIN_PROVIDER_LABEL[p])
    .join(", ");
  return <MainRows visibility={VISIBILITY_LABEL[visibility ?? "private"]} blocked={blocked.count ? `${blocked.count}명` : undefined} accounts={accounts || undefined} />;
}

function Row({ href, label, value }: { href: string; label: string; value?: React.ReactNode }) {
  return (
    <Link href={href} className="flex min-h-14 items-center gap-2 border-b border-line text-body">
      <span className="flex-1">{label}</span>
      {typeof value === "string" ? <span className="text-meta text-muted">{value}</span> : value}
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="text-subtle" aria-hidden="true">
        <path d="M9 5l7 7-7 7" />
      </svg>
    </Link>
  );
}
