"use client";

import { useCallback, useState, useTransition } from "react";
import { Toast } from "@/components/ui/Toast";
import { setWishlistShown } from "./actions";

// 설정 › 평가 공개 범위 › 가고 싶은 곳 (164, D3) — 기본 꺼짐, 누르면 바로 저장 + 위쪽 알림
export function WishlistShown({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const close = useCallback(() => setNotice(null), []);

  function toggle() {
    const next = !on;
    setOn(next);
    setError(null);
    start(async () => {
      const res = await setWishlistShown(next);
      if (res.error) {
        setOn(!next);
        setError(res.error);
      } else setNotice(next ? "가고 싶은 곳을 팔로워에게 보여요" : "가고 싶은 곳을 나만 봐요");
    });
  }

  return (
    <section className="flex flex-col border-t-8 border-surface px-5 pt-6 pb-8">
      <h2 className="text-section font-bold tracking-[-0.02em]">가고 싶은 곳</h2>
      <div className="flex items-start gap-3.5 pt-3">
        <span className="flex flex-1 flex-col gap-0.5">
          <span id="wishlist-shown-title" className="text-body font-semibold">
            팔로워에게 보이기
          </span>
          <span className="text-meta leading-normal text-muted">켜면 팔로워가 내 프로필에서 가고 싶은 곳을 봐요. 가게 화면에 숫자로 모이지 않아요</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="wishlist-shown-title"
          disabled={pending}
          onClick={toggle}
          className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors before:absolute before:-inset-2 before:content-[''] disabled:opacity-50 ${on ? "bg-ink" : "bg-line-strong"}`}
        >
          <span aria-hidden="true" className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-[left] ${on ? "left-[22px]" : "left-0.5"}`} />
        </button>
      </div>
      <span className="pt-2.5 text-caption text-muted">평가 전인 곳은 켜도 나만 봐요</span>
      {error && (
        <p role="alert" className="pt-2 text-meta text-danger">
          {error}
        </p>
      )}
      {notice && <Toast message={notice} place="top" duration={2500} onClose={close} />}
    </section>
  );
}
