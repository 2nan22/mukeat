import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import StartPage from "./page";
import { LoginErrorNotice } from "@/features/onboarding/LoginErrorNotice";

// 그린 화면을 시험마다 내린다 — 남은 React 예약 작업이 시험 환경이 내려간 뒤 돌면 'window is not defined'
afterEach(cleanup);

describe("시작하기 화면", () => {
  it("카카오 · 구글 · 네이버 모두 로그인 라우트로 간다", async () => {
    // Suspense 안 비동기 부분(searchParams)이 다 풀릴 때까지 act 안에서 기다린 뒤 단정
    await act(async () => {
      render(<StartPage params={Promise.resolve({})} searchParams={Promise.resolve({})} />);
    });
    expect(screen.getByRole("link", { name: /카카오로 시작하기/ }).getAttribute("href")).toBe("/auth/login/kakao");
    expect(screen.getByRole("link", { name: /Google로 시작하기/ }).getAttribute("href")).toBe("/auth/login/google");
    expect(screen.getByRole("link", { name: /네이버로 시작하기/ }).getAttribute("href")).toBe("/auth/login/naver");
  });
});

describe("LoginErrorNotice", () => {
  it("로그인 실패로 돌아오면(원인 무관) 안내를 보인다", async () => {
    const { unmount } = render(await LoginErrorNotice({ searchParams: Promise.resolve({ error: "login" }) }));
    expect(screen.getByRole("alert").textContent).toContain("로그인에 실패했어요");
    unmount();

    expect(await LoginErrorNotice({ searchParams: Promise.resolve({}) })).toBeNull();
    render(await LoginErrorNotice({ searchParams: Promise.resolve({ error: "invalid_request" }) }));
    expect(screen.getByRole("alert").textContent).toContain("로그인에 실패했어요");
  });
});
