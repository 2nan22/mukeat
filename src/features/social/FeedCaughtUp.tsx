"use client";

import { useState } from "react";
import { Toast } from "@/components/ui/Toast";

// 새 소식이 없을 때 — 피드 맨 위에 늘 붙어 있던 '새 평가는 다 봤어요'를 잠깐 뜨는 안내로 (131, 176 에서 '소식')
// 상용 서비스(X · 스레드 · 당근)도 새 글이 없으면 새로 고칠 때 잠깐 알려 주고 사라진다. 사이 구분선 '여기까지 새 평가예요'는 그대로
export function FeedCaughtUp() {
  const [open, setOpen] = useState(true);
  return open ? <Toast message="새 소식은 다 봤어요" place="top" duration={2000} onClose={() => setOpen(false)} /> : null;
}
