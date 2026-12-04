"use client";

import { useRef, useState, useTransition } from "react";
import { Avatar, forgetAvatarLook } from "@/components/ui/Avatar";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { chooseProfileImage, saveAvatar, type ProfileImageKind } from "./avatarActions";

const EDGE = 320;
const OPTIONS: [ProfileImageKind, string][] = [
  ["character", "캐릭터"],
  ["photo", "내 사진"],
  ["initial", "이름 글자"],
];

// 가운데를 정사각으로 잘라 320px JPEG — 원본 · 위치 정보(EXIF)는 올리지 않는다
async function squareJpeg(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(EDGE, side);
  canvas.getContext("2d")!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("사진 변환 실패"))), "image/jpeg", 0.85));
}

// 프로필 이미지 고르기 (139) — 캐릭터 · 내 사진 · 이름 글자. 고르면 바로 저장
export function ProfileImagePicker({ me, nickname, initial, hasPhoto }: { me: string; nickname: string; initial: ProfileImageKind; hasPhoto: boolean }) {
  const [kind, setKind] = useState(initial);
  const [photo, setPhoto] = useState(hasPhoto);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  function pick(next: ProfileImageKind) {
    if (next === "photo" && !photo) return fileRef.current?.click();
    if (next === kind) return;
    const prev = kind;
    setKind(next);
    start(async () => {
      const res = await chooseProfileImage(next);
      if (res.error) {
        setKind(prev);
        return setError(res.error);
      }
      setError(null);
      if (next === "initial") setPhoto(false);
      forgetAvatarLook(me);
    });
  }

  function upload(file: File | undefined) {
    if (!file) return;
    start(async () => {
      try {
        const body = await squareJpeg(file);
        const path = `${me}/${Date.now().toString(36)}.jpg`;
        const up = await createSupabaseBrowserClient().storage.from("avatars").upload(path, body, { contentType: "image/jpeg" });
        if (up.error) throw new Error(up.error.message);
        const res = await saveAvatar(path);
        if (res.error) return setError(res.error);
        setError(null);
        setPhoto(true);
        setKind("photo");
        forgetAvatarLook(me);
      } catch {
        setError("사진을 올리지 못했어요. 다른 사진으로 해 보세요.");
      }
    });
  }

  return (
    <section className="flex flex-col gap-3 px-5 pt-2 pb-6">
      <h2 className="text-meta font-bold">프로필 이미지</h2>
      <div className="flex items-center gap-4">
        <Avatar name={nickname} size={56} userId={me} />
        <div role="radiogroup" aria-label="프로필 이미지" className="grid flex-1 grid-cols-3 gap-1.5">
          {OPTIONS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={kind === value}
              disabled={pending}
              onClick={() => pick(value)}
              className={`h-11 rounded-full text-meta font-semibold ${kind === value ? "bg-ink text-white" : "bg-surface text-ink-2"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => (upload(e.target.files?.[0]), (e.target.value = ""))} />
      {photo && (
        <button type="button" disabled={pending} onClick={() => fileRef.current?.click()} className="self-start text-meta font-semibold text-ink-2 underline underline-offset-2">
          다른 사진 올리기
        </button>
      )}
      <p className="text-caption leading-normal text-muted">{pending ? "저장하는 중" : kind === "character" ? "캐릭터와 레벨이 다른 사람에게도 보여요." : "캐릭터와 레벨은 다른 사람에게 보이지 않아요."}</p>
      {error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
