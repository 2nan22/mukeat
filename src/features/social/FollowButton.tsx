"use client";

import { Sheet } from "@/components/ui/Sheet";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { honor } from "@/domain/honor";
import { Avatar } from "@/components/ui/Avatar";
import { setFollow } from "./actions";

// followLabel: 내 팔로워 목록에서 아직 안 팔로우한 사람은 '맞팔로우' (74-2, 스레드 · 인스타그램 말)
// 팔로우는 바로, '팔로잉'을 누르면 확인 시트 뒤에 취소 (75, 인스타그램 · 스레드 형식)
// dark: 화면의 주황 버튼이 따로 있을 때 검정 · onChange: 화면을 다시 그리지 않고 부른 쪽이 상태를 든다(가입 직후 화면, 163)
export function FollowButton({
  targetId,
  following,
  nickname,
  compact = false,
  primary = false,
  followLabel = "팔로우",
  dark = false,
  onChange,
}: {
  targetId: string;
  following: boolean;
  nickname?: string;
  compact?: boolean;
  primary?: boolean;
  followLabel?: string;
  dark?: boolean;
  onChange?: (on: boolean) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const apply = (on: boolean) =>
    start(async () => {
      const res = await setFollow(targetId, on);
      setError(res.error ?? null);
      if (!onChange) return router.refresh();
      if (!res.error) onChange(on);
    });
  return (
    <div className={`flex flex-col gap-1 ${primary ? "w-full [&>button]:w-full" : ""}`}>
      <button
        type="button"
        disabled={pending}
        onClick={() => (following ? setConfirming(true) : apply(true))}
        className={`${compact ? "h-8 rounded-btn-s px-3.5 text-meta" : "h-btn-m rounded-btn-m px-5 text-body"} font-bold disabled:opacity-60 ${
          following ? "bg-surface text-ink ring-1 ring-line-strong ring-inset" : dark ? "bg-ink text-white" : primary ? "bg-brand text-white" : "bg-brand-soft font-semibold text-brand"
        }`}
      >
        {following ? "팔로잉" : followLabel}
      </button>
      {confirming && (
        <Sheet
          title={
            // 누구인지 먼저 — 프로필 동그라미를 제목 앞에 (인스타그램 형식, 77)
            nickname ? (
              <span className="flex items-center gap-3">
                <Avatar name={nickname} size={40} userId={targetId} />
                <span className="min-w-0">{honor(nickname)} 팔로우를 취소할까요?</span>
              </span>
            ) : (
              "팔로우를 취소할까요?"
            )
          }
          onClose={() => setConfirming(false)}
          className="gap-1"
        >
          <button
            type="button"
            onClick={() => {
              setConfirming(false);
              apply(false);
            }}
            className="mt-2 flex h-12 items-center text-body font-semibold text-danger"
          >
            팔로우 취소
          </button>
        </Sheet>
      )}
      {error && (
        <p role="alert" className="text-caption text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
