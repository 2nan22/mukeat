import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/ui/Avatar";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { autoMeetupTitle, PURPOSE_LABEL } from "@/domain/meetup";
import { MeetupTitle } from "@/features/meetup/MeetupTitle";
import { MeetupTime } from "@/features/meetup/MeetupTime";
import { meetWhen } from "@/domain/meetTime";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { CloseMeetup } from "@/features/meetup/CloseMeetup";
import { InviteAnswer } from "@/features/meetup/InviteAnswer";
import { getMeetPoint, getMeetupStatus, getMyPoints, getMyPref, getPointTimes, planAroundMeet, planMeetup, type MeetupMember } from "@/features/meetup/meetup";
import { regionOf } from "@/domain/region";
import { refreshMeetupTransit } from "@/features/meetup/transit";
import { after } from "next/server";
import { MeetupRefresher } from "@/features/meetup/MeetupRefresher";
import { MeetupResults } from "@/features/meetup/MeetupResults";
import { MeetPointCard } from "@/features/meetup/MeetPointCard";
import { metersBetween } from "@/domain/listSort";
import { CourseCard } from "@/features/meetup/CourseCard";
import { getCourse } from "@/features/meetup/course";
import { refreshCourseRoute } from "@/features/meetup/courseRoute";
import { PointEditor } from "@/features/meetup/PointEditor";
import { PushToggle } from "@/features/push/PushToggle";
import { TierBadge } from "@/components/ui/TierBadge";
import { tierFromDb } from "@/domain/tier";
import { getMeetupVisits, visitPeople, type MeetupVisit } from "@/features/visit/visit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "약속" };

