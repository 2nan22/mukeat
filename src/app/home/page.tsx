import { getMyProfileFlags } from "@/features/profile/flags";
import { recapReady, recapYear } from "@/features/recap/recap";
import { RecapFloat } from "@/features/recap/RecapBanner";
import { Wordmark } from "@/components/brand/Wordmark";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { BottomNav } from "@/components/BottomNav";
import { NICKNAME_SETUP, SESSION_ENDED, SIGNED_OUT_HOME } from "@/features/auth/paths";
import { needsAgreement } from "@/features/legal/legal";
import { MatchRow, NoticeLines, PeopleRow, RatingRow, RatingTile, ToolShelf } from "@/features/home/HomeE2";
import { MyListsRow, RecentLists } from "@/features/home/HomeLists";
import { SectionHead } from "@/features/home/HomeSections";
import { MyMap } from "@/features/home/MyHomeSections";
import { getMyHome } from "@/features/home/myHome";
import { getPlaceCovers } from "@/features/place/covers";
import { getHomeMeetup, homeNotices, homeTools } from "@/features/home/homeMeetup";
import { countMyTiers, getMyListThumbs, getMyLists } from "@/features/lists/lists";
import { getMySavedLists } from "@/features/share/savedLists";
import { dateLabel } from "@/features/social/RatingCard";
import { getFeed, getFollowCounts, getPopularPublicLists, getTasteMatches } from "@/features/social/social";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const MY_LISTS = 10;

// 홈 (128 A안, 96 E2 를 바꿈) — 도구 선반(찾기 줄 · 네 칸 · 알림 줄) › 팔로잉 새 평가 › 내 리스트 › 내 지도 › 많이 저장된 리스트
// 도구는 위에 한 덩어리, 피드는 제목 아래 끊김 없이 — 피드 사이에 버튼을 끼우지 않는다
export default function HomePage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <AppHeader
        kind="tab"
        title={<Wordmark />}
        right={
          <Suspense fallback={<span className="size-11" />}>
            <NotificationBell />
          </Suspense>
        }
      />
      <Suspense fallback={<ListSkeleton hero />}>
        <HomeContent />
      </Suspense>
    </div>
  );
}

