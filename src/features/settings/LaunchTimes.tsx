"use client";

import { useSyncExternalStore } from "react";

type Launch = { app?: boolean; resp?: number; load?: number; go?: number; out?: number; skip?: number; at?: number };

const noSubscribe = () => () => undefined;
function read(): string | null {
  try {
    return localStorage.getItem("mk_launch");
  } catch {
    return null;
  }
}

const sec = (ms: number | undefined) => (ms === undefined ? null : `${(ms / 1000).toFixed(1)}초`);

// 지난 실행 시간 — 실행 화면이 길다는 말을 실기기 숫자로 보려고 (137). 실행 애니메이션이 나온 실행만 남는다
export function LaunchTimes() {
  const raw = useSyncExternalStore(noSubscribe, read, () => null);
  if (!raw) return null;
  let l: Launch;
  try {
    l = JSON.parse(raw) as Launch;
  } catch {
    return null;
  }
  const parts = [
    ["화면 받기", sec(l.resp)],
    ["불러옴", sec(l.load)],
    ["애니메이션 시작", sec(l.go)],
    [l.skip !== undefined ? "눌러서 넘김" : "끝", sec(l.skip ?? l.out)],
  ].filter((p): p is [string, string] => p[1] !== null);
  if (parts.length === 0) return null;
  return (
    <div className="flex min-h-14 items-center justify-between gap-4 border-b border-line text-body">
      <span className="shrink-0">지난 실행{l.app ? "" : " (브라우저)"}</span>
      <span className="text-right text-meta text-muted">{parts.map(([k, v]) => `${k} ${v}`).join(", ")}</span>
    </div>
  );
}
