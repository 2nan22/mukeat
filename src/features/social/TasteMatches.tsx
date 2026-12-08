import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import { FollowButton } from "./FollowButton";
import type { TasteMatch } from "./social";
import { MetaLine } from "@/components/ui/MetaLine";
import { matchReasonText } from "@/features/people/peopleReason";

// 취향이 비슷한 사람 — 홈과 같은 줄 모양 · 저장만 겹친 사람도 (평가 0곳이어도 추천이 나오게)
export function TasteMatches({ matches, title = "취향이 비슷한 사람" }: { matches: TasteMatch[]; title?: string }) {
  return (
    <section className="flex flex-col gap-1">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-section font-bold">{title}</h2>
        <span className="text-meta text-muted">저장과 평가가 겹치는 순</span>
      </div>
      {matches.length === 0 ? (
        <p className="rounded-[16px] bg-surface p-4 text-meta leading-normal text-muted">
          아직 나와 같은 가게를 저장하거나 평가한 사람이 없어요. 닉네임으로 찾아볼 수 있어요.
        </p>
      ) : (
        <ul>
          {matches.map((m) => (
            <li key={m.userId} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
              <Link href={`/u/${m.userId}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={m.nickname} size={40} userId={m.userId} />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-body font-bold">{m.nickname}</span>
                  <MetaLine items={[matchReasonText(m), m.reason === "rating" && m.overlap > 0 && `취향 일치 ${Math.round(m.similarity * 100)}%`]} />
                </span>
              </Link>
              <FollowButton targetId={m.userId} following={false} compact />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
