"use client";

import { useState } from "react";
import { COURSE_MAX } from "@/domain/course";
import { CoursePickSheet, type PickItem } from "./CoursePickSheet";

// 코스에 담는 두 길 (112) — '＋ 추천 가게에서'(지금 동네 추천이 있을 때만) · '가게 검색'. 둘 다 약속 화면 위 시트
export function CourseAddButtons({ meetupId, stopIds, meet, recommended = [], areaName = null }: { meetupId: string; stopIds: string[]; meet: { lat: number; lng: number } | null; recommended?: PickItem[]; areaName?: string | null }) {
  const [open, setOpen] = useState<"recommend" | "search" | null>(null);
  if (stopIds.length >= COURSE_MAX) return <p className="text-caption text-muted">코스는 {COURSE_MAX}곳까지예요</p>;
  const btn = "flex h-11 flex-1 items-center justify-center gap-1.5 rounded-[12px] bg-surface text-[14px] font-semibold text-ink";
  return (
    <>
      <div className="flex gap-2">
        {recommended.length > 0 && (
          <button type="button" onClick={() => setOpen("recommend")} className={btn}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            추천 가게에서
          </button>
        )}
        <button type="button" onClick={() => setOpen("search")} className={btn}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
          가게 검색
        </button>
      </div>
      {open && (
        <CoursePickSheet
          mode={open}
          title={open === "search" ? "가게 검색해서 담기" : `${areaName ?? "이 동네"} 추천 가게`}
          meetupId={meetupId}
          stopIds={stopIds}
          meet={meet}
          recommended={recommended}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
