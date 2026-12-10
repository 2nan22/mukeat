import { PageLoader } from "@/components/ui/EatingLoader";
import { AppHeader } from "@/components/AppHeader";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { NewListForm } from "@/features/lists/NewListForm";
import { getPickablePlaces } from "@/features/lists/pickablePlaces";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isListColor, leastUsedColor } from "@/domain/listColor";

export const metadata = { title: "새 리스트" };

export default function NewListPage({ searchParams }: PageProps<"/lists/new">) {
  return (
    <main className="mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-hidden">
      <AppHeader kind="close" fallback="/lists" title="새 리스트" />
      <Suspense fallback={<PageLoader />}>
        <NewListLoader searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// 세션을 읽는 부분만 요청 시점에 그린다
async function NewListLoader({ searchParams }: { searchParams: Promise<{ from?: string | string[]; add?: string | string[] }> }) {
  const { from, add } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect(SIGNED_OUT_HOME);
  // 지도 핀 기본 색 — DB 트리거와 같은 규칙(내 리스트가 가장 적게 쓴 색, 같으면 앞 순서) (181-2 Q6)
  const [places, { data: used }] = await Promise.all([getPickablePlaces(supabase, userId), supabase.from("lists").select("color").eq("owner_id", userId).returns<{ color: string | null }[]>()]);
  const pinColor = leastUsedColor((used ?? []).flatMap((r) => (isListColor(r.color) ? [r.color] : [])));
  const origin = typeof from === "string" ? from : undefined;
  const originName = origin ? places.flatMap((p) => p.origins).find((o) => o.listKey === origin)?.listName : undefined;
  return <NewListForm pinColor={pinColor} places={places} initialOrigin={originName ? origin : undefined} initialName={originName} addPlaceId={typeof add === "string" && places.some((p) => p.placeId === add) ? add : undefined} />;
}
