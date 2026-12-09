import { getPlaceCovers } from "@/features/place/covers";
import { AppHeader } from "@/components/AppHeader";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { ListDetail } from "@/features/lists/ListDetail";
import { getListMeta } from "@/features/share/savedLists";
import { getImportStatus } from "@/features/import/importStatus";
import { getMyList } from "@/features/lists/lists";
import { getMyPlacesByIds } from "@/features/map/myPlaces";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { EMPTY_SUMMARY, getListReactionSummary } from "@/features/share/listReactions";
import { LIKERS_QUERY } from "@/features/share/listHref";

export const metadata = { title: "리스트" };

export default function ListPage({ params, searchParams }: PageProps<"/lists/[listId]">) {
  return (
    <main className="mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-y-auto">
      <AppHeader kind="back" fallback="/lists" title="리스트" />
      <Suspense fallback={<ListSkeleton />}>
        <ListLoader params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// 세션을 읽는 부분만 요청 시점에 그린다
async function ListLoader({ params, searchParams }: { params: Promise<{ listId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ listId }, query] = await Promise.all([params, searchParams]);
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect(SIGNED_OUT_HOME);
  const list = /^[0-9a-f-]{36}$/.test(listId) ? await getMyList(supabase, userId, listId) : null;
  if (!list) notFound();
  const [places, covers, meta, imported, reactions] = await Promise.all([
    // 담긴 곳만 — 담기 시트용 내 장소 전부는 시트를 열 때 받는다
    getMyPlacesByIds(supabase, userId, list.placeIds),
    getPlaceCovers(supabase, list.placeIds),
    getListMeta(supabase, list.id).catch(() => null),
    list.source ? getImportStatus(supabase, userId, list.id) : Promise.resolve(null),
    // 좋아한 사람 (174) — 주인에게만 수 · 얼굴
    getListReactionSummary(supabase, list.id).catch(() => EMPTY_SUMMARY),
  ]);
  return (
    <ListDetail
      list={list}
      places={places}
      saves={meta?.saves ?? 0}
      likes={{ count: reactions.likes ?? 0, faces: reactions.faces, open: query[LIKERS_QUERY] === "1" }}
      imported={imported}
      covers={Object.fromEntries([...covers].map(([id, c]) => [id, c.url]))}
    />
  );
}
