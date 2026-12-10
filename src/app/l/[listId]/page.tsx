import { PageLoader } from "@/components/ui/EatingLoader";
import { getPlaceCovers } from "@/features/place/covers";
import { BRAND_NAME, BrandSymbol, Wordmark } from "@/components/brand/Wordmark";
import type { Metadata } from "next";
import Link from "next/link";
import { listIntent } from "@/features/auth/paths";
import { PublicListSaveBar } from "@/features/share/PublicListSaveBar";
import { Suspense } from "react";
import { cache } from "react";
import { getPublicList } from "@/features/share/publicList";
import { PublicListView } from "@/features/share/PublicListView";
import { listColorOf } from "@/domain/listColor";
import { getListMeta, getMySavedPlaceIds } from "@/features/share/savedLists";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MetaLine } from "@/components/ui/MetaLine";
import { EMPTY_SUMMARY, getListReactionSummary } from "@/features/share/listReactions";
import { LikedLine, ListReactionProvider, OwnerLikes } from "@/features/share/ListLikes";

// 머리말(metadata)과 본문이 같은 요청 안에서 한 번만 부르게
const loadPublicList = cache(async (listId: string) => getPublicList(await createSupabaseServerClient(), listId));

export async function generateMetadata({ params }: PageProps<"/l/[listId]">): Promise<Metadata> {
  const { listId } = await params;
  const list = await loadPublicList(listId);
  if (!list) return { title: "볼 수 없는 리스트", robots: { index: false } };
  const n = list.places.length;
  const lead = n > 0 ? `${list.ownerNickname}님이 모은 ${n}곳` : `${list.ownerNickname}님의 리스트예요`;
  const description = list.description ? `${lead}, ${list.description}` : n > 0 ? `${lead}, 먹킷에서 같이 봐요` : lead;
  return {
    title: list.name,
    description,
    openGraph: { title: list.name, description, type: "website" },
    // 검색 제외는 layout 이 맡는다 — 전체 공개도 (142) · 여기서 robots 를 넘기면 layout 값을 덮었다 (153, 3차 QA T07)
  };
}

