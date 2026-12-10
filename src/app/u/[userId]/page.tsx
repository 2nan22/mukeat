import { UnblockButton } from "@/features/safety/UnblockButton";
import { SafetyMenu } from "@/features/safety/SafetyMenu";
import { getMyListThumbs, getMyLists, VISIBILITY_LABEL, type ListThumb as ListThumbData } from "@/features/lists/lists";
import { ListThumb, topCuisines } from "@/components/ui/ListThumb";
import { LikedLine } from "@/features/share/ListLikes";
import { getPlaceCovers } from "@/features/place/covers";
import type { Visibility } from "@/features/lists/listConst";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import type { Metadata } from "next";
import { ShareButton } from "@/components/ui/ShareButton";
import { sharePath } from "@/features/share/shareLinks";
import { honor } from "@/domain/honor";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { FollowButton } from "@/features/social/FollowButton";
import { getReactions, reactionKey, type Reaction } from "@/features/reactions/reactions";
import { RatingCard } from "@/features/social/RatingCard";
import {
  getBio,
  getFollowCounts,
  getPerson,
  getProfileLists,
  getProfileRatings,
  getProfileStats,
  getTasteWith,
  isFollowing,
} from "@/features/social/social";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MetaLine } from "@/components/ui/MetaLine";
import { fillMissingGrowth } from "@/features/growth/publish";
import { Avatar, AvatarLooksProvider } from "@/components/ui/Avatar";
import { seedAvatarLooks } from "@/features/growth/avatarSeed";
import type { GrowthSnap } from "@/features/growth/growthClient";
import { getMyWishlistShown } from "@/features/profile/flags";
import { countProfileWishlist, getProfileWishlist, type WishPlace } from "@/features/profile/wishlist";
import { WishlistTab } from "@/features/profile/WishlistTab";

// 머리말 · 공유 버튼이 같은 요청 안에서 한 번만 읽게
const loadPerson = cache(async (userId: string) => getPerson(await createSupabaseServerClient(), userId));

// 메신저 미리보기 — 별명과 소개만 (평가 내용은 싣지 않는다)
export async function generateMetadata({ params }: PageProps<"/u/[userId]">): Promise<Metadata> {
  const { userId } = await params;
  const person = await loadPerson(userId);
  if (!person) return { title: "프로필" };
  const title = `${honor(person.nickname)}의 맛집 지도`;
  const description = `${honor(person.nickname)}이 먹어 본 곳을 먹킷에서 같이 봐요`;
  return { title, description, openGraph: { title, description, type: "profile" } };
}

