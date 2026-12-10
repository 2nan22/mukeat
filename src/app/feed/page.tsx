import Link from "next/link";
import { redirect } from "next/navigation";
import { Fragment, Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { FeedDivider } from "@/features/social/FeedDivider";
import { FeedCaughtUp } from "@/features/social/FeedCaughtUp";
import { FeedCard, FeedMore } from "@/features/social/FeedMore";
import { cursorOf, itemId } from "@/features/social/feedItem";
import { getFeedItems } from "@/features/social/feedItems";
import { dividerIndex, nothingNew } from "@/features/social/feedSeen";
import { FEED_PAGE, getFollowCounts } from "@/features/social/social";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MyCharacter } from "@/features/growth/MyCharacter";
import { AvatarLooksProvider } from "@/components/ui/Avatar";
import { seedAvatarLooks } from "@/features/growth/avatarSeed";

export const metadata = { title: "피드" };

// 하단 탭 — 팔로우한 사람과 내 공개 · 팔로워 공개 평가 (내 것은 68-9) · 팔로잉의 리스트 소식 (176, 내 리스트 소식은 없음)
export default function FeedPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <AppHeader kind="tab" title="피드" />
      <main className="flex flex-1 flex-col">
        <Suspense fallback={<ListSkeleton />}>
          <Feed />
        </Suspense>
      </main>
      <div className="sticky bottom-0 z-30">
        <BottomNav />
      </div>
    </div>
  );
}

async function Feed() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  // 피드를 연 때를 기억하고 지난번 연 때를 받는다 — '여기까지 새 소식' 구분선 기준 (70-3)
  const [feed, counts, seen] = await Promise.all([getFeedItems(supabase, { mine: true }), getFollowCounts(supabase, me), supabase.rpc("open_feed")]);
  const seenAt = (seen.data as string | null) ?? null;
  if (feed.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 pb-16 text-center">
        {counts.following === 0 && <MyCharacter size={88} calm />}
        <span className="text-body font-semibold">{counts.following > 0 ? "팔로잉의 새 소식이 아직 없어요" : "아직 팔로우한 사람이 없어요"}</span>
        <span className="text-meta leading-normal text-muted">
          {counts.following > 0 ? "팔로우한 사람이 평가나 리스트를 공개하면 여기에 보여요." : "취향이 비슷한 사람을 팔로우하면 그 사람의 평가와 리스트가 여기에 모여요."}
        </span>
        {/* 글자만 둥근 알약은 거르기 칩으로 읽혀 둥근 네모 44px (176 디자인팀) */}
        <Link href="/people" className="mt-1 flex h-11 items-center rounded-[12px] bg-brand-soft px-4 text-meta font-bold text-brand">
          사람 찾기
        </Link>
      </div>
    );
  }
  // 리스트 소식의 좋아한 팔로잉 얼굴도 캐릭터로
  const looks = await seedAvatarLooks(feed.flatMap((i) => [i.ownerId, ...(i.type === "news" ? i.news.likedFaces.map((f) => f.id) : [])]));
  const last = feed[feed.length - 1];
  const divider = dividerIndex(feed, seenAt);
  // 지난번 뒤로 남의 새 소식이 없으면 구분선을 붙여 두지 않고 잠깐 안내만 (131)
  const caughtUp = divider !== -1 && nothingNew(feed, divider, me);
  return (
    <AvatarLooksProvider looks={looks}>
      <div className="px-5 pb-6">
        {caughtUp && <FeedCaughtUp />}
        {/* 내 평가만 있을 때 — 빈 화면 안내 대신 맨 위 한 줄 (68-9) */}
        {counts.following === 0 && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-btn-s bg-surface px-3.5 py-3">
            <span className="text-meta leading-normal text-ink-2">사람을 팔로우하면 그 사람의 평가와 리스트 소식도 여기 모여요</span>
            <Link href="/people" className="shrink-0 text-meta font-bold text-brand">
              사람 찾기
            </Link>
          </div>
        )}
        {feed.map((item, i) => (
          <Fragment key={itemId(item)}>
            {i === divider && !caughtUp && <FeedDivider />}
            <FeedCard item={item} viewerId={me} />
          </Fragment>
        ))}
        <FeedMore
          key={last ? itemId(last) + last.at : "none"}
          shown={feed.map(itemId)}
          seenAt={divider === -1 ? seenAt : null}
          first={feed.length < FEED_PAGE ? null : cursorOf(last)}
          viewerId={me}
          pageSize={FEED_PAGE}
        />
      </div>
    </AvatarLooksProvider>
  );
}
