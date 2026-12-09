"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useState, useTransition, type ReactNode } from "react";
import { Avatar, AvatarLooksProvider } from "@/components/ui/Avatar";
import { FollowButton } from "@/features/social/FollowButton";
import type { AvatarLook } from "@/features/growth/actions";
import { useBackClose } from "@/lib/nav/useBackClose";
import { likedLine, type Face, type Liker, type ListReaction } from "./listReactions";
import { loadListLikers } from "./reactionActions";

// 리스트 좋아요 · 별로예요 화면 조각 (174) — 버튼은 /l 아래 바에만, 홈 카드는 '팔로잉 N명이 좋아해요' 줄만

// 내 반응 — 머리 줄('나와')과 아래 바가 같은 값을 본다
const Ctx = createContext<{ mine: ListReaction | null; setMine: (r: ListReaction | null) => void } | null>(null);

export function ListReactionProvider({ initial, children }: { initial: ListReaction | null; children: ReactNode }) {
  const [mine, setMine] = useState(initial);
  return <Ctx.Provider value={{ mine, setMine }}>{children}</Ctx.Provider>;
}

export function useListReaction() {
  return useContext(Ctx);
}

// 겹친 얼굴 — 최대 3명
function FaceStack({ faces }: { faces: Face[] }) {
  if (faces.length === 0) return null;
  return (
    <span aria-hidden="true" className="flex shrink-0">
      {faces.slice(0, 3).map((f, i) => (
        <span key={f.id} className={`rounded-full ring-2 ring-white ${i > 0 ? "-ml-2" : ""}`}>
          <Avatar name={f.nickname} size={24} userId={f.id} />
        </span>
      ))}
    </span>
  );
}

// 남의 리스트 머리 줄 — 숫자는 늘 팔로잉만. 좋아한 팔로잉이 없으면 줄 없음
export function LikedLine({ followingLikes, faces }: { followingLikes: number; faces: Face[] }) {
  const mine = useListReaction()?.mine ?? null;
  const text = likedLine(followingLikes, mine === "like");
  if (!text) return null;
  return (
    <span className="mt-1.5 flex min-h-7 items-center gap-2 text-meta text-ink-2">
      <FaceStack faces={faces} />
      <span className="min-w-0 truncate">{text}</span>
    </span>
  );
}

// 엄지 위 · 아래 — 아이콘만 52px 네모, 누른 것은 검정 채움 (Q1)
export function ReactionButtons({ mine, onPick, disabled = false }: { mine: ListReaction | null; onPick: (kind: ListReaction) => void; disabled?: boolean }) {
  return (
    <>
      {(["like", "dislike"] as const).map((kind) => {
        const on = mine === kind;
        return (
          <button
            key={kind}
            type="button"
            aria-label={kind === "like" ? "좋아요" : "별로예요"}
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onPick(kind)}
            className={`flex size-[52px] shrink-0 items-center justify-center rounded-btn-l border disabled:opacity-60 ${on ? "border-ink bg-ink text-white" : "border-line-strong bg-white text-ink"}`}
          >
            <Thumb down={kind === "dislike"} filled={on} />
          </button>
        );
      })}
    </>
  );
}

function Thumb({ down, filled }: { down: boolean; filled: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {down ? (
        <>
          <path fill={filled ? "currentColor" : "none"} d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z" />
          <path d="M17 14V2" stroke={filled ? "#17181c" : "currentColor"} />
        </>
      ) : (
        <>
          <path fill={filled ? "currentColor" : "none"} d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
          <path d="M7 10v12" stroke={filled ? "#17181c" : "currentColor"} />
        </>
      )}
    </svg>
  );
}

// 주인 화면 '좋아한 사람' 줄 — 얼굴 + 'N명이 좋아해요', 누르면 시트. 0명이면 줄 없음
// trailing: 리스트 상세의 오른쪽 '저장 N명' · initialOpen: 알림에서 시트를 연 채 (주소의 ?likers 는 바로 지움)
export function OwnerLikes({ listId, likes, faces, trailing, initialOpen = false }: { listId: string; likes: number; faces: Face[]; trailing?: ReactNode; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  useEffect(() => {
    if (initialOpen) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [initialOpen]);
  if (likes <= 0) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-11 w-full items-center gap-2 text-left text-meta text-ink-2">
        <FaceStack faces={faces} />
        <span className="min-w-0 flex-1 truncate font-semibold text-ink">{likes}명이 좋아해요</span>
        {trailing}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="shrink-0 text-subtle" aria-hidden="true">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>
      {open && <LikersSheet listId={listId} onClose={() => setOpen(false)} />}
    </>
  );
}

// 좋아한 사람 — 최근 누른 순 · 나만 봄 · 팔로우 버튼은 74 팔로워 목록과 같은 모양
function LikersSheet({ listId, onClose }: { listId: string; onClose: () => void }) {
  const [people, setPeople] = useState<Liker[] | null>(null);
  const [looks, setLooks] = useState<Record<string, AvatarLook>>({});
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  useBackClose(true, onClose);
  useEffect(() => {
    start(async () => {
      const res = await loadListLikers(listId);
      setPeople(res.people);
      setLooks(res.looks);
      setError(res.error ?? null);
    });
  }, [listId]);
  const follow = (id: string, on: boolean) => setPeople((ps) => ps?.map((p) => (p.id === id ? { ...p, iFollow: on } : p)) ?? null);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30" onClick={onClose}>
      <section
        tabIndex={-1}
        ref={(el) => el?.focus({ preventScroll: true })}
        role="dialog"
        aria-modal="true"
        aria-labelledby="likers-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="flex max-h-[80dvh] w-full max-w-[480px] flex-col rounded-t-[20px] bg-white pt-3 outline-none"
      >
        <span aria-hidden="true" className="mx-auto mb-3 block h-1 w-9 shrink-0 rounded-full bg-line-strong" />
        <div className="flex flex-col gap-0.5 px-5 pb-2">
          <h2 id="likers-title" className="text-section font-bold tracking-[-0.02em]">
            좋아한 사람
          </h2>
          <p className="text-meta text-muted">나만 볼 수 있어요</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          {error && (
            <p role="alert" className="py-3 text-meta text-danger">
              {error}
            </p>
          )}
          {people === null && !error && <p className="py-6 text-center text-meta text-muted">불러오는 중</p>}
          {people && (
            <AvatarLooksProvider looks={looks}>
              <ul className="flex flex-col">
                {people.map((p) => {
                  const look = looks[p.id];
                  return (
                    <li key={p.id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                      <Link href={`/u/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                        <Avatar name={p.nickname} size={40} userId={p.id} />
                        <span className="truncate text-body font-semibold">{p.nickname}</span>
                        {look && "level" in look && <span className="shrink-0 text-meta font-semibold text-ink-2">Lv.{look.level}</span>}
                      </Link>
                      {/* 32px 버튼의 누르는 자리를 위아래로 넓혀 44px */}
                      <div className="[&_button]:relative [&_button]:before:absolute [&_button]:before:-inset-y-1.5 [&_button]:before:inset-x-0 [&_button]:before:content-['']">
                        <FollowButton targetId={p.id} following={p.iFollow} nickname={p.nickname} followLabel={p.followsMe ? "맞팔로우" : "팔로우"} compact onChange={(on) => follow(p.id, on)} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </AvatarLooksProvider>
          )}
        </div>
      </section>
    </div>
  );
}
