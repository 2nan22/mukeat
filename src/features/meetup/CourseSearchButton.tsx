"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { courseKey, COURSE_MAX } from "@/domain/course";
import { useBackClose } from "@/lib/nav/useBackClose";
import { setMeetupCourse } from "./actions";
import { CourseSearch } from "./CourseSearch";

// 약속 화면에서 바로 가게 검색해서 담기 — 코스 화면을 거치지 않고 고르면 바로 코스 끝에 저장 (사용자 피드백 2026-11-29, 106 은 두 단계 더 들어갔음)
export function CourseSearchButton({ meetupId, stopIds, near }: { meetupId: string; stopIds: string[]; near: { lat: number; lng: number } | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();
  useBackClose(open, () => setOpen(false));
  if (stopIds.length >= COURSE_MAX) return null;

  return (
    <>
      <button type="button" onClick={() => (setError(null), setOpen(true))} disabled={saving} className="flex h-11 items-center gap-1.5 self-start text-meta font-semibold text-ink disabled:opacity-50">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </svg>
        {saving ? "담는 중" : "가게 검색해서 담기"}
      </button>
      {error && (
        <p role="alert" className="-mt-1 text-meta text-danger">
          {error}
        </p>
      )}
      {open && (
        <CourseSearch
          near={near}
          count={stopIds.length}
          taken={new Set(stopIds)}
          onClose={() => setOpen(false)}
          onAdd={(stop) => {
            setOpen(false);
            start(async () => {
              const res = await setMeetupCourse({ meetupId, placeIds: [...stopIds, stop.placeId], expected: courseKey(stopIds) });
              if (res.error) setError(res.error);
              router.refresh();
            });
          }}
        />
      )}
    </>
  );
}
