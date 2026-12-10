import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { Character, CHARACTER_INFO, isCharacterId } from "@/components/growth/Character";
import { CharacterPicker } from "@/features/growth/CharacterPicker";
import { RememberGrowth } from "@/features/growth/RememberGrowth";
import {
  BRANCH_LABEL,
  branchOf,
  cappedNotice,
  growthItems,
  growthLine,
  growthTotal,
  isHeld,
  ITEM_LABEL,
  LIST_KEYS,
  levelOf,
  LIST_MIN_PLACES,
  nextHint,
  POINTS,
  RATING_KEYS,
  type GrowthLine,
} from "@/domain/growth";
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
const HOW_LISTS: [string, string][] = [
  [`${LIST_MIN_PLACES}곳 이상 담은 리스트 만들기`, `+${POINTS.list}점, ${POINTS.listCap}개까지`],
  ["남이 내 리스트를 저장", `+${POINTS.listSave}점, ${POINTS.listSaveCap}번까지`],
  ["가져온 리스트", `+${POINTS.importList}점, ${POINTS.importListCap}개까지`],
  ["첫 가져오기", `+${POINTS.firstImport}점`],
];
const HOW_RATINGS: [string, string][] = [
  ["평가", `${POINTS.rating}점, ${POINTS.ratingCap}곳이 넘으면 ${POINTS.ratingAfterCap}점`],
  ["한 줄 평가 10자 이상", `+${POINTS.review}점, ${POINTS.reviewCap}곳까지`],
  ["직접 찍은 사진, 영상", `+${POINTS.media}점, ${POINTS.mediaCap}곳까지`],
  ["처음 평가한 동네", `+${POINTS.area}점, ${POINTS.areaCap}곳까지`],
  ["처음 먹어 본 메뉴 종류", `+${POINTS.kind}점, ${POINTS.kindCap}가지까지`],
  ["나만의 맛집 순위 정하기", `+${POINTS.ranked}점, ${POINTS.rankedCap}위까지`],
  ["받은 좋아요", "+2점, 평가 하나에 20점까지"],
  ["함께 간 사람이 수락", `+${POINTS.visit}점`],
];

// 줄 단위 — 개수 · 상한 글자 (개, 번, 곳, 가지, 위)
const UNIT: Partial<Record<GrowthLine["key"], string>> = {
  list: "개",
  listSave: "번",
  importList: "개",
  rating: "곳",
  review: "곳",
  media: "곳",
  area: "곳",
  kind: "가지",
  ranked: "위",
  visit: "번",
};

// 줄 아래 회색 글 — 지금 몇 개인지와 어디까지 받는지, 다 받았으면 체크와 '다 받았어요'
function lineNote(l: GrowthLine): { text: string; full: boolean } {
  const u = UNIT[l.key] ?? "";
  if (l.key === "firstImport") return l.full ? { text: "받았어요", full: true } : { text: "리스트를 처음 가져오면 받아요", full: false };
  if (l.key === "rating") return { text: `${l.count}곳, ${POINTS.ratingCap}곳이 넘으면 한 곳에 ${POINTS.ratingAfterCap}점`, full: false };
  if (l.key === "likes") return { text: "평가 하나에 20점까지", full: false };
  if (l.key === "floor") return { text: "기준이 바뀌어도 그전 점수 아래로 내려가지 않아요", full: false };
  if (l.cap === null) return { text: `${l.count ?? 0}${u}`, full: false };
  return l.full ? { text: `${l.cap}${u} 다 받았어요`, full: true } : { text: `${l.count}${u}, ${l.cap}${u}까지`, full: false };
}

function Check() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}

function LineRow({ line }: { line: GrowthLine }) {
  const note = lineNote(line);
  return (
    <li className="flex min-h-[58px] items-center justify-between gap-3 border-t border-line py-2">
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[16px]">{ITEM_LABEL[line.key]}</span>
        <span className={`flex items-center gap-1 text-meta ${note.full ? "text-ink-2" : "text-muted"}`}>
          {note.full && <Check />}
          {note.text}
        </span>
      </span>
      <span className="shrink-0 text-[16px] font-bold tabular-nums">{line.points.toLocaleString()}점</span>
    </li>
  );
}

