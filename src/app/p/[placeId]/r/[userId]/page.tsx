import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { CommentThread } from "@/features/reactions/CommentThread";
import { getComments, getReactions, reactionKey } from "@/features/reactions/reactions";
import { RatingCard } from "@/features/social/RatingCard";
import { getRatingDetail } from "@/features/social/social";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AvatarLooksProvider } from "@/components/ui/Avatar";
import { seedAvatarLooks } from "@/features/growth/avatarSeed";

export const metadata = { title: "댓글" };

// 평가 하나의 댓글 — 평가를 볼 수 있는 사람만 (볼 수 없으면 없는 화면)
export default function RatingCommentsPage({ params }: PageProps<"/p/[placeId]/r/[userId]">) {
  return (
    <div className="mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-hidden">
      <Suspense fallback={<ListSkeleton />}>
        <Comments params={params} />
      </Suspense>
    </div>
  );
}

async function Comments({ params }: { params: Promise<{ placeId: string; userId: string }> }) {
  const { placeId, userId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(placeId) || !/^[0-9a-f-]{36}$/.test(userId)) notFound();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  const [rating, reactions, comments] = await Promise.all([
    getRatingDetail(supabase, userId, placeId),
    getReactions(supabase, [{ ownerId: userId, placeId }]),
    getComments(supabase, userId, placeId),
  ]);
  if (!rating) notFound();
  // 평가 주인 · 댓글 쓴 사람의 프로필 원도 서버에서 캐릭터로 (154, 3차 QA T13)
  const looks = await seedAvatarLooks([userId, ...comments.map((c) => c.authorId)]);

  return (
    <AvatarLooksProvider looks={looks}>
      <AppHeader kind="back" title="댓글" fallback={`/p/${placeId}`} />
      <CommentThread
        ownerId={userId}
        placeId={placeId}
        initial={comments}
        viewerIsOwner={userId === me}
        top={<RatingCard rating={rating} showOwner viewerId={me} reaction={reactions.get(reactionKey(userId, placeId)) ?? null} showComments={false} />}
      />
    </AvatarLooksProvider>
  );
}
