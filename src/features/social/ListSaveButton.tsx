"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Toast } from "@/components/ui/Toast";
import { setListSaved } from "@/features/share/actions";

// 피드 리스트 소식의 리스트 저장 (176) — 피드는 카드가 이어져 주황을 쓰지 않음: 회색 · 저장하면 흰 테두리 채운 책갈피
// 누르면 버튼만 바뀌고 카드는 그대로 · 저장한 것을 다시 누르면 풀고 되돌리기
export function ListSaveButton({ listId, saved: initial }: { listId: string; saved: boolean }) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [toast, setToast] = useState<{ text: string; action?: "view" | "undo" } | null>(null);
  const [pending, start] = useTransition();

  function toggle(on = !saved) {
    setSaved(on);
    start(async () => {
      const res = await setListSaved(listId, on);
      if (res.error) {
        setSaved(!on);
        return setToast({ text: res.error });
      }
      setToast(on ? { text: "리스트를 저장했어요", action: "view" } : { text: "저장을 풀었어요", action: "undo" });
    });
  }

  return (
    <>
      <button
        type="button"
        disabled={pending}
        aria-pressed={saved}
        onClick={() => toggle()}
        className={`flex h-11 shrink-0 items-center gap-1.5 rounded-[10px] px-3.5 text-[14px] tracking-[-0.01em] ${saved ? "border border-line-strong bg-white font-semibold" : "bg-surface font-bold"}`}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 3h12v18l-6-4-6 4z" />
        </svg>
        {saved ? "저장한 리스트" : "리스트 저장"}
      </button>
      {toast && (
        <Toast
          place="top"
          message={toast.text}
          action={toast.action === "view" ? "보기" : toast.action === "undo" ? "되돌리기" : undefined}
          onAction={() => {
            setToast(null);
            if (toast.action === "undo") return toggle(true);
            router.push("/lists");
          }}
          onClose={() => setToast(null)}
        />
      )}
    </>
  );
}
