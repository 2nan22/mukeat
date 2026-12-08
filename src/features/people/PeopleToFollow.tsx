"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { ShareButton } from "@/components/ui/ShareButton";
import { FollowButton } from "@/features/social/FollowButton";
import { sharePath } from "@/features/share/shareLinks";
import { reasonText, type SuggestedPerson } from "./peopleReason";

// 가입 직후 팔로우할 사람 (163) — 홈과 같은 이름, 줄마다 왜 권하는지 한 줄. 없으면 찾기 · 내 프로필 보내기
export function PeopleToFollow({ people, senderNickname, me }: { people: SuggestedPerson[]; senderNickname: string | null; me: string }) {
  const [followed, setFollowed] = useState<string[]>([]);
  const rows = people.flatMap((p) => {
    const reason = reasonText(p.reason, senderNickname);
    return reason ? [{ ...p, text: reason }] : [];
  });
  return (
    <section className="flex flex-col gap-1 px-5">
      <h2 className="text-section font-bold">팔로우할 사람</h2>
      {rows.length === 0 ? (
        <div className="mt-2 flex flex-col gap-3 rounded-[16px] bg-surface p-4">
          <span className="flex flex-col gap-1">
            <span className="text-body font-bold">아직 겹치는 사람이 없어요</span>
            <span className="text-meta leading-normal text-muted">숟가락을 줄수록 취향이 겹치는 사람을 더 잘 찾아 드려요</span>
          </span>
          <div className="flex gap-2">
            <Link href="/people" className="flex h-btn-m flex-1 items-center justify-center rounded-btn-m border border-line-strong bg-white text-meta font-semibold text-ink">
              닉네임으로 찾기
            </Link>
            <ShareButton variant="outline" path={sharePath.profile(me)} title="먹킷 내 맛집 지도" text="내 프로필 보내기" />
          </div>
        </div>
      ) : (
        <ul>
          {rows.map((p) => (
            <li key={p.userId} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
              <Link href={`/u/${p.userId}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={p.nickname} size={40} userId={p.userId} />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-body font-bold">{p.nickname}</span>
                  <span className="truncate text-meta text-muted">{p.text}</span>
                </span>
              </Link>
              <FollowButton
                targetId={p.userId}
                following={followed.includes(p.userId)}
                nickname={p.nickname}
                compact
                dark
                onChange={(on) => setFollowed((f) => (on ? [...f, p.userId] : f.filter((id) => id !== p.userId)))}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
