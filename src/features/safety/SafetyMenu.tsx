"use client";

import { Sheet } from "@/components/ui/Sheet";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { honor } from "@/domain/honor";
import { block, report, unblock } from "./actions";
import { REASON_LABEL, reasonsFor, type ReportReason } from "./reasons";

type Step = "menu" | "report" | "block" | "delete" | "done";

// 평가 · 프로필 · 댓글 · 리스트의 '더 보기' — 신고하기 · 차단하기 (placeId 면 그 평가, commentId 면 그 댓글, listId 면 그 리스트 신고)
// onDelete: 댓글 삭제(쓴 사람 · 평가 주인) · selfOnly: 내 댓글이라 삭제만
export function SafetyMenu({
  userId,
  nickname,
  placeId = null,
  commentId = null,
  listId = null,
  blocked = false,
  onDelete,
  selfOnly = false,
  triggerClassName,
}: {
  userId: string;
  nickname: string;
  placeId?: string | null;
  commentId?: string | null;
  listId?: string | null;
  blocked?: boolean;
  onDelete?: () => Promise<{ error?: string; done?: string }>;
  selfOnly?: boolean;
  // ⋯ 버튼 모양 — 지도 위 흰 원 등 (174 공유 리스트)
  triggerClassName?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step | null>(null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const who = honor(nickname);
  const trigger = useRef<HTMLButtonElement>(null);
  // 차단 · 해제 뒤 화면 새로 고침은 결과를 본 뒤(확인 · 닫기)에 — 카드가 먼저 사라지지 않게
  const refreshOnClose = useRef(false);

  // 닫히면 ⋯ 버튼으로
  function close() {
    setStep(null);
    setReason(null);
    setNote("");
    setError(null);
    if (refreshOnClose.current) {
      refreshOnClose.current = false;
      router.refresh();
    } else trigger.current?.focus();
  }
  const finish = (res: { error?: string; done?: string }, refresh = false) => {
    if (res.error) return setError(res.error);
    setMessage(res.done ?? null);
    setStep("done");
    if (refresh) refreshOnClose.current = true;
  };

  return (
    <>
      <button ref={trigger} type="button" aria-label={commentId ? `${who} 댓글 더 보기` : listId ? "리스트 더 보기" : `${who} 더 보기`} onClick={() => setStep("menu")} className={triggerClassName ?? "-mr-2 flex size-11 shrink-0 items-center justify-center text-muted"}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="5" r="1.6" />
          <circle cx="12" cy="12" r="1.6" />
          <circle cx="12" cy="19" r="1.6" />
        </svg>
      </button>
      {step && (
        <Sheet
          title={
            step === "report"
              ? placeId || commentId || listId
                ? "신고하는 이유를 골라 주세요"
                : `${who}을 신고하는 이유를 골라 주세요`
              : step === "block"
                ? `${who}을 차단할까요?`
                : step === "delete"
                  ? "이 댓글을 삭제할까요?"
                  : step === "done"
                    ? message
                    : commentId
                      ? "댓글"
                      : listId
                        ? "리스트"
                        : who
          }
          onClose={close}
          focusKey={step}
          className="gap-1"
        >
          {step === "menu" && (
            <>
              {onDelete && (
                <button type="button" onClick={() => setStep("delete")} className="flex h-12 items-center text-body text-danger">
                  댓글 삭제하기
                </button>
              )}
              {!selfOnly && (
                <button type="button" onClick={() => setStep("report")} className="flex h-12 items-center text-body text-ink">
                  {listId ? "이 리스트 신고하기" : commentId ? "이 댓글 신고하기" : placeId ? "이 평가 신고하기" : `${who} 신고하기`}
                </button>
              )}
              {selfOnly ? null : blocked ? (
                <button type="button" disabled={pending} onClick={() => start(async () => finish(await unblock(userId), true))} className="flex h-12 items-center text-body text-ink">
                  {who} 차단 해제
                </button>
              ) : (
                <button type="button" onClick={() => setStep("block")} className="flex h-12 items-center text-body text-danger">
                  {who} 차단하기
                </button>
              )}
              {error && (
                <p role="alert" className="text-meta text-danger">
                  {error}
                </p>
              )}
            </>
          )}

          {step === "report" && (
            <>
              <fieldset className="flex flex-col">
                <legend className="sr-only">신고 이유</legend>
                {reasonsFor(listId ? "list" : placeId && !commentId ? "rating" : "other").map((r) => (
                  <label key={r} className="flex min-h-12 items-center gap-3 border-b border-line text-body">
                    <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="size-5 accent-ink" />
                    {REASON_LABEL[r]}
                  </label>
                ))}
              </fieldset>
              {reason === "other" && (
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={300}
                  rows={2}
                  aria-label="신고 내용"
                  placeholder="어떤 점이 문제인지 적어 주세요"
                  className="mt-2 w-full resize-none rounded-[12px] bg-surface px-3.5 py-3 text-body outline-none focus:bg-white focus:ring-1 focus:ring-ink"
                />
              )}
              <p className="pt-2 text-caption leading-normal text-muted">{commentId ? "신고한 사실은 상대에게 알리지 않아요. 여러 명이 신고한 댓글은 숨겨져요." : placeId ? "신고한 사실은 상대에게 알리지 않아요. 여러 명이 신고한 평가는 숨겨져요." : "신고한 사실은 상대에게 알리지 않아요."}</p>
              {error && (
                <p role="alert" className="text-meta text-danger">
                  {error}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2 pt-3">
                <button type="button" onClick={close} className="h-12 rounded-btn-m bg-surface text-body font-medium text-ink">
                  취소
                </button>
                <button
                  type="button"
                  disabled={!reason || pending}
                  onClick={() => start(async () => finish(await report({ userId, placeId: commentId || listId ? null : placeId, commentId: listId ? null : commentId, listId, reason: reason!, note })))}
                  className="h-12 rounded-btn-m bg-ink text-body font-bold text-white disabled:opacity-40"
                >
                  신고하기
                </button>
              </div>
            </>
          )}

          {step === "block" && (
            <>
              <p className="pt-1 text-meta leading-normal text-ink-2">서로의 평가, 사진, 리스트가 보이지 않아요. 팔로우가 풀리고 약속 초대도 주고받을 수 없어요.</p>
              <p className="pt-1 text-caption text-muted">차단한 사실은 상대에게 알리지 않아요. 설정 › 차단한 사람에서 해제할 수 있어요.</p>
              {error && (
                <p role="alert" className="text-meta text-danger">
                  {error}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2 pt-4">
                <button type="button" onClick={close} className="h-12 rounded-btn-m bg-surface text-body font-medium text-ink">
                  취소
                </button>
                <button type="button" disabled={pending} onClick={() => start(async () => finish(await block(userId), true))} className="h-12 rounded-btn-m bg-danger text-body font-bold text-white disabled:opacity-40">
                  차단하기
                </button>
              </div>
            </>
          )}

          {step === "delete" && onDelete && (
            <>
              <p className="pt-1 text-meta text-ink-2">삭제한 댓글은 되돌릴 수 없어요.</p>
              {error && (
                <p role="alert" className="text-meta text-danger">
                  {error}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2 pt-4">
                <button type="button" onClick={close} className="h-12 rounded-btn-m bg-surface text-body font-medium text-ink">
                  취소
                </button>
                <button type="button" disabled={pending} onClick={() => start(async () => finish(await onDelete(), true))} className="h-12 rounded-btn-m bg-danger text-body font-bold text-white disabled:opacity-40">
                  삭제
                </button>
              </div>
            </>
          )}

          {step === "done" && (
            <>
              <button type="button" onClick={close} className="mt-3 h-12 rounded-btn-m bg-surface text-body font-medium text-ink">
                확인
              </button>
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
