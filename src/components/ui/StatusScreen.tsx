import type { ReactNode } from "react";
import { BackButton } from "@/components/BackButton";
import { MyCharacter } from "@/features/growth/MyCharacter";

// 없는 페이지 · 오류 화면 공통 — 뒤로 버튼으로 온 곳에 돌아갈 수 있게 (바로 열었으면 홈)
export function StatusScreen({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col items-center justify-center gap-3 px-5 text-center">
      <BackButton fallback="/home" className="absolute top-[calc(0.75rem+env(safe-area-inset-top))] left-2" />
      {/* 가장 차가운 화면에 내 캐릭터 — 눈 깜빡임만 (133) */}
      <MyCharacter size={88} calm />
      <h1 className="text-section font-bold">{title}</h1>
      <p className="text-body leading-normal text-muted">{body}</p>
      <div className="flex w-full flex-col gap-2 pt-4">{children}</div>
    </main>
  );
}
