"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { FollowButton } from "@/features/social/FollowButton";
import type { FollowSuggestion } from "./followSuggestions";

// 팔로우할 사람 카드 — 사람마다 왜 권하는지 두 줄까지. 팔로우는 연한 주황(주 버튼 아님), 누르면 '팔로잉'
export function FollowSuggestionCards({ people }: { people: FollowSuggestion[] }) {
  const [followed, setFollowed] = useState<string[]>([]);
  // 개인 신호 없이 많이 저장된 리스트 주인만이면 더 찾는 법을 한 줄로
  const hint = people.every((p) => p.popular);
  return (
    <>
      {people.length > 0 && (
        <ul aria-label="팔로우할 사람" className="relative flex gap-2.5 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {people.map((p) => (
            <li key={p.userId} className="flex w-[150px] shrink-0 flex-col items-center gap-1.5 rounded-[16px] border border-line px-3 pt-3.5 pb-3 text-center min-[360px]:w-[164px]">
              <Link href={`/u/${p.userId}`} className="flex w-full flex-col items-center gap-1.5">
                <Avatar name={p.nickname} size={56} userId={p.userId} />
                <span className="w-full truncate text-[15px] font-semibold tracking-[-0.015em] text-ink">{p.nickname}</span>
                <span className="line-clamp-2 min-h-[2.8em] text-meta leading-[1.4] text-muted">{p.why}</span>
              </Link>
              <div className="w-full [&_button]:w-full">
                <FollowButton
                  targetId={p.userId}
                  following={followed.includes(p.userId)}
                  nickname={p.nickname}
                  onChange={(on) => setFollowed((f) => (on ? [...f, p.userId] : f.filter((id) => id !== p.userId)))}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {hint && <p className="px-5 text-meta text-muted">리스트를 저장하거나 좋아하면 맞는 사람을 더 찾아 드려요</p>}
    </>
  );
}
