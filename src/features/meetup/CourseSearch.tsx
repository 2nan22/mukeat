"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { MetaLine } from "@/components/ui/MetaLine";
import { CUISINE_LABEL } from "@/domain/cuisine";
import { COURSE_MAX } from "@/domain/course";
import { openCoursePlace, searchCoursePlaces, type CourseSearchHit } from "./actions";
import type { CourseStop } from "./course";

// 가게 검색해서 담기 (106) — 내 장소가 아닌 가게도 코스에. 담아도 내 장소에는 저장하지 않는다
// taken: 이미 코스에 있는 장소 id · count: 지금 코스 곳 수. 고르면 onAdd 로 넘기고 닫는다(저장은 코스 화면의 '이 순서로 저장')
export function CourseSearch({ near, count, taken, onAdd, onClose }: { near: { lat: number; lng: number } | null; count: number; taken: Set<string>; onAdd: (stop: CourseStop) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<CourseSearchHit[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();
  const [adding, setAdding] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const full = count >= COURSE_MAX;

  useEffect(() => {
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function search(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return setMessage("가게 이름을 넣어 주세요");
    setMessage(null);
    startSearch(async () => {
      const res = await searchCoursePlaces({ query, near });
      setHits(res.hits);
      setMessage(res.error ?? null);
    });
  }

  async function pick(h: CourseSearchHit) {
    if (full) return setMessage(`코스는 ${COURSE_MAX}곳까지 담을 수 있어요`);
    setAdding(h.kakaoId);
    setMessage(null);
    const res = await openCoursePlace({ kakaoId: h.kakaoId, name: h.name, lat: h.lat, lng: h.lng });
    setAdding(null);
    if (!res.stop) return setMessage(res.error ?? "가게를 담지 못했어요");
    if (taken.has(res.stop.placeId)) return setMessage("이미 코스에 있는 가게예요");
    onAdd(res.stop);
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="가게 검색해서 담기" className="fixed inset-0 z-40 mx-auto flex w-full max-w-[480px] flex-col bg-white">
      <div className="flex h-14 shrink-0 items-center justify-between pr-2 pl-5">
        <h2 className="text-section font-bold">가게 검색해서 담기</h2>
        <button type="button" onClick={onClose} aria-label="닫기" className="flex size-11 items-center justify-center">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <form onSubmit={search} className="flex shrink-0 gap-2 px-5 pb-3">
        <label htmlFor="course-search" className="sr-only">
          가게 이름
        </label>
        <input
          id="course-search"
          ref={input}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={40}
          enterKeyHint="search"
          placeholder="가게 이름 (예: 성수 파스타)"
          className="h-12 min-w-0 flex-1 rounded-btn-m border border-line-strong px-3.5 text-body outline-none focus:border-ink"
        />
        <button type="submit" disabled={searching} className="h-12 shrink-0 rounded-btn-m bg-ink px-4 text-body font-bold text-white disabled:opacity-60">
          {searching ? "찾는 중" : "찾기"}
        </button>
      </form>
      <p className="shrink-0 px-5 pb-2 text-caption text-subtle">담아도 내 장소에는 저장되지 않아요</p>
      {message && (
        <p role="alert" className="shrink-0 px-5 pb-2 text-meta text-danger">
          {message}
        </p>
      )}
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[calc(16px+env(safe-area-inset-bottom))]">
        {hits !== null && hits.length === 0 && !message && <li className="py-10 text-center text-meta text-muted">찾은 가게가 없어요. 이름을 조금 바꿔 보세요.</li>}
        {(hits ?? []).map((h) => (
          <li key={h.kakaoId} className="flex min-h-16 items-center gap-3 border-b border-line py-2">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-body font-semibold">{h.name}</span>
              <MetaLine items={[CUISINE_LABEL[h.cuisine], h.address]} />
            </span>
            <button
              type="button"
              onClick={() => pick(h)}
              disabled={adding !== null}
              aria-label={`${h.name} 코스에 담기`}
              className="flex h-11 shrink-0 items-center rounded-full border border-line-strong px-4 text-meta font-bold text-ink disabled:opacity-50"
            >
              {adding === h.kakaoId ? "담는 중" : "담기"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
