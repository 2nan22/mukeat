import { PublicPlaceBar } from "@/features/place/PublicPlaceBar";
import { createSupabaseAnonClient } from "@/lib/supabase/anon";
import type { Metadata } from "next";
import { SafetyMenu } from "@/features/safety/SafetyMenu";
import { EyeIcon, Memo } from "@/components/ui/Memo";
import { ReactionBar } from "@/features/reactions/ReactionBar";
import { getReactions, reactionKey, type Reaction } from "@/features/reactions/reactions";
import { getPlaceCovers } from "@/features/place/covers";
import { TIER_MEANING } from "@/domain/tier";
import Link from "next/link";
import { AteMenus } from "@/components/ui/AteMenus";
import { Companions } from "@/components/ui/Companions";
import { getMyVisits } from "@/features/visit/visit";
import { Avatar, AvatarLooksProvider } from "@/components/ui/Avatar";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GoogleG, KakaoSymbol, NaverN } from "@/components/brand/BrandLogo";
import { TierBadge } from "@/components/ui/TierBadge";
import { CUISINE_LABEL } from "@/domain/cuisine";
import { placeIntent } from "@/features/auth/paths";
import { regionOf } from "@/domain/region";
import { getMyLists } from "@/features/lists/lists";
import { getMyMedia, getMyRaterStanding, getOtherRatings, getPlace, sourceLinks, type OtherRating } from "@/features/place/place";
import { RatingTools } from "@/features/place/RatingTools";
import { ratingFilterHref, ratingFilters } from "@/features/place/ratingFilter";
import { isBareRating, listOwnerFirst, ratingWhen } from "@/features/place/ratingRow";
import { listOfOrigin } from "@/features/share/listOrigin";
import { getListMeta } from "@/features/share/savedLists";
import { PlaceBottomBar } from "@/features/place/PlaceBottomBar";
import { MyRatingMenu } from "@/features/rating/MyRatingMenu";
import { PlaceHeaderMap } from "@/features/place/PlaceHeaderMap";
import { getMenu } from "@/features/place/menu";
import { getOpenHours } from "@/features/place/hours";
import { HoursRow } from "@/features/place/HoursRow";
import { openStatus } from "@/domain/openHours";
import { connection } from "next/server";
import { MenuSection } from "@/features/place/MenuSection";
import { getSavedPlace } from "@/features/rating/rating";
import { effectiveNote } from "@/features/rating/noteAudience";
import type { MediaRef } from "@/features/social/social";
import { dateLabel } from "@/features/social/RatingCard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MetaLine } from "@/components/ui/MetaLine";
import { MapAppLink } from "@/components/ui/MapAppLink";
import { RouteButton } from "@/features/place/RouteButton";
import { ShareButton } from "@/components/ui/ShareButton";
import { sharePath } from "@/features/share/shareLinks";
import { seedAvatarLooks } from "@/features/growth/avatarSeed";

// 공유 링크 미리보기 · 탭 제목 — 가게 이름 · 동네 · 업종만 (평가 · 사진은 싣지 않는다, 115)
export async function generateMetadata({ params }: PageProps<"/p/[placeId]">): Promise<Metadata> {
  const { placeId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(placeId)) return { title: "장소" };
  const place = await getPlace(createSupabaseAnonClient(), placeId).catch(() => null);
  if (!place) return { title: "장소" };
  const description = `${[regionOf(place.address), CUISINE_LABEL[place.cuisine]].filter(Boolean).join(" ")}, 아는 사람이 몇 숟가락 줬는지 먹킷에서 봐요`;
  return { title: place.name, description, openGraph: { title: place.name, description, siteName: "먹킷", type: "website", locale: "ko_KR" } };
}

