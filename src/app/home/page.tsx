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
import { NICKNAME_SETUP, SESSION_ENDED, SIGNED_IN_HOME, SIGNED_OUT_HOME } from "@/features/auth/paths";
import { needsAgreement } from "@/features/legal/legal";
import { cookies } from "next/headers";
import { Chevron, NoticeLine, PeopleRow, ToolShelf, type FreshPerson } from "@/features/home/HomeE2";
import { getListNews } from "@/features/social/listNews";
import { FollowingListsRow, MyListsRow, RecentLists } from "@/features/home/HomeLists";
import { getFollowingLists, type FollowingList } from "@/features/home/followingLists";
import { RateNudge } from "@/features/home/RateNudge";
import { RATE_NUDGE_COOKIE } from "@/features/home/rateNudgeCookie";
import { SectionHead } from "@/features/home/HomeSections";
import { MyMap } from "@/features/home/MyHomeSections";
import { getMyHome } from "@/features/home/myHome";
import { getPlaceCovers } from "@/features/place/covers";
import { getHomeMeetup, homeNotices, homeTools } from "@/features/home/homeMeetup";
import { countMyTiers, getMyListThumbs, getMyLists, getSavedListThumbs } from "@/features/lists/lists";
import { getMySavedLists } from "@/features/share/savedLists";
import { getFeed, getFollowCounts, getPopularPublicLists } from "@/features/social/social";
import { getFollowSuggestions, type FollowSuggestion } from "@/features/people/followSuggestions";
import { FollowSuggestionCards } from "@/features/people/FollowSuggestionCards";
import { afterSignup, parseRefCookie, REF_COOKIE } from "@/features/auth/referrer";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const MY_LISTS = 10;