// 세션을 읽는 부분만 요청 시점에 그린다
async function HomeContent() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  const requestNow = new Date(feedAsOf()).getTime();
  // 프로필 확인과 화면 데이터를 한 번에 — 차례로 기다리지 않게 (리다이렉트면 결과는 버린다)
  const [profile, feed, [counts, matches], { count: visitTags }, meetup, tiers, showRecap, home, myLists, saved, lists] = await Promise.all([
    getMyProfileFlags(supabase),
    getFeed(supabase, { homeSlots: true }),
    // 취향 비슷한 사람은 팔로잉 0명일 때만 보여 그때만 조회 (155, 3차 QA T17)
    getFollowCounts(supabase, me).then(async (c) => [c, c.following > 0 ? [] : await getTasteMatches(supabase, 10)] as const),
    supabase.from("visit_members").select("id", { count: "exact", head: true }).eq("user_id", me).eq("status", "invited"),
    getHomeMeetup(supabase, me, requestNow),
    countMyTiers(supabase, me),
    // 결산 철이면 알림함에도 한 줄 (해마다 한 번, 94)
    recapReady(supabase, me).then(async (ok) => {
      if (ok) await supabase.rpc("claim_recap_notice");
      return ok;
    }),
    // 아래 — 내 리스트(만든 것 · 저장한 것) · 내 지도 · 많이 저장된 리스트 (128)
    getMyHome(supabase, me),
    getMyLists(supabase, me),
    getMySavedLists(supabase),
    getPopularPublicLists(supabase, 6),
  ]);
  // 리스트 카드 사진 — 내 리스트 썸네일과 많이 저장된 리스트 사진을 함께
  const [thumbs, coverMap] = await Promise.all([
    getMyListThumbs(supabase, myLists.slice(0, MY_LISTS).map((l) => l.id)),
    getPlaceCovers(supabase, lists.flatMap((l) => l.points.map((p) => p.placeId))),
  ]);
  const covers = Object.fromEntries([...coverMap].map(([id, c]) => [id, c.url]));
  // 프로필이 없으면 지워진 계정의 로그인이 남은 것 — 반복 대신 로그아웃
  if (!profile) redirect(SESSION_ENDED);
  if (!profile.nickname_set_at) redirect(`${NICKNAME_SETUP}?next=/home`);
  if (needsAgreement(profile)) redirect("/onboarding/terms?next=/home");

  // 얼굴 테두리 기준 시각 — 요청 때 한 번
  const now = requestNow;
  const total = Object.values(tiers).reduce((n, c) => n + c, 0);
  // 저장한 곳이 하나도 없으면 첫 행동은 가져오기 — 주 버튼(주황)은 이 카드 하나로
  const empty = total === 0;
  const notices = homeNotices({ meetup, visitTags: visitTags ?? 0, now });
  // 큰 칸은 사진이 있는 최근 평가 먼저, 없으면 가장 최근 평가 · 나머지 둘은 줄로
  // 사진은 이 셋만 서명해 받았다(homeFeedSlots) — 고르는 기준이 같아 결과는 같다
  const big = feed.find((r) => r.media.some((m) => m.kind === "image")) ?? feed[0] ?? null;
  const more = feed.filter((r) => r !== big).slice(0, 2);
  const date = (r: (typeof feed)[number]) => (r.visitedOn ? `${dateLabel(r.visitedOn)} 방문` : dateLabel(r.ratedAt));
  const following = counts.following > 0;

  return (
    <>
      <main className="flex flex-1 flex-col gap-8 pt-1 pb-10">
        <div className="flex flex-col gap-3">
          {empty && (
            <section className="mx-5 flex flex-col gap-3 rounded-[20px] border border-line p-5">
              <span className="flex flex-col gap-1">
                <span className="text-[20px] font-bold tracking-tight">저장해 둔 맛집부터 가져와요</span>
                <span className="text-meta text-ink-2">네이버 지도나 카카오맵 리스트를 붙이면 지도가 바로 채워져요</span>
              </span>
              <Link href="/import" className="flex h-btn-l items-center justify-center rounded-btn-l bg-brand text-[16px] font-bold text-white raised-brand">
                저장한 맛집 가져오기
              </Link>
            </section>
          )}
          <ToolShelf tools={homeTools({ empty })} />
          <NoticeLines notices={notices} />
        </div>

        <section className="flex flex-col gap-3">
          {following ? <SectionHead title="팔로잉 새 평가" more="/feed" moreLabel="피드 보기" /> : <SectionHead title="팔로우할 사람" more="/people" moreLabel="사람 찾기" />}
          {following ? <PeopleRow ratings={feed} now={now} /> : <MatchRow matches={matches} />}
          {big && <RatingTile rating={big} date={date(big)} />}
          {following && !big && <p className="px-5 text-meta text-muted">팔로잉의 새 평가가 아직 없어요</p>}
          {more.length > 0 && (
            <div className="flex flex-col px-5">
              {more.map((r) => (
                <RatingRow key={`${r.ownerId}:${r.placeId}`} rating={r} />
              ))}
            </div>
          )}
        </section>

        <MyListsRow lists={myLists.slice(0, MY_LISTS)} thumbs={thumbs} saved={saved} />
        <MyMap home={home} tiers={tiers} />
        <RecentLists lists={lists} covers={covers} />
      </main>
      <div className="sticky bottom-0 z-30">
        {showRecap && <RecapFloat year={recapYear()} />}
        <BottomNav />
      </div>
    </>
  );
}

// 요청 시각 — 그리기 함수 밖에서 읽는다 (react-hooks/purity)
function feedAsOf(): string {
  return new Date().toISOString();
}
