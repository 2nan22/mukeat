import { PageLoader } from "@/components/ui/EatingLoader";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { getMyPinStyle } from "@/features/profile/flags";
import { PinSettings } from "@/features/profile/PinSettings";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "지도 핀" };

export default function PinSettingsPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <AppHeader kind="back" fallback="/settings" title="지도 핀" />
      <p className="px-5 pb-2 text-meta text-muted">내 지도에서만 바뀌어요</p>
      <Suspense fallback={<PageLoader />}>
        <Loader />
      </Suspense>
    </main>
  );
}

async function Loader() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect(SIGNED_OUT_HOME);
  return <PinSettings initial={await getMyPinStyle(supabase)} />;
}