// 없는 계정 화면에는 공유를 두지 않는다
async function ProfileShare({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const person = await loadPerson(userId);
  if (!person) return null;
  return <ShareButton path={sharePath.profile(person.id)} title={`${honor(person.nickname)}의 맛집 지도`} label="프로필 공유" />;
}

export default function ProfilePage({ params, searchParams }: PageProps<"/u/[userId]">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <AppHeader
        kind="back"
        fallback="/home"
        title="프로필"
        right={
          <Suspense fallback={null}>
            <ProfileShare params={params} />
          </Suspense>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <Profile params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// 보는 사람 권한으로 읽는다 — 공개 평가, 팔로우 중이면 팔로워 공개까지
async function Profile({ params, searchParams }: { params: Promise<{ userId: string }>; searchParams: Promise<{ tab?: string | string[] }> }) {
  const [{ userId }, { tab }] = await Promise.all([params, searchParams]);
  const supabase = await createSupabaseServerClient();
  if (!/^[0-9a-f-]{36}$/.test(userId)) notFound();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub ?? null;
  // 사람 · 평가 · 숫자를 한 번에 — 프로필 id 만 있으면 된다 (닉네임은 아래에서 채움)
  const [person, counts, following, ratingsRaw, stats, listsOrNull, bio, taste, iBlocked, lookRow, seeded, wishCount, wishOrNull, myWishShown] = await Promise.all([
    getPerson(supabase, userId),
    getFollowCounts(supabase, userId),
    me ? isFollowing(supabase, me, userId) : Promise.resolve(false),
    getProfileRatings(supabase, { id: userId, nickname: "" }),
    getProfileStats(supabase, userId),
    // 본인 프로필은 비공개 리스트까지 (남에게는 공개 리스트만)
    // 리스트 조회가 실패해도 프로필은 보여 준다 — 그 칸만 '불러오지 못했어요' (97 R50)
    (me === userId ? getOwnRows(supabase, me) : getOtherRows(supabase, userId)).catch((e: unknown) => {
      console.warn("[profile] 리스트 조회 실패: %s", e instanceof Error ? e.message : "unknown");
      return null;
    }),
    getBio(supabase, userId),
    me && me !== userId ? getTasteWith(supabase, userId) : Promise.resolve(null),
    me && me !== userId
      ? supabase.from("blocks").select("blocked_id").eq("blocker_id", me).eq("blocked_id", userId).maybeSingle().then((r) => Boolean(r.data))
      : Promise.resolve(false),
    supabase.from("growth_public").select("level, shown").eq("user_id", userId).maybeSingle(),
    // 프로필 원도 서버에서 캐릭터로 (154, 3차 QA T13)
    seedAvatarLooks([userId]),
    // 가고 싶은 곳 (164) — 켠 사람의 팔로워 · 본인에게만 줄이 온다. 실패하면 탭을 숨긴다
    // 숫자는 늘 개수만, 목록은 그 탭을 열 때만 끝까지 받는다 (C02)
    me
      ? countProfileWishlist(supabase, userId).catch((e: unknown) => {
          console.warn("[profile] 가고 싶은 곳 수 조회 실패: %s", e instanceof Error ? e.message : "unknown");
          return null;
        })
      : Promise.resolve(null),
    me && tab === "wish"
      ? getProfileWishlist(supabase, userId).catch((e: unknown) => {
          console.warn("[profile] 가고 싶은 곳 조회 실패: %s", e instanceof Error ? e.message : "unknown");
          return null;
        })
      : Promise.resolve(null),
    me === userId ? getMyWishlistShown(supabase).catch(() => false) : Promise.resolve(false),
  ]);
  // 상대가 나를 차단했으면 프로필이 조회되지 않아 없는 계정과 같은 화면 — 차단 사실이 드러나지 않게 (profiles 정책, 103)
  if (!person) notFound();
  // 줄이 아직 없는 사람은 여기서 채운다 (136) — 있는 사람 · 로그인한 요청만 (139)
  const row = lookRow.data as { level: number; shown: boolean } | null;
  const filled = row ? null : me ? ((await fillMissingGrowth([userId]).catch(() => new Map<string, GrowthSnap>())).get(userId) ?? null) : null;
  const look = row ? (row.shown ? row : null) : filled;
  // 방금 채운 사람은 원 모습도 그 값으로 — 다시 묻지 않게
  const looks = filled && !seeded[userId] ? { ...seeded, [userId]: { character: filled.character, stage: filled.stage, branch: filled.branch, level: filled.level } } : seeded;
  const lists = listsOrNull ?? [];
  const listsFailed = listsOrNull === null;
  // 내가 막았으면 해제 안내
  if (iBlocked) {
    return (
      <div className="flex flex-col items-start gap-3 px-6 pt-16">
        <h2 className="text-title font-bold tracking-tight">{person.nickname}님을 차단했어요</h2>
        <p className="text-body leading-relaxed text-ink-2">차단을 해제하면 평가와 리스트를 다시 볼 수 있어요.</p>
        <div className="pt-2">
          <UnblockButton userId={userId} />
        </div>
      </div>
    );
  }
  const ratings = ratingsRaw.map((r) => ({ ...r, ownerNickname: person.nickname }));
  // 첫 탭은 리스트(183) — 볼 수 있는 리스트가 없으면 평가 탭부터(탭 순서는 그대로)
  const firstTab = lists.length > 0 ? "lists" : "ratings";
  const picked = tab === "lists" || tab === "ratings" || tab === "wish" ? tab : firstTab;
  const rated = stats.three + stats.two + stats.one + stats.notRecommended;
  // 숫자는 집계 값으로 — 아래 목록은 최근 것부터 일부만 불러온다
  const ratedTotal = rated + stats.sponsored;
  const share = (n: number) => (rated ? (n / rated) * 100 : 0);
  const wish: WishPlace[] = wishOrNull ?? [];
  // 남에게는 볼 수 있는 줄이 있을 때만 탭(막히면 숫자도 안 보임), 본인은 껐어도 탭과 켜기 안내
  const hasWishTab = (me === person.id ? wishCount !== null : (wishCount ?? 0) > 0) && (tab !== "wish" || wishOrNull !== null);
  const showWish = hasWishTab && picked === "wish";
  const showLists = picked === "lists";
  const showRatings = !showLists && !showWish;
  const tabHref = (t: "lists" | "ratings" | "wish") => (t === firstTab ? `/u/${person.id}` : `/u/${person.id}?tab=${t}`);
  // 평가 탭에서만 좋아요 · 댓글 수 — 로그인한 사람만
  const reactions = me && showRatings ? await getReactions(supabase, ratings) : new Map<string, Reaction>();

  return (
    <div className="flex flex-col">
      <section className="flex flex-col gap-4 border-b-8 border-surface px-5 pb-5">
        <div className="flex items-center gap-4">
          <AvatarLooksProvider looks={looks}>
            <Avatar name={person.nickname} size={56} userId={person.id} />
          </AvatarLooksProvider>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="truncate text-section font-bold">{person.nickname}</span>
                {/* 레벨 공개 (134, 사용자 '열심히 한 사람이란 것도 보일 수 있고') — 본인이 캐릭터 보이기를 껐으면 없음 */}
                {look && <span className="shrink-0 text-meta font-semibold text-ink-2">Lv.{look.level}</span>}
              </span>
              {me && me !== person.id && <SafetyMenu userId={person.id} nickname={person.nickname} />}
            </span>
            {/* 숫자를 누르면 팔로워 · 팔로잉 목록 (74) */}
            <MetaLine
              items={[
              <span key="lists">
                리스트 <b className="font-semibold text-ink">{listsFailed ? "-" : lists.length}</b>개
              </span>,
              <Link key="followers" href={`/u/${person.id}/follows`} className="inline-flex min-h-11 items-center gap-1">
                팔로워 <b className="font-semibold text-ink">{counts.followers}</b>
              </Link>,
              <Link key="following" href={`/u/${person.id}/follows?tab=following`} className="inline-flex min-h-11 items-center gap-1">
                팔로잉 <b className="font-semibold text-ink">{counts.following}</b>
              </Link>,
              ]}
            />
          </div>
        </div>
        {bio && <p className="text-body leading-normal text-ink-2">{bio}</p>}

        {taste && taste.overlap > 0 && (
          <div className="flex flex-col gap-1 rounded-[16px] bg-brand-soft px-4 py-3.5">
            <span className="text-body font-bold text-brand">취향 일치 {Math.round(taste.similarity * 100)}%</span>
            <MetaLine
              className="text-meta text-ink-2"
              items={[
                <>
                  같이 평가한 곳 <b className="whitespace-nowrap text-ink">{taste.overlap}곳</b>
                </>,
                <>
                  둘 다 3숟가락 <b className="whitespace-nowrap text-ink">{taste.bothThree}곳</b>
                </>,
              ]}
            />
          </div>
        )}

        {me && me !== person.id && <FollowButton targetId={person.id} following={following} nickname={person.nickname} primary />}
        {!me && (
          <Link href={`/?next=${encodeURIComponent(`/u/${person.id}`)}`} className="flex h-btn-l items-center justify-center rounded-btn-l bg-brand text-[16px] font-bold text-white raised-brand">
            먹킷 시작하고 팔로우하기
          </Link>
        )}
      </section>

      <div role="tablist" className={`grid border-b border-line ${hasWishTab ? "grid-cols-3" : "grid-cols-2"}`}>
        <Link role="tab" aria-selected={showLists} href={tabHref("lists")} replace className={`flex h-11 items-center justify-center text-body ${showLists ? "border-b-2 border-ink font-bold" : "text-subtle"}`}>
          리스트{listsFailed ? "" : ` ${lists.length}`}
        </Link>
        <Link role="tab" aria-selected={showRatings} href={tabHref("ratings")} replace className={`flex h-11 items-center justify-center text-body ${showRatings ? "border-b-2 border-ink font-bold" : "text-subtle"}`}>
          평가 {ratedTotal}
        </Link>
        {hasWishTab && (
          <Link role="tab" aria-selected={showWish} href={tabHref("wish")} replace className={`flex h-11 items-center justify-center whitespace-nowrap text-body ${showWish ? "border-b-2 border-ink font-bold" : "text-subtle"}`}>
            가고 싶은 곳 {wishCount}
          </Link>
        )}
      </div>

      <div className="px-5">
        {showWish ? (
          <WishlistTab places={wish} nickname={person.nickname} mine={me === person.id} shown={myWishShown} />
        ) : showLists ? (
          listsFailed ? (
            <p role="status" className="flex flex-col items-center gap-1 py-10 text-center text-meta text-muted">
              <span>리스트를 불러오지 못했어요</span>
              <span>잠시 뒤 다시 열어 주세요</span>
            </p>
          ) : lists.length === 0 ? (
            <p className="py-10 text-center text-meta text-muted">{me === person.id ? "만든 리스트가 아직 없어요" : "공개한 리스트가 아직 없어요"}</p>
          ) : (
            lists.map((l) => <ProfileListRow key={l.id} list={l} viewer={me} />)
          )
        ) : (
          <>
            {/* 리스트가 없어 평가부터 연 남의 프로필 (183 Q6) */}
            {!tab && firstTab === "ratings" && !listsFailed && me !== person.id && (
              <p className="pt-3 text-center text-meta text-muted">공개한 리스트가 아직 없어서 평가부터 보여요</p>
            )}
            {rated > 0 && (
              <div className="flex flex-col gap-2 pt-4 pb-1">
                <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                  <div className="bg-tier-3" style={{ width: `${share(stats.three)}%` }} />
                  <div className="bg-pin-2" style={{ width: `${share(stats.two)}%` }} />
                  <div className="bg-pin-1" style={{ width: `${share(stats.one)}%` }} />
                  <div className="bg-pin-none" style={{ width: `${share(stats.notRecommended)}%` }} />
                </div>
                <div className="flex justify-between text-meta text-muted">
                  <span>
                    3숟가락 비율 <b className="text-ink">{Math.round(share(stats.three))}%</b>
                  </span>
                  <span>협찬이나 이벤트 평가 {stats.sponsored}건</span>
                </div>
                {me === person.id && stats.three > 0 && (
                  <Link href="/rank" className="flex h-11 items-center justify-between border-t border-line text-body font-medium">
                    나만의 맛집 순위
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-subtle">
                      <path d="M9 6l6 6-6 6" />
                    </svg>
                  </Link>
                )}
              </div>
            )}
            {ratings.length === 0 && (
              <p className="py-10 text-center text-meta text-muted">
                {me === person.id ? "공개한 평가가 아직 없어요. 평가할 때 공개 범위를 바꿀 수 있어요." : "볼 수 있는 평가가 아직 없어요."}
              </p>
            )}
            {ratings.map((r) => (
              <RatingCard key={r.placeId} rating={r} showOwner={false} viewerId={me} reaction={reactions.get(reactionKey(r.ownerId, r.placeId)) ?? null} />
            ))}
            {ratedTotal > ratings.length && <p className="py-6 text-center text-meta text-muted">최근 평가 {ratings.length}곳까지 보여요</p>}
          </>
        )}
      </div>
    </div>
  );
}

// 프로필 리스트 줄 한 덩어리 — 내 것은 공개 범위, 남의 것은 저장 수 · 팔로잉 좋아요 (183)
type Row = {
  id: string;
  name: string;
  count: number;
  visibility: Visibility | null;
  saves: number;
  followingLikes: number;
  faces: { id: string; nickname: string }[];
  thumb: ListThumbData;
};
type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;
const NO_THUMB: ListThumbData = { photos: [], cuisines: [] };

// 내 프로필 — 비공개 리스트까지, 썸네일은 리스트 탭과 같은 함수
async function getOwnRows(supabase: Supabase, me: string): Promise<Row[]> {
  const lists = await getMyLists(supabase, me);
  const thumbs = await getMyListThumbs(supabase, lists.map((l) => l.id));
  return lists.map((l) => ({ id: l.id, name: l.name, count: l.count, visibility: l.visibility, saves: 0, followingLikes: 0, faces: [], thumb: thumbs.get(l.id) ?? NO_THUMB }));
}

// 남의 프로필 — 공개 리스트만, 썸네일은 담긴 최근 곳의 대표 사진(비회원도 같은 사진)
async function getOtherRows(supabase: Supabase, owner: string): Promise<Row[]> {
  const lists = await getProfileLists(supabase, owner);
  const covers = await getPlaceCovers(supabase, lists.flatMap((l) => l.items.map((i) => i.placeId)));
  return lists.map((l) => ({
    id: l.id,
    name: l.name,
    count: l.count,
    visibility: null,
    saves: l.saves,
    followingLikes: l.followingLikes,
    faces: l.faces,
    thumb: { photos: l.items.flatMap((i) => (covers.get(i.placeId) ? [covers.get(i.placeId)!.url] : [])).slice(0, 4), cuisines: topCuisines(l.items) },
  }));
}

function ProfileListRow({ list, viewer }: { list: Row; viewer: string | null }) {
  return (
    <Link href={list.visibility ? `/lists/${list.id}` : `/l/${list.id}`} className="flex min-h-20 items-center gap-3 border-b border-line py-2">
      <ListThumb photos={list.thumb.photos} cuisines={list.thumb.cuisines} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[16px] font-bold tracking-[-0.015em]">{list.name}</span>
        <MetaLine items={[`${list.count}곳`, list.visibility ? VISIBILITY_LABEL[list.visibility] : list.saves > 0 && `${list.saves}명 저장`]} />
        {viewer && !list.visibility && <LikedLine followingLikes={list.followingLikes} faces={list.faces} />}
      </span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-subtle">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </Link>
  );
}
