"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { MetaLine } from "@/components/ui/MetaLine";
import { honor } from "@/domain/honor";
import { FollowButton } from "@/features/social/FollowButton";
import type { Sender } from "./onboardingPeople";

// 링크로 가입한 사람에게 보낸 사람 한 장 (163) — 주황은 화면 아래 '홈으로' 하나라 팔로우는 검정
export function SenderCard({ sender }: { sender: Sender }) {
  const [following, setFollowing] = useState(sender.following);
  const name = honor(sender.nickname);
  return (
    <section className="mx-5 flex flex-col gap-3 rounded-[16px] bg-surface p-4">
      <div className="flex items-center gap-3">
        <Avatar name={sender.nickname} size={40} userId={sender.userId} />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-body font-bold">{sender.list ? `${name}이 보낸 리스트로 왔어요` : `${name} 프로필로 왔어요`}</span>
          {sender.list && <MetaLine items={[sender.list.name, `${sender.list.count}곳`, sender.list.saved && "저장함"]} />}
        </span>
      </div>
      <p className="text-meta leading-normal text-ink-2">팔로우하면 {name}이 새로 평가한 곳이 피드에 떠요</p>
      <FollowButton targetId={sender.userId} following={following} nickname={sender.nickname} followLabel={`${name} 팔로우`} primary dark onChange={setFollowing} />
    </section>
  );
}