// 홈 — 리스트가 주인공: 찾기 줄 · 도구 네 칸(128 으로 되돌림) · 알림 한 줄 · 회색 줄(다녀온 곳 기록하기 · 결산) › 내 지도(사용자 2026-12-09) › 팔로잉의 리스트(없으면 많이 저장된 리스트)
// › 내 리스트 › 많이 저장된 리스트 › 팔로잉 새 소식 얼굴 줄(평가 · 리스트 소식, 176). 섹션 사이 40 · 안 12, 주황 하나 · 검정 알약 하나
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
  const [profile, feed, [counts, suggestions, following], { count: visitTags }, meetup, tiers, showRecap, home, myLists, saved, popular, jar] = await Promise.all([
    getMyProfileFlags(supabase),
    // 팔로잉 새 소식 얼굴 줄 — 평가와 리스트 소식 각 20개에서 사람만 (176)
    Promise.all([getFeed(supabase, { faces: true }), getListNews(supabase, { limit: 20, faces: true })]).then(([ratings, news]): FreshPerson[] => [
      ...ratings.map((r) => ({ ownerId: r.ownerId, ownerNickname: r.ownerNickname, at: r.ratedAt })),
      ...news.map((n) => ({ ownerId: n.ownerId, ownerNickname: n.ownerNickname, at: n.at })),
    ]),
    // 팔로잉이 있으면 팔로잉의 리스트, 없으면 팔로우할 사람(가입할 때 본 리스트 · 프로필 쿠키 포함) — 쓰는 쪽만 조회
    getFollowCounts(supabase, me).then(async (c) =>
      c.following > 0
        ? ([c, [] as FollowSuggestion[], await getFollowingLists(supabase, 6)] as const)
        : ([c, await getFollowSuggestions(supabase, parseRefCookie((await cookies()).get(REF_COOKIE)?.value), 10), [] as FollowingList[]] as const),
    ),
    supabase.from("visit_members").select("id", { count: "exact", head: true }).eq("user_id", me).eq("status", "invited"),
    getHomeMeetup(supabase, me, requestNow),
    countMyTiers(supabase, me),
    // 결산 철이면 알림함에도 한 줄 (해마다 한 번, 94)
    recapReady(supabase, me).then(async (ok) => {
      if (ok) await supabase.rpc("claim_recap_notice");
      return ok;
    }),
    getMyHome(supabase, me),
    getMyLists(supabase, me),
    getMySavedLists(supabase),
    getPopularPublicLists(supabase, 6),
    cookies(),
  ]);
  // 리스트 카드 사진 — 내 리스트 썸네일과 팔로잉 · 많이 저장된 리스트 사진을 함께
  const [thumbs, savedThumbs, coverMap] = await Promise.all([
    getMyListThumbs(supabase, myLists.slice(0, MY_LISTS).map((l) => l.id)),
    getSavedListThumbs(supabase, saved.map((l) => l.id)),
    getPlaceCovers(supabase, [...following, ...popular].flatMap((l) => l.points.map((p) => p.placeId))),
  ]);
  const covers = Object.fromEntries([...coverMap].map(([id, c]) => [id, c.url]));
  // 프로필이 없으면 지워진 계정의 로그인이 남은 것 — 반복 대신 로그아웃
  if (!profile) redirect(SESSION_ENDED);
  if (!profile.nickname_set_at) redirect(`${NICKNAME_SETUP}?next=${encodeURIComponent(afterSignup(SIGNED_IN_HOME))}`);
  if (needsAgreement(profile)) redirect("/onboarding/terms?next=/home");

  // 얼굴 테두리 기준 시각 — 요청 때 한 번
  const now = requestNow;
  const total = Object.values(tiers).reduce((n, c) => n + c, 0);
  // 저장한 곳이 하나도 없으면 첫 행동은 가져오기 — 주 버튼(주황)은 이 카드 하나로
  const empty = total === 0;
  const unrated = tiers.unrated ?? 0;
  const nudge = unrated > 0 && !jar.has(RATE_NUDGE_COOKIE);
  const notices = homeNotices({ meetup, visitTags: visitTags ?? 0, now });
  const follows = counts.following > 0;
  // 팔로잉의 리스트가 없으면 많이 저장된 리스트가 맨 위로 올라오고 아래에서는 빠진다
  const top = following.length > 0 ? <FollowingListsRow lists={following} covers={covers} /> : <RecentLists lists={popular} covers={covers} />;

  return (
    <>
      <main className="flex flex-1 flex-col gap-10 pt-1 pb-10">
        <div className="flex flex-col gap-3">
          {empty && (
            <section className="mx-5 flex flex-col gap-3 rounded-[20px] border border-line p-5">
              <span className="flex flex-col gap-1">
                <span className="text-[20px] leading-[1.3] font-bold tracking-[-0.02em]">저장해 둔 맛집부터 가져와요</span>
                <span className="text-meta text-muted">네이버 지도나 카카오맵 리스트를 붙이면 지도가 바로 채워져요</span>
              </span>
              <Link href="/import" className="flex h-btn-l items-center justify-center rounded-btn-l bg-brand text-[16px] font-bold text-white raised-brand">
                저장한 맛집 가져오기
              </Link>
            </section>
          )}
          <ToolShelf tools={homeTools({ empty })} />
          <NoticeLine notices={notices} />
          {(nudge || showRecap) && (
            <div className="flex flex-col gap-2">
              {nudge && <RateNudge unrated={unrated} />}
              {showRecap && (
                <Link href="/my/recap" className="mx-5 flex min-h-[52px] items-center gap-2 rounded-[14px] bg-surface px-4">
                  <span className="min-w-0 flex-1 truncate text-[16px] font-semibold tracking-[-0.015em]">{recapYear()} 먹킷 결산</span>
                  <span className="shrink-0 text-meta text-muted">보기</span>
                  <Chevron />
                </Link>
              )}
            </div>
          )}
        </div>

        <MyMap home={home} />
        {top}
        <MyListsRow lists={myLists.slice(0, MY_LISTS)} thumbs={thumbs} saved={saved} savedThumbs={savedThumbs} />
        {following.length > 0 && <RecentLists lists={popular.filter((l) => !following.some((f) => f.id === l.id))} covers={covers} />}

        {follows ? (
          <section className="flex flex-col gap-3">
            <SectionHead title="팔로잉 새 소식" more="/feed" moreLabel="피드 보기" />
            {feed.length > 0 ? <PeopleRow people={feed} now={now} /> : <p className="px-5 text-meta text-muted">팔로잉의 새 소식이 아직 없어요</p>}
          </section>
        ) : (
          <section className="flex flex-col gap-3">
            <SectionHead title="팔로우할 사람" more="/people" moreLabel="사람 찾기" />
            <FollowSuggestionCards people={suggestions} />
          </section>
        )}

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
