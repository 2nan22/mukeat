"use client";

import { useEffect, useRef } from "react";

// 시트가 열린 채 폰 뒤로가기를 누르면 화면을 떠나지 않고 시트만 닫는다 (97 R20, 사진 크게 보기와 같은 방식)
// - 열 때 기록을 하나 쌓고, 뒤로가기(popstate)면 맨 위 시트의 onClose
// - 화면에서 닫으면 쌓은 기록을 걷는다. 시트 안에서 다른 화면으로 넘어갔으면(주소가 달라짐) 걷지 않는다
// - 열린 시트는 모듈 값으로 기억한다 — Next 가 갱신 때 history.state 를 바꿔 써 표시가 지워지므로 (leaveGuard 와 같은 까닭)
type Entry = { close: () => void; url: string };
const stack: Entry[] = [];
let dropping = 0; // 우리가 걷는 중인 기록 수 (그 popstate 는 뒤로가기가 아님)
let listening = false;

function onPop() {
  if (dropping > 0) {
    dropping -= 1;
    return;
  }
  stack.pop()?.close();
}

export function useBackClose(open: boolean, onClose: () => void): void {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  // 개발 모드에서 effect 가 두 번 돌 때 — 곧바로 다시 붙으면 쌓은 기록을 그대로 쓴다
  const run = useRef(0);
  const entry = useRef<Entry | null>(null);

  useEffect(() => {
    if (!open) return;
    const mine = ++run.current;
    if (!listening) {
      addEventListener("popstate", onPop);
      listening = true;
    }
    if (!entry.current || !stack.includes(entry.current)) {
      entry.current = { close: () => closeRef.current(), url: location.href };
      stack.push(entry.current);
      history.pushState(history.state, "");
    }
    return () => {
      setTimeout(() => {
        // eslint-disable-next-line react-hooks/exhaustive-deps -- 일부러 정리 시점의 값을 본다(같은 시트가 다시 붙었는지)
        if (run.current !== mine) return;
        const e = entry.current;
        entry.current = null;
        const at = e ? stack.indexOf(e) : -1;
        // 뒤로가기로 닫혔으면 이미 빠져 있다
        if (!e || at < 0) return;
        stack.splice(at, 1);
        if (location.href === e.url) {
          dropping += 1;
          history.back();
        }
      }, 0);
    };
  }, [open]);
}
