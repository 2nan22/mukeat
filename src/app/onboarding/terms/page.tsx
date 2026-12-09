import { PageLoader } from "@/components/ui/EatingLoader";
import { getMyProfileFlags } from "@/features/profile/flags";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { safeNextPath, SESSION_ENDED, SIGNED_OUT_HOME } from "@/features/auth/paths";
import { AgreeForm } from "@/features/legal/AgreeForm";
import { GENERIC_REASON, needsAgreement, pendingRevisions, revisedDocName, revisionReason } from "@/features/legal/legal";
import { ReplaceTo } from "@/lib/nav/ReplaceTo";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "약관 동의" };

// 이미 가입한 사람이 약관 · 처리방침에 (다시) 동의하는 화면
export default function TermsAgreePage({ searchParams }: PageProps<"/onboarding/terms">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-5 pt-10 pb-5">
      <Suspense fallback={<PageLoader />}>
        <Loader searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Loader({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(typeof next === "string" ? next : null);
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  const profile = await getMyProfileFlags(supabase);
  if (!profile) redirect(SESSION_ENDED);
  // 이미 동의 — 동의 뒤 뒤로가기로 온 것. 기록을 바꿔 끼워 다음 뒤로가기가 같은 화면으로 돌아오지 않게 (152, 3차 QA T10)
  if (!needsAgreement(profile)) return <ReplaceTo href={nextPath} />;
  // 예전 버전에 동의한 사람은 개정 안내로 (70-5) — 동의한 버전 뒤의 개정을 모두 (152, 3차 QA T02)
  const pending = pendingRevisions(profile.terms_version);
  const revised = pending.length > 0;
  const docName = revisedDocName(pending);
  const reason = revisionReason(pending);
  return (
    <>
      <div className="flex flex-col gap-2 pb-6">
        <h1 className="text-title font-bold leading-snug tracking-tight">
          {revised ? (
            `${docName} 개정 안내`
          ) : (
"약관 동의"
          )}
        </h1>
        {/* 개정 안내 첫 문장은 위버스 · 토스 공지 형식 (70-6) */}
        <p className="text-body text-ink-2 break-keep">
          {revised ? (
            <>
              안녕하세요, 먹킷입니다.
              <br />
              {reason}
              {/* 까닭이 길면 한 문장으로 이어 쓴다 (174 시안) */}
              {reason === GENERIC_REASON ? (
                <>
                  {" "}
                  {docName}을
                  <br />
                  개정하게 되어 안내드립니다.
                </>
              ) : (
                ` ${docName}을 개정하게 되어 안내드립니다.`
              )}
            </>
          ) : (
            "서비스 이용을 위해 아래 약관에 동의해 주세요."
          )}
        </p>
      </div>
      <AgreeForm next={nextPath} revisions={pending} />
    </>
  );
}
