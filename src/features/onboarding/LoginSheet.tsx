"use client";

import { Sheet } from "@/components/ui/Sheet";
import { LoginButtons } from "./LoginButtons";

// 로그인 안 한 사람이 저장 · 평가를 누르면 그 자리에 뜨는 시트 (117) — 닫으면 보던 화면 그대로, 로그인 뒤엔 next 로 돌아와 이어서
export function LoginSheet({ title, next, onClose }: { title: string; next: string; onClose: () => void }) {
  return (
    <Sheet title={title} subtitle="처음이면 자동으로 가입돼요" onClose={onClose}>
      <div className="flex flex-col gap-2.5 pt-5">
        <LoginButtons next={next} />
      </div>
    </Sheet>
  );
}
