"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { PageLoader } from "@/components/ui/EatingLoader";

// 이미 지난 단계 화면에 뒤로가기로 돌아왔을 때 — 기록을 바꿔 끼워 같은 화면이 쌓이지 않게 (152, 3차 QA T10)
// 서버 redirect 는 뒤로가기 도착에서 새 기록을 쌓아, 한 번 더 뒤로 가도 같은 화면으로 돌아왔다
export function ReplaceTo({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => router.replace(href), [router, href]);
  return <PageLoader />;
}