export default function PlacePage({ params, searchParams }: PageProps<"/p/[placeId]">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <Suspense fallback={<div className="h-[200px] bg-map-land" />}>
        <PlaceDetail params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// 거른 결과가 없을 때 — 칩마다
// 필터에 맞는 평가가 없을 때 — 조건 묶음과 상관없이 한 문구 · 사진 체크까지 모두 풂 (170)
function FilterEmpty({ href, total }: { href: string; total: number }) {
  return (
    <div className="flex flex-col items-center gap-2 py-9 text-center">
      <p className="text-body font-bold">조건에 맞는 평가가 없어요</p>
      <p className="text-meta text-muted">필터를 풀면 평가 {total}개를 볼 수 있어요</p>
      <Link href={href} replace scroll={false} className="mt-1.5 flex h-10 items-center rounded-full border border-line-strong px-4 text-meta font-semibold text-ink">
        필터 초기화
      </Link>
    </div>
  );
}

function dot(d: string | null): string {
  return d ? `${dateLabel(d)} 방문` : "";
}

function MediaStrip({ media }: { media: MediaRef[] }) {
  if (media.length === 0) return null;
  return (
    <div className="relative -mx-5 flex gap-1.5 overflow-x-auto px-5">
      {media.map((m, i) =>
        m.kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element -- 서명 주소라 next/image 최적화를 쓰지 않는다
          <img key={i} src={m.thumb ?? m.url} alt="" loading="lazy" decoding="async" className="size-28 shrink-0 rounded-btn-m object-cover" />
        ) : (
          <video key={i} src={m.url} controls playsInline preload="metadata" className="size-28 shrink-0 rounded-btn-m bg-black object-cover" />
        ),
      )}
    </div>
  );
}

// 이름 옆 꼬리표 — 리스트 주인 › 팔로잉 › 취향 일치(프로필과 같은 값)
function RaterTag({ r, listOwner }: { r: OtherRating; listOwner: boolean }) {
  if (listOwner || r.followed)
    return <span className="flex h-[18px] shrink-0 items-center rounded-[4px] border border-line-strong px-[5px] text-caption font-semibold text-ink-2">{listOwner ? "리스트 주인" : "팔로잉"}</span>;
  if (r.tasteSimilarity === null) return null;
  return <span className="flex h-[18px] shrink-0 items-center rounded-[4px] bg-brand-soft px-[5px] text-caption font-semibold text-brand">취향 일치 {Math.round(r.tasteSimilarity * 100)}%</span>;
}

function OtherRow({ r, placeId, reaction, anon = false, listOwner = false }: { r: OtherRating; placeId: string; reaction: Reaction | null; anon?: boolean; listOwner?: boolean }) {
  const sponsored = r.sponsored && <span className="rounded border border-line-strong px-1.5 text-caption text-muted">협찬</span>;
  if (isBareRating(r, reaction))
    return (
      <div className="flex min-h-12 items-center gap-2.5 border-b border-line py-1.5">
        <Link href={`/u/${r.userId}`} className="flex min-w-0 flex-1 items-center gap-2.5">
          <Avatar name={r.nickname} size={28} userId={r.userId} />
          <span className="truncate text-body font-semibold">{r.nickname}</span>
          {/* 한 줄 줄은 이름이 먼저 — 꼬리표는 리스트 주인만 */}
          {listOwner && <RaterTag r={r} listOwner />}
          <span className="ml-auto shrink-0 text-meta text-muted">{ratingWhen(r)}</span>
        </Link>
        {sponsored}
        <TierBadge tier={r.tier} />
        {!anon && <SafetyMenu userId={r.userId} nickname={r.nickname} placeId={placeId} />}
      </div>
    );
  return (
    <div className="flex flex-col gap-2 border-b border-line pt-3 pb-1">
      <div className="flex items-center gap-2.5">
        <Link href={`/u/${r.userId}`} className="flex min-w-0 flex-1 items-center gap-2.5">
          <Avatar name={r.nickname} size={40} userId={r.userId} />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-body font-bold">{r.nickname}</span>
              <RaterTag r={r} listOwner={listOwner} />
            </span>
            <MetaLine items={[`평가 ${r.ratedCount}곳`, ratingWhen(r)]} />
          </span>
        </Link>
        {sponsored}
        <TierBadge tier={r.tier} />
        {!anon && <SafetyMenu userId={r.userId} nickname={r.nickname} placeId={placeId} />}
      </div>
      {r.review && <p className="text-body leading-normal text-ink-2">{r.review}</p>}
      {(r.note || r.alias) && <Memo text={r.note} alias={r.alias} source={r.noteSource} />}
      <AteMenus menus={r.menus} />
      <Companions people={r.companions} />
      <MediaStrip media={r.media} />
      {reaction && <ReactionBar ownerId={r.userId} placeId={placeId} reaction={reaction} mine={false} />}
    </div>
  );
}