export default function PublicListPage({ params, searchParams }: PageProps<"/l/[listId]">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col pb-[calc(7rem+env(safe-area-inset-bottom))]">
      <Suspense fallback={<PageLoader />}>
        <PublicListLoader params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// 링크로 들어온 사람은 로그인 없이 본다 — 공개 통로(public_list)만 쓴다
async function PublicListLoader({ params, searchParams }: { params: Promise<{ listId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ listId }, query] = await Promise.all([params, searchParams]);
  const supabase = await createSupabaseServerClient();
  const [list, { data: claims }, meta] = await Promise.all([loadPublicList(listId), supabase.auth.getClaims(), getListMeta(supabase, listId).catch(() => null)]);
  const me = claims?.claims?.sub ?? null;
  const signedIn = Boolean(me);

  if (!list) {
    // 주인을 내가 차단했으면 그 사실대로 — 상대(차단당한 쪽)에게는 여전히 아래 안내만 (180, 177 F7)
    const blockedByMe = me ? (await supabase.rpc("list_blocked_by_me", { p_list: listId })).data === true : false;
    if (blockedByMe) {
      return (
        <section className="flex flex-1 flex-col items-start gap-3 px-6 pt-24">
          <Wordmark size="sm" />
          <h1 className="text-title font-bold tracking-tight">차단한 사람의 리스트예요</h1>
          <p className="text-body leading-relaxed text-ink-2">차단을 풀면 다시 볼 수 있어요.</p>
          <Link href="/settings/blocked" className="flex h-11 items-center text-meta font-semibold text-ink underline underline-offset-[3px]">
            차단한 사람 보기
          </Link>
        </section>
      );
    }
    return (
      <section className="flex flex-1 flex-col items-start gap-3 px-6 pt-24">
        <Wordmark size="sm" />
        <h1 className="text-title font-bold tracking-tight">볼 수 없는 리스트예요</h1>
        <p className="text-body leading-relaxed text-ink-2">만든 사람이 비공개로 바꿨거나 지운 리스트예요. 링크를 보낸 사람에게 다시 받아 주세요.</p>
      </section>
    );
  }

  // 로그인한 남의 리스트 — 저장 · 담기. 저장해 둔 리스트면 본 시각을 갱신('새로 담긴 곳' 지움)
  const saveable = Boolean(me && meta && !meta.mine);
  // 갱신 전 본 시각을 먼저 읽어 '새로 추가' 표시에 쓴다
  const [savedPlaceIds, covers, seen, reactions] = await Promise.all([
    saveable && me ? getMySavedPlaceIds(supabase, me, list.places.map((p) => p.placeId)) : Promise.resolve([]),
    getPlaceCovers(supabase, list.places.map((p) => p.placeId)),
    meta?.saved && me ? supabase.from("saved_lists").select("last_seen_at").eq("user_id", me).eq("list_id", listId).maybeSingle() : Promise.resolve(null),
    // 좋아요 · 별로예요 (174) — 남에게는 팔로잉만, 주인에게는 수 · 얼굴
    me && meta ? getListReactionSummary(supabase, listId).catch(() => EMPTY_SUMMARY) : Promise.resolve(EMPTY_SUMMARY),
  ]);
  const seenAt = (seen?.data?.last_seen_at as string | undefined) ?? null;
  if (seenAt && me) await supabase.from("saved_lists").update({ last_seen_at: new Date().toISOString() }).eq("user_id", me).eq("list_id", listId);

  return (
    <ListReactionProvider initial={reactions.mine}>
      {!signedIn && <SignedOutBrandLine />}
      <header className="flex flex-col gap-1 px-5 pt-5 pb-4">
        {meta ? (
          <Link href={`/u/${meta.ownerId}`} className="-my-3 flex min-h-11 items-center self-start text-meta font-semibold text-muted underline-offset-2 hover:underline">
            {list.ownerNickname}님의 리스트
          </Link>
        ) : (
          <span className="text-meta font-semibold text-muted">{list.ownerNickname}님의 리스트</span>
        )}
        <h1 className="text-title font-bold tracking-tight">{list.name}</h1>
        <MetaLine items={[`${list.places.length}곳`, meta && meta.saves > 0 ? `${meta.saves}명 저장` : null]} />
        {list.description && <p className="text-meta text-muted">{list.description}</p>}
        {meta?.mine ? (
          <OwnerLikes listId={listId} likes={reactions.likes ?? 0} faces={reactions.faces} />
        ) : (
          saveable && <LikedLine followingLikes={reactions.followingLikes} faces={reactions.faces} />
        )}
      </header>
      <PublicListView
        list={list}
        signedIn={signedIn}
        covers={Object.fromEntries([...covers].map(([id, c]) => [id, c.url]))}
        save={saveable && meta ? { saved: meta.saved, savedPlaceIds, seenAt } : null}
        resume={listIntent(query.intent)}
        owner={saveable && meta ? { id: meta.ownerId, nickname: list.ownerNickname } : null}
        pin={meta ? { color: listColorOf(listId, meta.color), icon: meta.icon } : null}
      />
      {!signedIn && <PublicListSaveBar listId={listId} ownerNickname={list.ownerNickname} />}
    </ListReactionProvider>
  );
}

// 링크로 받은 비회원에게 먹킷이 무엇인지 한 줄 — 누르는 곳 없이 (리스트에서 벗어나지 않게)
function SignedOutBrandLine() {
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 bg-surface pr-2 pl-4">
      <BrandSymbol height={22} />
      <b className="shrink-0 text-[15px] tracking-[-0.02em] text-ink">{BRAND_NAME}</b>
      <span className="min-w-0 flex-1 truncate text-[13px] text-ink-2">아는 사람이 고른 맛집 리스트를 내 지도로 받아요</span>
    </div>
  );
}
