"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { characterSrc, isCharacterId } from "@/components/growth/Character";
import { avatarFit } from "@/components/growth/characterFit";
import type { Branch } from "@/domain/growth";
import { avatarLooks, type AvatarLook } from "@/features/growth/actions";

// 닉네임마다 정해진 파스텔 색 — 회색 원보다 사람을 구분하기 쉽다
const PALETTE = [
  "bg-[#ffe8d9] text-[#9a3b0b]",
  "bg-[#e3f1ff] text-[#1d4f8a]",
  "bg-[#e6f6ea] text-[#24683a]",
  "bg-[#f3e8ff] text-[#6232a0]",
  "bg-[#fff3c9] text-[#7a5800]",
  "bg-[#ffe3e8] text-[#a02a45]",
];

const SIZE = {
  24: "size-6 text-[11px]",
  28: "size-7 text-[12px]",
  32: "size-8 text-[13px]",
  40: "size-10 text-[15px]",
  56: "size-14 text-[20px]",
  64: "size-16 text-[23px]",
  96: "size-24 text-[34px]",
} as const;

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return h;
}

// 프로필 캐릭터 모습 (134, 사용자 '개인 프로필 이미지에 캐릭터') — 화면에 나온 사람들을 한 번에 묶어 부르고 이 탭 동안 기억
// 모습을 받기 전 · 캐릭터를 숨긴 사람은 지금처럼 첫 글자
const looks = new Map<string, AvatarLook | null>();
const waiting = new Set<string>();
const listeners = new Set<() => void>();
let timer: number | null = null;

// 한 번에 200명까지 받는 액션이라 나눠 부른다 (154, 3차 QA T14 — 넘는 사람이 그 탭에서 계속 첫 글자이던 것)
const CHUNK = 200;
// 모습 줄이 없어 서버가 뒤에서 채우는 사람은 첫 응답에 빠진다 — 그런 사람만 이 탭에서 한 번 더 묻는다 (154, T13)
const RETRY_MS = 1500;
const retried = new Set<string>();

function flush() {
  timer = null;
  const ids = [...waiting];
  waiting.clear();
  const parts: string[][] = [];
  for (let i = 0; i < ids.length; i += CHUNK) parts.push(ids.slice(i, i + CHUNK));
  for (const part of parts) {
    avatarLooks(part)
      .then((got) => {
        const again: string[] = [];
        for (const id of part) {
          looks.set(id, got[id] ?? null);
          if (!got[id] && !retried.has(id)) again.push(id);
        }
        if (again.length > 0) window.setTimeout(() => retry(again), RETRY_MS);
      })
      .catch(() => {
        for (const id of part) looks.set(id, null);
      })
      .finally(() => listeners.forEach((l) => l()));
  }
}

function retry(ids: string[]) {
  for (const id of ids) {
    retried.add(id);
    looks.delete(id);
    want(id);
  }
}

function want(id: string) {
  if (looks.has(id) || waiting.has(id)) return;
  waiting.add(id);
  timer ??= window.setTimeout(flush, 30);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

// 내 모습이 바뀌면(캐릭터 고르기 · 보이기 끄기 · 사진) 이 탭의 기억을 지운다
export function forgetAvatarLook(id: string) {
  looks.delete(id);
  // 이름 글자(null)였다가 지우면 화면 값이 그대로라 다시 부르지 않는다 — 여기서 바로 다시 받는다 (139)
  want(id);
  listeners.forEach((l) => l());
}

// 서버가 화면을 그릴 때 함께 받은 모습 (154, 3차 QA T13) — 첫 글자로 그렸다가 캐릭터로 바뀌는 깜빡임을 없앤다
// 여기 있는 사람은 다시 부르지 않고, 이 탭에서 내 모습을 바꾸면(forgetAvatarLook) 새로 받은 값이 앞선다
const Seeded = createContext<Record<string, AvatarLook>>({});

export function AvatarLooksProvider({ looks: seeded, children }: { looks: Record<string, AvatarLook>; children: ReactNode }) {
  const parent = useContext(Seeded);
  return <Seeded.Provider value={{ ...parent, ...seeded }}>{children}</Seeded.Provider>;
}

export function Avatar({ name, size = 40, userId }: { name: string; size?: keyof typeof SIZE; userId?: string | null }) {
  const seeded = useContext(Seeded);
  const stored = useSyncExternalStore(subscribe, () => (userId && looks.has(userId) ? looks.get(userId) : undefined), () => undefined);
  const fromServer = userId ? seeded[userId] : undefined;
  const look = stored !== undefined ? stored : (fromServer ?? null);
  useEffect(() => {
    if (userId && !fromServer) want(userId);
  }, [userId, look, fromServer]);
  return <AvatarFace name={name} size={size} look={look} />;
}

// 정해 준 모습 그대로 — 프로필 이미지 고르기 미리보기(144)도 같은 그림
export function AvatarFace({ name, size = 40, look }: { name: string; size?: keyof typeof SIZE; look: AvatarLook | null }) {
  const tone = PALETTE[hash(name) % PALETTE.length];
  // 캐릭터를 끄고 올린 사진 (139)
  if (look && "photo" in look) {
    return (
      <span aria-hidden="true" className={`relative flex shrink-0 overflow-hidden rounded-full bg-surface ${SIZE[size]}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 320px 작은 사진 · 저장소 주소 그대로 */}
        <img src={look.photo} alt="" className="size-full object-cover" />
      </span>
    );
  }
  if (look && isCharacterId(look.character)) {
    const branch = (look.branch as Branch | null) ?? null;
    const src = characterSrc(look.character, look.stage, branch);
    return (
      // 단계마다 몸 크기 · 자리가 달라 그림마다 잰 영역으로 원 가운데에 맞춘다
      <span aria-hidden="true" className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full ${SIZE[size]} ${tone}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 작은 SVG */}
        <img src={src} alt="" className="absolute inset-0 size-full object-contain" style={{ transform: avatarFit(look.character, look.stage, branch) }} />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${SIZE[size]} ${tone}`}>
      {name.slice(0, 1)}
    </span>
  );
}