// 세션을 읽는 부분만 요청 시점에 그린다
async function PlaceDetail({ params, searchParams }: { params: Promise<{ placeId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ placeId }, query] = await Promise.all([params, searchParams]);
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  // 로그인 안 했으면 보기만 — 전체 공개 평가 · 사진만 오고(place_ratings · 저장소 정책), 저장 · 평가는 로그인 시트 (117)
  const me = data?.claims?.sub ?? null;
  if (!/^[0-9a-f-]{36}$/.test(placeId)) notFound();
  const intent = me ? placeIntent(query.intent) : null;
  // 필터 — 비회원은 팔로우 · 취향 일치를 계산할 수 없어 사진만
  const filters = ratingFilters(query.f).filter((f) => me || f === "media");
  // 리스트에서 연 때(?from=l:<리스트>) — 그 리스트 주인 평가를 맨 위에 꼬리표와 함께
  const fromList = listOfOrigin(query.from);
  const from = fromList ? `l:${fromList}` : null;
  // 장소 id 만 있으면 되는 조회는 한 번에 — 차례로 기다리지 않게
  const [place, mine, myMedia, { ratings: rated, total, counts }, lists, myVisits, covers, listed, listMeta] = await Promise.all([
    getPlace(supabase, placeId),
    me ? getSavedPlace(supabase, me, placeId) : null,
    me ? getMyMedia(supabase, me, placeId) : [],
    getOtherRatings(supabase, placeId, filters),
    me ? getMyLists(supabase, me) : [],
    me ? getMyVisits(supabase, placeId) : [],
    getPlaceCovers(supabase, [placeId]),
    me ? supabase.from("list_items").select("list_id, lists!inner(owner_id)").eq("place_id", placeId).eq("lists.owner_id", me) : { data: [] },
    fromList ? getListMeta(supabase, fromList).catch(() => null) : null,
  ]);
  const listOwnerId = listMeta?.ownerId ?? null;
  const others = listOwnerFirst(rated, listOwnerId);
  if (!place) notFound();
  // 담기 시트에 '담김' 표시 — 내 리스트 것만
  const inLists = (listed.data ?? []).map((r) => r.list_id as string);
  const myRated = Boolean(mine && ["three", "two", "one", "notRecommended"].includes(mine.tier));
  // 전체 공개로 평가했는데 새 계정이라 가게 화면엔 아직 팔로워에게만 — 본인에게만 알림 (팔로워 공개 · 비공개는 조건과 무관)
  const standing = myRated && mine?.visibility === "public" ? await getMyRaterStanding(supabase) : null;
  // 평가한 사람들의 프로필 원도 서버에서 캐릭터로 (154, 3차 QA T13)
  const [reactions, looks] = await Promise.all([
    me ? getReactions(supabase, [...others.map((o) => ({ ownerId: o.userId, placeId })), ...(myRated ? [{ ownerId: me, placeId }] : [])]) : new Map<string, Reaction>(),
    seedAvatarLooks(others.map((o) => o.userId)),
  ]);
  const reactionOf = (owner: string) => reactions.get(reactionKey(owner, placeId)) ?? null;
  const seen = new Set<string>();
  const myCompanions = myVisits
    .flatMap((v) => v.members.filter((m) => m.status === "accepted"))
    .flatMap((m) => {
      const key = m.userId ?? `g:${m.nickname}`;
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ id: key, nickname: m.nickname, guest: m.guest }];
    });
  const links = sourceLinks(place);
  const kakaoSource = place.sources.find((s) => s.source === "kakao" && !s.sourcePlaceId.startsWith("N"));

  return (
    <AvatarLooksProvider looks={looks}>
      <PlaceHeaderMap id={place.id} name={place.name} lat={place.lat} lng={place.lng} tier={mine?.tier ?? "unrated"} cover={covers.get(place.id) ?? null} />

      <section className="flex flex-col gap-1 border-b-8 border-surface px-5 pt-4 pb-5">
        <MetaLine items={[CUISINE_LABEL[place.cuisine], place.categoryName].filter((v, i, a) => v && v !== "음식점" && a.indexOf(v) === i)} />
        <h1 className="text-title font-bold tracking-tight">{place.name}</h1>
        <span className="text-body text-ink-2">{place.address}</span>
        {!place.available && <span className="text-meta text-danger">지도에 정보가 없어요. 폐업했을 수 있어요.</span>}
        {/* 영업시간은 카카오에 묻느라 늦을 수 있어 따로 (143) */}
        {place.available && (
          <Suspense fallback={null}>
            <PlaceHours name={place.name} lat={place.lat} lng={place.lng} kakaoPlaceId={kakaoSource?.sourcePlaceId ?? null} />
          </Suspense>
        )}
        {/* 버튼 줄 A안 (116, 사용자 '길찾기를 공유로 오해') — 아이콘 아래 글자 세 칸, 길찾기만 검정 · 지도 앱 로고는 따로 한 줄 */}
        <div className="grid grid-cols-3 gap-2 pt-4">
          <RouteButton links={links.directions} label="길찾기" className="flex h-16 flex-col items-center justify-center gap-1 rounded-[14px] bg-ink text-meta font-semibold text-white">
            {/* 위치 화살표 — 공유 화살표(상자 위)와 모양이 겹치지 않게 */}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 11l16-7-7 16-2-7z" />
            </svg>
            길찾기
          </RouteButton>
          {/* 이 가게를 기준으로 근처 추천(1차 뒤 2차 · 이 동네 다른 곳) (78-2) */}
          <Link
            href={`/eat?at=${place.lat.toFixed(5)},${place.lng.toFixed(5)}&label=${encodeURIComponent(place.name)}`}
            className="flex h-16 flex-col items-center justify-center gap-1 rounded-[14px] bg-surface text-meta font-semibold text-ink"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
              <circle cx="12" cy="10" r="2.3" />
            </svg>
            주변 맛집
          </Link>
          <ShareButton variant="tile" path={sharePath.place(place.id)} title={place.name} />
        </div>
        {/* 그 앱에서 보기 — 길찾기와 섞이지 않게 글자 한 줄로 내림 · 누르는 칸은 44px, 원은 작게 */}
        <div className="mt-2 flex items-center justify-between">
          <span className="text-meta text-muted">다른 지도 앱으로 보기</span>
          <div className="-mr-1.5 flex items-center">
            <MapAppLink link={links.naver} label="네이버 지도에서 보기" className="flex size-11 items-center justify-center">
              <span className="flex size-8 items-center justify-center rounded-full bg-[#03C75A]"><NaverN size={11} /></span>
            </MapAppLink>
            <MapAppLink link={links.kakao} label="카카오맵에서 보기" className="flex size-11 items-center justify-center">
              <span className="flex size-8 items-center justify-center rounded-full bg-[#FEE500]"><KakaoSymbol size={15} /></span>
            </MapAppLink>
            <MapAppLink link={links.google} label="구글 지도에서 보기" className="flex size-11 items-center justify-center">
              <span className="flex size-8 items-center justify-center rounded-full border border-line bg-white"><GoogleG size={15} /></span>
            </MapAppLink>
          </div>
        </div>
      </section>

      {/* 메뉴는 카카오(없으면 네이버)에 묻느라 늦을 수 있어 따로 — 나머지 화면을 막지 않는다 */}
      <Suspense fallback={null}>
        <PlaceMenu name={place.name} lat={place.lat} lng={place.lng} kakaoPlaceId={kakaoSource?.sourcePlaceId ?? null} naverPlaceId={place.sources.find((s) => s.source === "naver")?.sourcePlaceId ?? null} />
      </Suspense>

      {me && (
      <section className="flex flex-col gap-2 border-b-8 border-surface px-5 pt-4 pb-5">
        <div className="flex items-center justify-between">
          <h2 className="text-section font-bold">내 평가</h2>
          {mine && ["three", "two", "one", "notRecommended"].includes(mine.tier) && <MyRatingMenu placeId={place.id} three={mine.tier === "three"} />}
        </div>
        {mine && ["three", "two", "one", "notRecommended"].includes(mine.tier) ? (
          <div className="flex flex-col gap-2.5 rounded-[16px] bg-surface p-4">
            {/* 좁은 폭에서 '곳' · '위' · '방문'이 한 글자씩 떨어지지 않게 항목 단위로 줄을 넘긴다 */}
            <div className="flex flex-wrap items-center gap-x-2">
              <TierBadge tier={mine.tier} />
              <span className="text-meta font-medium whitespace-nowrap text-ink-2">{TIER_MEANING[mine.tier]}</span>
              {mine.tier === "three" && (
                <Link href="/rank" className="inline-flex min-h-11 items-center text-meta font-semibold whitespace-nowrap text-ink underline underline-offset-[3px]">
                  {mine.rank ? `3숟가락 중 ${mine.rank}위` : "순위 정하기"}
                </Link>
              )}
              {mine.visitedOn && <span className="ml-auto text-meta whitespace-nowrap text-subtle">{dot(mine.visitedOn)}</span>}
            </div>
            {mine.review && <p className="text-body leading-relaxed">{mine.review}</p>}
            <AteMenus menus={mine.menus} />
            <Companions people={myCompanions} />
            <MediaStrip media={myMedia} />
            {(mine.note || mine.alias) && <Memo tone="white" text={mine.note} alias={mine.alias} source={mine.noteSource} audience={effectiveNote(mine.visibility, mine.noteVisibility)} />}
            {reactionOf(me!) && <ReactionBar ownerId={me!} placeId={place.id} reaction={reactionOf(me!)!} mine />}
            {standing?.isNew && (
              <div className="flex flex-col gap-1">
                <span className="flex items-center gap-1.5 text-meta text-ink-2">
                  <EyeIcon off={false} />
                  지금은 팔로워에게만 보여요
                </span>
                <span className="text-caption leading-normal text-muted">평가 5곳을 채우고 가입 7일이 지나면 가게 화면에서도 누구나 봐요. 지금 {standing.rated}곳</span>
              </div>
            )}
          </div>
        ) : mine ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <TierBadge tier={mine.tier} />
            </div>
            {(mine.note || mine.alias) && <Memo text={mine.note} alias={mine.alias} source={mine.noteSource} audience="private" />}
          </div>
        ) : (
          <p className="text-meta text-muted">아직 저장하지 않은 곳이에요</p>
        )}
      </section>
      )}

      {me ? (
        <section className="flex flex-1 flex-col px-5 pt-4 pb-4">
          {total === 0 ? (
            <>
              <h2 className="text-section font-bold">평가</h2>
              <p className="py-3 text-meta text-muted">아직 평가가 없어요</p>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-section font-bold">평가 {total}</h2>
                <span className="text-meta text-muted">최근 평가한 순</span>
              </div>
              <RatingTools placeId={place.id} filters={filters} from={from} counts={counts} signedIn />
              {others.length === 0 && <FilterEmpty href={ratingFilterHref(place.id, [], from)} total={total} />}
              {others.map((r) => (
                <OtherRow key={r.userId} r={r} placeId={place.id} reaction={reactionOf(r.userId)} listOwner={r.userId === listOwnerId} />
              ))}
            </>
          )}
        </section>
      ) : (
        // 로그인 안 한 사람 — 전체 공개 평가만 최근순 한 묶음 · 팔로잉 평가는 막지 않고 알려만 준다
        <section className="flex flex-1 flex-col px-5 pt-4 pb-4">
          <h2 className="text-section font-bold">평가</h2>
          {total > 0 && <RatingTools placeId={place.id} filters={filters} from={from} counts={counts} signedIn={false} />}
          {total === 0 && <p className="py-3 text-meta text-muted">아직 전체 공개된 평가가 없어요</p>}
          {total > 0 && others.length === 0 && <FilterEmpty href={ratingFilterHref(place.id, [], from)} total={total} />}
          {others.map((r) => (
            <OtherRow key={r.userId} r={r} placeId={place.id} reaction={null} anon listOwner={r.userId === listOwnerId} />
          ))}
          <p className="pt-4 text-meta text-muted">로그인하고 팔로우한 사람의 평가도 확인하세요</p>
        </section>
      )}

      {me ? (
        <PlaceBottomBar placeId={place.id} saved={Boolean(mine)} rated={myRated} lists={lists.map((l) => ({ id: l.id, name: l.name }))} inLists={inLists} intent={intent} />
      ) : (
        <PublicPlaceBar placeId={place.id} />
      )}
    </AvatarLooksProvider>
  );
}

async function PlaceMenu(target: { name: string; lat: number; lng: number; kakaoPlaceId: string | null; naverPlaceId: string | null }) {
  const menu = await getMenu(target).catch(() => null);
  return menu ? <MenuSection menu={menu} /> : null;
}

async function PlaceHours(target: { name: string; lat: number; lng: number; kakaoPlaceId: string | null }) {
  const hours = await getOpenHours(target).catch(() => null);
  if (!hours) return null;
  // 지금 상태는 요청 때마다 — 캐시한 7일 표에서 계산
  await connection();
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 3600_000);
  return <HoursRow status={openStatus(hours.days, now)} days={hours.days} weekly={hours.weekly} offInfo={hours.offInfo} url={hours.url} today={{ month: kst.getUTCMonth() + 1, day: kst.getUTCDate() }} />;
}