function LineGroup({ title, lines }: { title: string; lines: GrowthLine[] }) {
  const sum = lines.reduce((n, l) => n + l.points, 0);
  return (
    <div className="flex flex-col">
      <h3 className="flex h-10 items-center justify-between text-[15px] font-bold tracking-[-0.015em]">
        {title}
        <span className="tabular-nums">{sum.toLocaleString()}점</span>
      </h3>
      <ul className="flex flex-col">
        {lines.map((l) => (
          <LineRow key={l.key} line={l} />
        ))}
      </ul>
    </div>
  );
}

function HowGroup({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <>
      <h3 className="pt-2 pb-1 text-meta font-bold">{title}</h3>
      {rows.map(([what, pts]) => (
        <p key={what} className="flex justify-between gap-3 text-meta">
          <span className="text-ink-2">{what}</span>
          <span className="shrink-0 text-ink">{pts}</span>
        </p>
      ))}
    </>
  );
}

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
  const held = isHeld(counts);
  const notice = cappedNotice(counts);
  const lines = growthItems(counts).map((i) => growthLine(counts, i));
  const floor = lines.find((l) => l.key === "floor");
  return (
    <>
      <section className="flex flex-col items-center gap-2 pt-4 text-center">
        <RememberGrowth user={me} />
        {id && <Character id={id} stage={lv.stage} branch={branch} size={128} motion celebrate tap />}
        <span className="text-title font-bold">
          {id ? CHARACTER_INFO[id].name : "내 레벨"} <span className="text-ink-2">Lv.{lv.level}</span>
        </span>
        {branch && <span className="text-meta font-semibold text-ink-2">{BRANCH_LABEL[branch]}</span>}
        {/* 예전 점수 유지 중엔 합계 기준 숫자가 참이 아니라 할 일 한 줄만 (183 Q8) */}
        {!lv.max && !held && <span className="text-meta text-muted">다음 레벨까지 {(lv.need - lv.into).toLocaleString()}점</span>}
        <span className="text-meta text-ink-2">{nextHint(counts, lv)}</span>
      </section>

      {notice && (
        <section className="flex flex-col gap-1 rounded-[14px] bg-surface px-4 py-3.5 text-meta leading-normal text-ink-2">
          <b className="text-[15px] font-bold text-ink">{ITEM_LABEL[notice.line.key]} 점수는 다 받았어요</b>
          <span>
            {notice.line.cap}
            {UNIT[notice.line.key]}까지 받아요.{notice.listLeft ? " 리스트로 받는 점수는 아직 남았어요" : ""}
          </span>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="flex h-12 items-center justify-between text-[17px] font-bold tracking-[-0.015em]">
          받은 점수
          <span className="text-[15px] tabular-nums">{total.toLocaleString()}점</span>
        </h2>
        <LineGroup title="리스트로" lines={lines.filter((l) => (LIST_KEYS as readonly string[]).includes(l.key))} />
        <LineGroup title="평가로" lines={lines.filter((l) => (RATING_KEYS as readonly string[]).includes(l.key) && l.points > 0)} />
        {floor && floor.points > 0 && (
          <ul className="flex flex-col">
            <LineRow line={floor} />
          </ul>
        )}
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
        <h2 className="text-body font-bold">점수 받는 법</h2>
        <HowGroup title="리스트로 받는 점수" rows={HOW_LISTS} />
        <HowGroup title="평가로 받는 점수" rows={HOW_RATINGS} />
        <p className="pt-2 text-caption leading-normal text-muted">협찬 표시 평가와 신고로 가려진 평가는 세지 않아요. 점수 기준이 바뀌어도 그전에 받은 점수 아래로는 내려가지 않아요. 프로필 이미지를 캐릭터로 두면 다른 사람도 내 캐릭터와 레벨을 봐요.</p>
      </section>
    </>
  );
}
