"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { getMyGrowth, publicSnapOf } from "@/features/growth/growth";
import { publishGrowth, setGrowthShown } from "@/features/growth/publish";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cleanAvatarJpeg } from "./avatarImage";

// 프로필 이미지 (139, 사용자 '골랐어도 노출 여부 설정 · 프로필 이미지로 대체') — 캐릭터 · 내 사진 · 이름 글자
// 보이는 것은 캐릭터 보이기(growth_public.shown) › 사진(profiles.avatar_url) › 이름 글자 순이라 셋을 이 두 칸으로 맞춘다
// 사진 파일 · 두 칸은 서버가 확인한 뒤 서비스 키로만 쓴다 (153, 3차 QA T04) — 사용자 키로는 올리기 · 고치기 못 함
export type ProfileImageKind = "character" | "photo" | "initial";
type Result = { error?: string; photoUrl?: string | null };

const BUCKET = "avatars";
const FAILED = "저장하지 못했어요. 다시 시도해 주세요.";
const BAD_PHOTO = "사진을 올리지 못했어요. 다른 사진으로 해 보세요.";

type Server = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type Admin = NonNullable<ReturnType<typeof createSupabaseAdminClient>>;

async function signedIn() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  return { supabase, me, admin: createSupabaseAdminClient() };
}

// 캐릭터를 보일지 — 줄이 없으면 먼저 써야 숨기기를 적을 수 있다
async function showCharacter(supabase: Server, me: string, shown: boolean): Promise<boolean> {
  const counts = await getMyGrowth(supabase).catch(() => null);
  if (counts) await publishGrowth(me, publicSnapOf(counts)).catch(() => {});
  return setGrowthShown(me, shown);
}

function done(photoUrl?: string | null): Result {
  revalidatePath("/my/edit");
  revalidatePath("/my/growth");
  revalidatePath("/my");
  return photoUrl === undefined ? {} : { photoUrl };
}

async function current(admin: Admin, me: string): Promise<{ avatar: string | null; photo: string | null } | null> {
  const { data, error } = await admin.from("profiles").select("avatar_url, photo_path").eq("id", me).single<{ avatar_url: string | null; photo_path: string | null }>();
  return error || !data ? null : { avatar: data.avatar_url, photo: data.photo_path };
}

const newPath = (me: string) => `${me}/${crypto.randomUUID().replaceAll("-", "")}.jpg`;
const publicUrl = (supabase: Server, path: string) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

// 내 폴더에서 지금 사진(keep) 말고는 지운다 — 옛 사진 · 저장 못 한 파일 (153 T04)
async function sweep(admin: Admin, me: string, keep: string | null): Promise<void> {
  const { data, error } = await admin.storage.from(BUCKET).list(me, { limit: 100 });
  if (error) return console.warn("[avatar] 폴더 목록 실패");
  const stale = (data ?? []).map((f) => `${me}/${f.name}`).filter((p) => p !== keep);
  if (stale.length === 0) return;
  const res = await admin.storage.from(BUCKET).remove(stale);
  if (res.error) console.warn("[avatar] 옛 사진 지우기 실패: count=%d", stale.length);
}

// 기기에서 줄인 사진을 받아 확인 · 메타데이터를 떼고 서버가 올린다 — 옛 사진은 지운다 (올린 사진은 하나만 남김)
export async function saveAvatar(form: FormData): Promise<Result> {
  const { supabase, me, admin } = await signedIn();
  if (!admin) return { error: FAILED };
  const file = form.get("photo");
  if (!(file instanceof Blob)) return { error: BAD_PHOTO };
  const body = cleanAvatarJpeg(new Uint8Array(await file.arrayBuffer()));
  if (!body) return { error: BAD_PHOTO };
  const path = newPath(me);
  const up = await admin.storage.from(BUCKET).upload(path, body, { contentType: "image/jpeg" });
  if (up.error) return { error: FAILED };
  const { error } = await admin.from("profiles").update({ avatar_url: path, photo_path: path }).eq("id", me);
  if (error) {
    if ((await admin.storage.from(BUCKET).remove([path])).error) console.warn("[avatar] 저장 못 한 사진 지우기 실패");
    return { error: FAILED };
  }
  await sweep(admin, me, path);
  if (!(await showCharacter(supabase, me, false))) return { error: FAILED };
  return done(publicUrl(supabase, path));
}

// 보이던 사진을 감춘다 — 파일 이름을 새로 바꿔 한 번 보였던 공개 주소를 끊고 사진은 남긴다 (153, 3차 QA T05 · 결정 D1 A)
async function hidePhoto(admin: Admin, me: string, photo: string): Promise<string | null> {
  const next = newPath(me);
  const moved = await admin.storage.from(BUCKET).move(photo, next);
  if (moved.error) return null;
  const { error } = await admin.from("profiles").update({ avatar_url: null, photo_path: next }).eq("id", me);
  if (!error) return next;
  if ((await admin.storage.from(BUCKET).move(next, photo)).error) console.warn("[avatar] 이름 되돌리기 실패");
  return null;
}

// 셋 중 고르기 — 사진은 올린 것이 있을 때만. 이름 글자 · 캐릭터를 골라도 올린 사진은 남긴다 (144)
// 남긴 사진의 새 주소를 돌려준다 — 시트 미리보기가 끊긴 옛 주소를 들고 있지 않게
export async function chooseProfileImage(kind: ProfileImageKind): Promise<Result> {
  const { supabase, me, admin } = await signedIn();
  if (!admin) return { error: FAILED };
  const now = await current(admin, me);
  if (!now) return { error: FAILED };
  let photo = now.photo;
  if (kind === "photo") {
    if (!photo) return { error: "먼저 사진을 올려 주세요." };
    if (now.avatar !== photo) {
      const { error } = await admin.from("profiles").update({ avatar_url: photo }).eq("id", me);
      if (error) return { error: FAILED };
    }
  } else if (now.avatar && now.avatar === photo) {
    photo = await hidePhoto(admin, me, photo);
    if (!photo) return { error: FAILED };
  } else if (now.avatar) {
    // 올린 사진과 다른 경로가 남은 옛 줄 — 칸만 비운다
    const { error } = await admin.from("profiles").update({ avatar_url: null }).eq("id", me);
    if (error) return { error: FAILED };
  }
  if (!(await showCharacter(supabase, me, kind === "character"))) return { error: FAILED };
  return done(photo ? publicUrl(supabase, photo) : null);
}

// 올린 사진 지우기 — 사진이 보이던 중이면 이름 글자로
export async function removePhoto(): Promise<Result> {
  const { me, admin } = await signedIn();
  if (!admin) return { error: FAILED };
  const now = await current(admin, me);
  if (!now) return { error: FAILED };
  if (!now.photo && !now.avatar) return done(null);
  const { error } = await admin.from("profiles").update({ avatar_url: null, photo_path: null }).eq("id", me);
  if (error) return { error: FAILED };
  await sweep(admin, me, null);
  return done(null);
}
