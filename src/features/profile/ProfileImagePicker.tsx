"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AvatarFace, forgetAvatarLook } from "@/components/ui/Avatar";
import { Toast } from "@/components/ui/Toast";
import type { AvatarLook } from "@/features/growth/actions";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useBackClose } from "@/lib/nav/useBackClose";
import { chooseProfileImage, removePhoto, saveAvatar, type ProfileImageKind } from "./avatarActions";

const EDGE = 320;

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

type CharacterLook = Extract<AvatarLook, { character: string }>;

const STATE: Record<ProfileImageKind, string> = {
  character: "캐릭터와 레벨이 프로필에 보여요",
  photo: "내 사진이 보여요. 캐릭터와 레벨은 숨겼어요",
  initial: "닉네임 첫 글자가 보여요. 캐릭터와 레벨은 숨겼어요",
};

function CameraIcon({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

// 프로필 이미지 (144 A안, Fable 팀장 시안 https://claude.ai/artifact/5AV94dkGnVZ9gft5ybC4vF) — 가운데 큰 원을 누르면
// 캐릭터 · 내 사진 · 이름 글자를 실제 모습으로 견주는 시트. 고르면 바로 저장 · 올린 사진은 이름 글자를 골라도 남는다
export function ProfileImagePicker({ me, nickname, initial, character, characterName, photoUrl }: { me: string; nickname: string; initial: ProfileImageKind; character: CharacterLook; characterName: string; photoUrl: string | null }) {
  const [kind, setKind] = useState(initial);
  const [photo, setPhoto] = useState(photoUrl);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  // 레벨 화면 '프로필 이미지' 줄에서 오면 시트를 바로 연다 (148) — 주소에서는 지움
  // 라우터로 지워야 저장(서버 액션) 뒤 ?pick=image 가 되살아나지 않는다. 시트는 주소가 바뀐 뒤 연다 —
  // 열 때 쌓는 기록(useBackClose)을 라우터의 replace 가 덮지 않게 (156, 3차 QA T11)
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const openAfterClear = useRef(false);
  const picking = params.get("pick") === "image";
  useEffect(() => {
    if (picking) {
      openAfterClear.current = true;
      const rest = new URLSearchParams(params);
      rest.delete("pick");
      const q = rest.toString();
      router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
      return;
    }
    if (!openAfterClear.current) return;
    const t = setTimeout(() => {
      openAfterClear.current = false;
      setOpen(true);
    }, 0);
    return () => clearTimeout(t);
  }, [picking, params, pathname, router]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const lookOf = (k: ProfileImageKind): AvatarLook | null => (k === "character" ? character : k === "photo" && photo ? { photo } : null);

  function changed(next: ProfileImageKind) {
    setError(null);
    setKind(next);
    setToast("프로필 이미지를 바꿨어요");
    forgetAvatarLook(me);
  }

  function pick(next: ProfileImageKind) {
    if (next === "photo" && !photo) return fileRef.current?.click();
    if (next === kind) return;
    start(async () => {
      const res = await chooseProfileImage(next);
      if (res.error) return setError(res.error);
      changed(next);
    });
  }

  function upload(file: File | undefined) {
    if (!file) return;
    start(async () => {
      try {
        const body = await squareJpeg(file);
        const path = `${me}/${Date.now().toString(36)}.jpg`;
        const supabase = createSupabaseBrowserClient();
        const up = await supabase.storage.from("avatars").upload(path, body, { contentType: "image/jpeg" });
        if (up.error) throw new Error(up.error.message);
        const res = await saveAvatar(path);
        if (res.error) return setError(res.error);
        setPhoto(supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl);
        changed("photo");
      } catch {
        setError("사진을 올리지 못했어요. 다른 사진으로 해 보세요.");
      }
    });
  }

  function erase() {
    start(async () => {
      const res = await removePhoto();
      if (res.error) return setError(res.error);
      setPhoto(null);
      if (kind === "photo") setKind("initial");
      setError(null);
      setToast("사진을 지웠어요");
      forgetAvatarLook(me);
    });
  }

  return (
    <section className="flex flex-col items-center px-5 pt-3 pb-4">
      <button type="button" onClick={() => setOpen(true)} aria-label="프로필 이미지 바꾸기" className="relative rounded-full">
        <AvatarFace name={nickname} size={96} look={lookOf(kind)} />
        <span aria-hidden="true" className="absolute -right-0.5 -bottom-0.5 flex size-8 items-center justify-center rounded-full border-2 border-white bg-ink text-white">
          <CameraIcon />
        </span>
      </button>
      <button type="button" onClick={() => setOpen(true)} className="flex h-11 items-center text-meta font-bold text-ink">
        프로필 이미지 바꾸기
      </button>
      <p className="-mt-1 text-meta text-muted">{STATE[kind]}</p>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => (upload(e.target.files?.[0]), (e.target.value = ""))} />
      {open && (
        <ImageSheet onClose={() => setOpen(false)}>
          <h2 id="avatar-title" className="pt-2 text-section font-bold tracking-[-0.02em]">
            프로필 이미지
          </h2>
          <p className="text-meta text-muted">{kind === "character" ? "사진이나 이름 글자로 바꾸면 캐릭터와 레벨은 보이지 않아요" : "지금은 캐릭터와 레벨이 보이지 않아요"}</p>
          <div role="radiogroup" aria-labelledby="avatar-title" className="grid grid-cols-3 gap-2 pt-3">
            <Tile on={kind === "character"} disabled={pending} onClick={() => pick("character")} label="캐릭터" sub={`Lv.${character.level} ${characterName}`}>
              <AvatarFace name={nickname} size={64} look={character} />
            </Tile>
            <Tile on={kind === "photo"} disabled={pending} onClick={() => pick("photo")} label="내 사진" sub={photo ? "올린 사진" : "앨범에서 고르기"}>
              {photo ? (
                <AvatarFace name={nickname} size={64} look={{ photo }} />
              ) : (
                <span className="flex size-16 items-center justify-center rounded-full border-[1.5px] border-dashed border-line-strong text-muted">
                  <CameraIcon size={24} />
                </span>
              )}
            </Tile>
            <Tile on={kind === "initial"} disabled={pending} onClick={() => pick("initial")} label="이름 글자" sub="닉네임 첫 글자">
              <AvatarFace name={nickname} size={64} look={null} />
            </Tile>
          </div>
          {photo && (
            <div className="mt-2 flex flex-col border-t border-line">
              <button type="button" disabled={pending} onClick={() => fileRef.current?.click()} className="flex min-h-13 items-center gap-3 border-b border-line text-body">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 16l5-5 4 4 3-3 6 6" />
                </svg>
                다른 사진으로 바꾸기
              </button>
              <button type="button" disabled={pending} onClick={erase} className="flex min-h-13 items-center gap-3 border-b border-line text-body text-danger">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />
                </svg>
                사진 지우기
              </button>
            </div>
          )}
          {pending && <p className="pt-2 text-meta text-muted">저장하는 중</p>}
          {error && (
            <p role="alert" className="pt-2 text-meta text-danger">
              {error}
            </p>
          )}
          <button type="button" onClick={() => setOpen(false)} className="mt-3 h-12 rounded-[12px] bg-surface text-body font-bold">
            닫기
          </button>
        </ImageSheet>
      )}
      {toast && !open && <Toast message={toast} place="top" duration={2500} onClose={() => setToast(null)} />}
    </section>
  );
}

function Tile({ on, disabled, onClick, label, sub, children }: { on: boolean; disabled: boolean; onClick: () => void; label: string; sub: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      disabled={disabled}
      onClick={onClick}
      className={`relative flex min-h-32 flex-col items-center gap-2 rounded-[16px] border-[1.5px] px-1 pt-3.5 pb-3 ${on ? "border-ink" : "border-line"}`}
    >
      {on && (
        <span aria-hidden="true" className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-ink text-white">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12l5 5 9-10" />
          </svg>
        </span>
      )}
      {children}
      <span className="flex flex-col items-center">
        <span className={`text-meta ${on ? "font-bold text-ink" : "font-semibold text-ink-2"}`}>{label}</span>
        <span className="text-caption text-muted">{sub}</span>
      </span>
    </button>
  );
}

function ImageSheet({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => sheet.current?.focus(), []);
  useBackClose(true, onClose);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45" onClick={onClose}>
      <section
        ref={sheet}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="avatar-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="flex w-full max-w-[480px] flex-col gap-1 rounded-t-[20px] bg-white px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] outline-none"
      >
        <span aria-hidden="true" className="mx-auto block h-1 w-9 rounded-full bg-line-strong" />
        {children}
      </section>
    </div>,
    document.body,
  );
}