// 사람마다 상태 (67) — 출발지 넣음 · 출발지 전 · 수락 기다리는 중 (위치 값은 보이지 않음)
// done: 끝난 약속은 출발지 상태 없이 이름만 (97 R17)
// 약속 뒤 '다녀온 곳' (114, 시안 6) — 기록이 있으면 가게마다 평가하기, 없으면 기록하기 한 줄 · 고치기는 방문 기록 화면
function DoneVisits({ meetupId, visits, hasCourse }: { meetupId: string; visits: MeetupVisit[]; hasCourse: boolean }) {
  const href = `/meet/${meetupId}/visit`;
  if (visits.length === 0) {
    return (
      <Link href={href} className="flex min-h-14 items-center justify-between gap-3 rounded-[16px] border border-line-strong px-4 py-3">
        <span className="flex flex-col gap-0.5">
          <span className="text-body font-semibold">다녀온 곳 기록하기</span>
          <span className="text-meta text-muted">{hasCourse ? "코스대로 미리 채워 둘게요" : "1차, 2차 가게와 함께한 사람을 남겨요"}</span>
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted" aria-hidden="true">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </Link>
    );
  }
  const back = encodeURIComponent(`/meet/${meetupId}`);
  return (
    <section className="flex flex-col gap-1 rounded-[16px] bg-surface px-4 pb-2 pt-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[15px] font-bold tracking-[-0.015em]">다녀온 곳</h3>
        <Link href={href} className="-mr-2 flex h-11 items-center px-2 text-meta font-semibold text-ink">고치기</Link>
      </div>
      <ol className="flex flex-col">
        {visits.map((v, i) => {
          const rated = v.myTier && RATED_TIERS.includes(v.myTier);
          const people = visitPeople(v);
          return (
            <li key={v.visitId} className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-caption font-bold text-white">{i + 1}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <Link href={`/p/${v.placeId}`} className="truncate text-body font-semibold">{v.placeName}</Link>
                <span className="truncate text-meta text-muted">{people.names}</span>
              </span>
              {rated ? (
                <TierBadge tier={tierFromDb(v.myTier!)} />
              ) : (
                <Link href={`/rate/${v.placeId}?next=${back}${v.isCreator ? `&visit=${v.visitId}` : ""}`} className="flex h-9 shrink-0 items-center rounded-full bg-ink px-3.5 text-meta font-semibold text-white">
                  평가하기
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const RATED_TIERS = ["three", "two", "one", "not_recommended"];

function Members({ members, invitees, done = false }: { members: MeetupMember[]; invitees: { id: string; nickname: string }[]; done?: boolean }) {
  const ready = members.filter((m) => m.ready).length;
  const allReady = done || (invitees.length === 0 && ready === members.length);
  return (
    <section className="flex flex-col gap-1">
      {!allReady && (
        <div className="flex items-baseline justify-between">
          <h3 className="text-[16px] font-bold tracking-[-0.01em]">함께하는 사람</h3>
          <span className="text-meta text-muted">출발지 넣은 사람 {ready}명</span>
        </div>
      )}
      {/* 모두 출발지를 넣었으면 한 줄로 접는다 — 새로 알려 줄 게 없어서 (79 디자인 검토) */}
      {allReady ? (
        <details className="group">
          <summary className="flex h-11 cursor-pointer list-none items-center gap-2">
            <span className="flex -space-x-2">
              {members.slice(0, 4).map((m) => (
                <span key={m.id} className="rounded-full ring-2 ring-white">
                  <Avatar name={m.nickname} size={24} userId={m.id} />
                </span>
              ))}
            </span>
            <span className="flex-1 text-meta text-ink-2">{done ? `${members.length}명이 함께했어요` : `${members.length}명 모두 출발지를 넣었어요`}</span>
            <span className="text-meta text-muted group-open:hidden">보기</span>
          </summary>
        <ul className="flex flex-col">
          {members.map((m) => (
            <li key={m.id} className="flex min-h-12 items-center gap-3 border-b border-line last:border-b-0">
              <Avatar name={m.nickname} size={32} userId={m.id} />
              <span className="flex-1 truncate text-body">{m.isMe ? `${m.nickname} (나)` : m.nickname}</span>
              {!done && <span className={`shrink-0 text-meta ${m.ready ? "font-semibold text-[#1f7a4d]" : "text-muted"}`}>{m.ready ? "출발지 넣음" : "출발지 아직"}</span>}
            </li>
          ))}
          {invitees.map((i) => (
            <li key={i.id} className="flex min-h-12 items-center gap-3 border-b border-line last:border-b-0">
              <Avatar name={i.nickname} size={32} userId={i.id} />
              <span className="flex-1 truncate text-body text-ink-2">{i.nickname}</span>
              <span className="shrink-0 text-meta text-muted">수락 기다리는 중</span>
            </li>
          ))}
        </ul>
        </details>
      ) : (
        <ul className="flex flex-col">
          {members.map((m) => (
            <li key={m.id} className="flex min-h-12 items-center gap-3 border-b border-line last:border-b-0">
              <Avatar name={m.nickname} size={32} userId={m.id} />
              <span className="flex-1 truncate text-body">{m.isMe ? `${m.nickname} (나)` : m.nickname}</span>
              {!done && <span className={`shrink-0 text-meta ${m.ready ? "font-semibold text-[#1f7a4d]" : "text-muted"}`}>{m.ready ? "출발지 넣음" : "출발지 아직"}</span>}
            </li>
          ))}
          {invitees.map((i) => (
            <li key={i.id} className="flex min-h-12 items-center gap-3 border-b border-line last:border-b-0">
              <Avatar name={i.nickname} size={32} userId={i.id} />
              <span className="flex-1 truncate text-body text-ink-2">{i.nickname}</span>
              <span className="shrink-0 text-meta text-muted">수락 기다리는 중</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function MeetPage({ params }: PageProps<"/meet/[meetupId]">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <AppHeader kind="back" fallback="/meet" title="약속" />
      <Suspense fallback={<ListSkeleton />}>
        <Meet params={params} />
      </Suspense>
    </main>
  );
}

async function Meet({ params }: { params: Promise<{ meetupId: string }> }) {
  const { meetupId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(meetupId)) notFound();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  const status = await getMeetupStatus(supabase, meetupId);
  // 취소돼 지워졌거나 나간 약속 — 예전 알림 · 푸시 링크로 들어와도 빈 404 대신 (90-2)
  if (!status) {
    return (
      <section className="flex flex-col gap-2 px-5 pt-6 pb-10">
        <h2 className="text-title font-bold tracking-[-0.02em]">열 수 없는 약속이에요</h2>
        <p className="text-body leading-relaxed text-ink-2">취소됐거나 내가 나간 약속이에요.</p>
        <Link href="/meet" className="flex h-11 items-center self-start text-meta font-semibold text-ink underline underline-offset-[3px]">
          약속 목록 보기
        </Link>
      </section>
    );
  }
  const purpose = PURPOSE_LABEL[status.purpose];

  if (!status.isMember && status.isInvitee) {
    return (
      <div className="flex flex-col gap-6 px-5 pb-10">
        <InviteAnswer meetupId={status.id} title={status.title} hostNickname={status.hostNickname} purposeLabel={purpose} when={meetWhen(status.startsAt, status.endsAt)} />
      </div>
    );
  }

  const readyCount = status.members.filter((m) => m.ready).length;
  const others = status.members.filter((m) => !m.isMe);
  const ready = status.meReady && readyCount >= 2;
  // 끝난 약속은 1 · 2단계를 접고 다녀온 곳이 주인공 (114) — 동네 계산 · 시간은 하지 않는다
  const open = status.status === "open";
  // 상태를 본 뒤 나머지는 한 번에 — 차례로 5 ~ 6단 기다리던 것 · 취향 기준은 한 번만 읽는다 (97 R32)
  const prefOf = getMyPref(supabase, me);
  const [points, h, pref, ranked, course, meet, visits] = await Promise.all([
    getMyPoints(supabase, meetupId),
    headers(),
    prefOf,
    ready && open ? planMeetup(supabase, status, prefOf) : Promise.resolve([]),
    getCourse(supabase, meetupId),
    getMeetPoint(supabase, meetupId),
    open ? Promise.resolve([] as MeetupVisit[]) : getMeetupVisits(supabase, me, meetupId),
  ]);
  const label = (k: "origin" | "return") => points.find((p) => p.kind === k)?.label ?? null;
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const meetFar = ready && meet && ranked.length > 0 && ranked.every((a) => metersBetween(meet, a) > 1500);
  // 만날 곳 근처 계획은 한 번만 — 출발지가 모이기 전(91)이거나, 모인 뒤에도 만날 곳이 추천 지역들과 멀 때(91 검토)
  const aroundMeet = meet && ((!ready && status.status === "open") || meetFar) ? await planAroundMeet(supabase, status, meet, pref) : null;
  // 멀 때(1.5km 넘게)는 그 동네를 첫 칩으로 남긴다
  const plans = aroundMeet ? (meetFar ? [aroundMeet, ...ranked] : [aroundMeet]) : ranked;
  // 아직 안 잰 대중교통 구간만 화면을 그린 뒤 잰다 — 하루 상한 안에서 (86)
  if (ready && status.status === "open" && plans.some((p) => p.people.some((x) => !x.exact))) after(() => refreshMeetupTransit(meetupId, plans.map((p) => p.name)).catch(() => 0));
  // 코스가 있으면 시간은 코스 만날 곳(없으면 1차 가게) 기준 (113) — 안 잰 구간은 그린 뒤 잰다
  const coursePoint = course.stops.length > 0 ? (meet ?? course.stops[0]) : null;
  const courseTimes = ready && open && coursePoint ? await getPointTimes(supabase, meetupId, coursePoint) : null;
  if (courseTimes && status.status === "open" && courseTimes.people.some((x) => !x.exact)) after(() => refreshMeetupTransit(meetupId, [], { lat: coursePoint!.lat, lng: coursePoint!.lng }).catch(() => 0));
  const courseWhere = coursePoint ? (meet ? (meet.area ?? meet.label) : (regionOf(course.stops[0].address) ?? course.stops[0].name)) : null;
  // 코스 길을 아직 못 받았거나 옛것이면(만날 곳을 바꿈 · 실패 뒤) 화면을 그린 뒤 받는다
  if (status.status === "open" && course.stale) after(() => refreshCourseRoute(meetupId).catch(() => false));
  const title = autoMeetupTitle(purpose, others.map((o) => o.nickname));
  // 친구 초대는 약속에 들어간 사람 누구나 (사용자 결정 2026-11-29)
  const canInvite = status.isMember && status.status === "open" && status.members.length < status.maxMembers;

  const editors = (
    <>
      <PointEditor meetupId={status.id} kind="origin" current={label("origin")} />
      <PointEditor meetupId={status.id} kind="return" current={label("return")} />
    </>
  );
  // 친구 초대는 따로 화면 — 만든 직후와 같은 화면 (67)
  const invite = canInvite && (
    <Link href={`/meet/${status.id}/invite`} className="flex min-h-12 items-center justify-between rounded-[12px] border border-line px-4 text-body">
      친구 더 초대하기
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted" aria-hidden="true">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </Link>
  );

  // 내 위치 — 출발 · 귀가 한 줄씩(한 줄에 둘이면 귀가가 잘림, 83) · 시간 카드 '귀가지 넣기'가 id 로 펼친다
  const myPoints = (
    <details id="my-points" className="group scroll-mt-20 rounded-[16px] bg-surface">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-3 text-meta">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="text-caption text-muted">내 위치</span>
          <dl className="grid min-w-0 grid-cols-[auto_1fr] gap-x-3 gap-y-1 group-open:hidden">
            <dt className="text-muted">출발</dt>
            <dd className="truncate text-ink-2">{label("origin") ?? <span className="text-subtle">안 넣었어요</span>}</dd>
            <dt className="text-muted">귀가</dt>
            <dd className="truncate text-ink-2">{label("return") ?? <span className="text-subtle">안 넣었어요</span>}</dd>
          </dl>
        </span>
        <span className="flex h-11 shrink-0 items-center font-semibold text-ink group-open:hidden">바꾸기</span>
      </summary>
      <div className="flex flex-col gap-2 px-2 pb-2">{editors}</div>
    </details>
  );

  return (
    // 추천이 나오면 아래에 제안하기가 고정되니 그만큼 비운다 (79)
    <div className={`flex flex-col gap-7 px-5 ${plans.length > 0 ? "pb-[calc(6rem+env(safe-area-inset-bottom))]" : "pb-10"}`}>
      <MeetupRefresher waiting={!ready && status.status === "open"} every={aroundMeet ? 45_000 : 15_000} />
      <section className="flex flex-col gap-1">
        <MeetupTitle meetupId={status.id} title={status.title} fallback={title} editable={status.isMember} />
        <MeetupTime meetupId={status.id} startsAt={status.startsAt} endsAt={status.endsAt} editable={status.isMember && status.status === "open"} />
        {open && others.length === 0 && status.invitees.length === 0 && <span className="text-meta text-muted">함께할 분을 기다리는 중이에요</span>}
      </section>

      {!open && <DoneVisits meetupId={status.id} visits={visits} hasCourse={course.stops.length > 0} />}

      {(status.members.length > 1 || status.invitees.length > 0) && <Members members={status.members} invitees={status.invitees} done={status.status !== "open"} />}
      {/* 친구 초대는 함께하는 사람 바로 아래 — 맨 아래에 있어 못 찾았다 (사용자 피드백 2026-11-29) */}
      {invite}

      {/* 함께 정한 코스 — 추천이 나오기 전 · 끝난 약속은 여기, 추천이 있으면 결과 안 지도 위 (84 · 89) */}
      {status.isMember && open && !(plans.length > 0) && <CourseCard meetupId={status.id} course={course} editable meet={meet} />}
      {/* 끝난 약속의 코스는 접은 줄로 — 계획이었던 곳 (114) */}
      {status.isMember && !open && course.stops.length > 0 && (
        <details className="group flex flex-col">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-[16px] border border-line px-4 text-body">
            코스였던 곳 보기
            <span className="flex items-center gap-1.5 text-meta text-muted">
              {course.stops.length}곳
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="transition-transform group-open:rotate-180" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </span>
          </summary>
          <div className="pt-2">
            <CourseCard meetupId={status.id} course={course} editable={false} meet={meet} />
          </div>
        </details>
      )}

      {!open ? null : ready ? (
        <>
          <MeetupResults
            plans={plans}
            meetupUrl={`${origin}/meet/${status.id}`}
            waitingCount={status.members.length - readyCount}
            endsAt={status.endsAt}
            meetupId={status.id}
            course={course}
            meet={meet}
            before={plans.length > 0 ? myPoints : null}
            editable={status.status === "open"}
            courseTimes={courseTimes}
            courseWhere={courseWhere}
          />
          {plans.length === 0 && myPoints}
        </>
      ) : (
        <>
          {status.status !== "open" ? null : status.meReady ? (
            myPoints
          ) : (
            // 출발지는 각자 넣는다 (67, 위밋플레이스) — 내 할 일을 가장 눈에 띄게
            <section className="flex flex-col gap-2 rounded-[16px] border border-line-strong p-4">
              <span className="flex flex-col gap-0.5">
                <h3 className="text-[16px] font-bold">내 출발지 넣기</h3>
                <span className="text-meta text-ink-2">동네 정도로만 저장하고, 다른 분에게는 보이지 않아요</span>
              </span>
              {editors}
            </section>
          )}
          {status.status === "open" && <section className="flex flex-col gap-0.5 rounded-[16px] border border-line p-4">
            <h3 className="text-body font-bold">추천 지역</h3>
            <span className="text-meta leading-normal text-muted">
              {status.meReady ? (readyCount < 2 ? "다른 분이 출발지를 넣으면 모두 오가기 편한 곳 3곳이 나와요" : "") : readyCount >= 1 ? `${readyCount}명이 출발지를 넣었어요. 내 출발지만 넣으면 나와요` : "2명 이상 출발지를 넣으면 모두 오가기 편한 곳 3곳이 나와요"}
            </span>
          </section>}
          {/* 만날 곳 — 출발지 없이도 정할 수 있음. 정하면 근처 가게로 코스를 담는다 (91) */}
          {status.status === "open" &&
            (aroundMeet ? (
              <MeetupResults
                plans={plans}
                meetupUrl={`${origin}/meet/${status.id}`}
                waitingCount={0}
                endsAt={status.endsAt}
                meetupId={status.id}
                course={course}
                meet={meet}
                editable
              />
            ) : (
              <MeetPointCard meetupId={status.id} meet={null} suggested={null} options={[]} />
            ))}
        </>
      )}

      {status.status === "open" && !ready && (status.invitees.length > 0 || others.length > 0 || status.meReady) && <PushToggle variant="strip" />}

      {status.status === "open" && status.isMember && <CloseMeetup meetupId={status.id} canDone={ready || course.stops.length > 0} role={status.isHost ? "host" : "member"} />}
    </div>
  );
}
