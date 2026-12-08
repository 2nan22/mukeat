"use client";

import { useState } from "react";
import { Toast } from "./Toast";

// icon 앱 머리 오른쪽 · float 사진이나 지도 위 흰 원 · bar 본문 안 글자 버튼 · tile 아이콘 아래 글자 칸(가게 상세 버튼 줄, 116)
// outline 테두리 글자 버튼(가져오기 끝 빈 상태 '내 프로필 보내기', 163) · wide 큰 회색 · brand 큰 주황(가져오기 끝 리스트 공유)
type Variant = "icon" | "float" | "bar" | "tile" | "outline" | "wide" | "brand";

const SHAPE: Record<Variant, { className: string; size: number; stroke: number }> = {
  icon: { className: "flex size-11 shrink-0 items-center justify-center", size: 22, stroke: 1.8 },
  float: { className: "flex size-11 shrink-0 items-center justify-center rounded-full bg-white shadow-float", size: 20, stroke: 1.6 },
  tile: { className: "flex h-16 flex-col items-center justify-center gap-1 rounded-[14px] bg-surface text-meta font-semibold text-ink", size: 20, stroke: 1.8 },
  bar: { className: "flex h-btn-m flex-1 items-center justify-center gap-1.5 rounded-btn-m bg-surface text-body font-semibold text-ink", size: 16, stroke: 1.8 },
  wide: { className: "flex h-btn-l w-full items-center justify-center gap-1.5 rounded-btn-l bg-surface text-[16px] font-bold text-ink", size: 16, stroke: 1.8 },
  brand: { className: "flex h-btn-l w-full items-center justify-center gap-1.5 rounded-btn-l bg-brand text-[16px] font-bold text-white raised-brand", size: 16, stroke: 1.8 },
  outline: { className: "flex h-btn-m flex-1 items-center justify-center gap-1.5 rounded-btn-m border border-line-strong bg-white text-meta font-semibold text-ink", size: 15, stroke: 1.8 },
};

// 공유는 이 버튼 하나로 — 휴대폰은 시스템 공유 창, 없으면 링크 복사 뒤 알림
// text: bar · outline · wide · brand 버튼 글자
export function ShareButton({ path, title, variant = "icon", label = "공유", text, className = "" }: { path: string; title: string; variant?: Variant; label?: string; text?: string; className?: string }) {
  const [notice, setNotice] = useState<string | null>(null);
  const shape = SHAPE[variant];

  async function share() {
    const url = window.location.origin + path;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        // 사용자가 닫은 것은 그대로, 그 밖은 복사로
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice("링크를 복사했어요");
    } catch {
      setNotice(`복사하지 못했어요. 이 주소를 보내 주세요\n${url}`);
    }
  }

  return (
    <>
      <button type="button" onClick={share} aria-label={variant === "icon" || variant === "float" ? label : undefined} className={`${shape.className} ${className}`}>
        <svg width={shape.size} height={shape.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={shape.stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6" />
        </svg>
        {(variant === "bar" || variant === "wide" || variant === "brand") && (text ?? "공유하기")}
        {variant === "outline" && (text ?? label)}
        {variant === "tile" && "공유"}
      </button>
      {/* 아래 고정 버튼을 가리지 않게 위에 */}
      {notice && <Toast message={notice} place="top" duration={2500} onClose={() => setNotice(null)} />}
    </>
  );
}
