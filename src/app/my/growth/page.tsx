import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { Character, CHARACTER_INFO, isCharacterId } from "@/components/growth/Character";
import { CharacterPicker } from "@/features/growth/CharacterPicker";
import { RememberGrowth } from "@/features/growth/RememberGrowth";
import { BRANCH_LABEL, branchOf, growthItems, growthTotal, ITEM_LABEL, levelOf, LIST_MIN_PLACES, nextHint, POINTS } from "@/domain/growth";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { getMyGrowth } from "@/features/growth/growth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import Link from "next/link";

export const metadata = { title: "레벨" };

export default function GrowthPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <AppHeader kind="back" title="레벨" fallback="/my" />
      <main className="flex flex-1 flex-col gap-6 px-5 pb-10">
        <Suspense fallback={<ListSkeleton rows={4} />}>
          <Growth />
        </Suspense>
      </main>
    </div>
  );
}

// 받은 점수 내역 · 점수 받는 법 — 숫자는 domain/growth 의 규칙 그대로
const HOW: [string, string][] = [
  [`${LIST_MIN_PLACES}곳 이상 담은 리스트 만들기`, `+${POINTS.list}점, ${POINTS.listCap}개까지`],
  ["남이 내 리스트를 저장", `+${POINTS.listSave}점, ${POINTS.listSaveCap}번까지`],
  ["첫 가져오기", `+${POINTS.firstImport}점`],
  ["가져온 리스트", `+${POINTS.importList}점, ${POINTS.importListCap}개까지`],
  ["평가", `${POINTS.rating}점, ${POINTS.ratingCap}곳이 넘으면 ${POINTS.ratingAfterCap}점`],
  ["한 줄 평가 10자 이상", `+${POINTS.review}점, ${POINTS.reviewCap}곳까지`],
  ["직접 찍은 사진, 영상", `+${POINTS.media}점, ${POINTS.mediaCap}곳까지`],
  ["처음 평가한 동네", `+${POINTS.area}점`],
  ["처음 먹어 본 메뉴 종류", `+${POINTS.kind}점`],
  ["나만의 맛집 순위 정하기", `+${POINTS.ranked}점, 10위까지`],
  ["받은 좋아요", "+2점, 평가 하나에 20점까지"],
  ["함께 간 사람이 수락", `+${POINTS.visit}점`],
];

async function Growth() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  const [counts, shownRow, profile] = await Promise.all([
    getMyGrowth(supabase),
    supabase.from("growth_public").select("shown").eq("user_id", me).maybeSingle(),
    supabase.from("profiles").select("avatar_url").eq("id", me).maybeSingle(),
  ]);
  const shown = (shownRow.data as { shown: boolean } | null)?.shown ?? true;
  const imageLabel = shown ? "캐릭터" : (profile.data as { avatar_url: string | null } | null)?.avatar_url ? "내 사진" : "이름 글자";
  const total = growthTotal(counts);
  const lv = levelOf(total);
  const branch = branchOf(counts.topKind, lv.stage);
  const id = isCharacterId(counts.character) ? counts.character : null;
  return (
    <>
      <section className="flex flex-col items-center gap-2 pt-4 text-center">
        <RememberGrowth user={me} />
        {id && <Character id={id} stage={lv.stage} branch={branch} size={128} motion celebrate tap />}
        <span className="text-title font-bold">
          {id ? CHARACTER_INFO[id].name : "내 레벨"} <span className="text-ink-2">Lv.{lv.level}</span>
        </span>
        {branch && <span className="text-meta font-semibold text-ink-2">{BRANCH_LABEL[branch]}</span>}
        <span className="text-meta text-muted">{lv.max ? "최고 레벨이에요" : `다음 레벨까지 ${lv.need - lv.into}점`}</span>
        <span className="text-meta text-ink-2">{nextHint(counts, lv)}</span>
      </section>

      <section className="flex flex-col">
        <h2 className="pb-1 text-body font-bold">받은 점수 {total.toLocaleString()}점</h2>
        <ul className="flex flex-col">
          {growthItems(counts)
            .filter((i) => i.points > 0)
            .map((i) => (
              <li key={i.key} className="flex min-h-11 items-center justify-between border-b border-line text-body last:border-b-0">
                <span className="text-ink-2">{ITEM_LABEL[i.key]}</span>
                <span className="font-semibold tabular-nums">{i.points.toLocaleString()}점</span>
              </li>
            ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-body font-bold">{id ? "캐릭터 바꾸기" : "키울 캐릭터 고르기"}</h2>
        <CharacterPicker current={id} stage={lv.stage} />
        {id && <p className="text-caption text-muted">바꿔도 레벨과 점수는 그대로예요.</p>}
        {/* 캐릭터 보이기 스위치 대신 프로필 이미지 고르기 한 곳으로 (148) — 같은 값(growth_public.shown) */}
        <Link href="/my/edit?pick=image" className="mt-2 flex min-h-14 items-center gap-2 border-y border-line text-body">
          <span className="flex flex-1 flex-col gap-0.5">
            <span>프로필 이미지</span>
            <span className="text-meta text-muted">캐릭터를 고르면 다른 사람도 내 캐릭터와 레벨을 봐요</span>
          </span>
          <span className="text-meta text-muted">{imageLabel}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="text-subtle" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      </section>

      <section className="flex flex-col gap-1 rounded-[16px] bg-surface p-4">
        <h2 className="pb-1 text-body font-bold">점수 받는 법</h2>
        {HOW.map(([what, pts]) => (
          <p key={what} className="flex justify-between gap-3 text-meta">
            <span className="text-ink-2">{what}</span>
            <span className="shrink-0 text-ink">{pts}</span>
          </p>
        ))}
        <p className="pt-2 text-caption leading-normal text-muted">협찬 표시 평가와 신고로 가려진 평가는 세지 않아요. 점수 기준이 바뀌어도 그전에 받은 점수 아래로는 내려가지 않아요. 프로필 이미지를 캐릭터로 두면 다른 사람도 내 캐릭터와 레벨을 봐요.</p>
      </section>
    </>
  );
}
