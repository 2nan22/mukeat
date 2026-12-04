import { PageLoader } from "@/components/ui/EatingLoader";
import { AppHeader } from "@/components/AppHeader";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SIGNED_OUT_HOME } from "@/features/auth/paths";
import { ProfileForm } from "@/features/profile/ProfileForm";
import { ProfileImagePicker } from "@/features/profile/ProfileImagePicker";
import { getBio, getPerson } from "@/features/social/social";
import { CHARACTER_INFO, isCharacterId } from "@/components/growth/Character";
import { getMyGrowth, publicSnapOf } from "@/features/growth/growth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "프로필 수정" };

export default function EditProfilePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <AppHeader kind="back" fallback="/my" title="프로필 수정" />
      <Suspense fallback={<PageLoader />}>
        <EditLoader />
      </Suspense>
    </main>
  );
}

async function EditLoader() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) redirect(SIGNED_OUT_HOME);
  const [person, bio, growth, shown, photo, profile] = await Promise.all([
    getPerson(supabase, me),
    getBio(supabase, me),
    getMyGrowth(supabase),
    supabase.from("growth_public").select("shown").eq("user_id", me).maybeSingle<{ shown: boolean }>(),
    supabase.rpc("my_photo_path"),
    supabase.from("profiles").select("avatar_url").eq("id", me).single<{ avatar_url: string | null }>(),
  ]);
  // 시트 미리보기는 숨겨 둔 캐릭터도 지금 모습으로 — 안 고른 사람은 상구 (139)
  const snap = publicSnapOf(growth);
  const photoPath = typeof photo.data === "string" ? photo.data : null;
  const photoUrl = photoPath ? supabase.storage.from("avatars").getPublicUrl(photoPath).data.publicUrl : null;
  // 줄이 없으면(아직 아무것도 안 함) 기본은 캐릭터 보이기 (139) · 사진을 남겨 둔 채 이름 글자일 수 있다 (144)
  const kind = (shown.data?.shown ?? true) ? "character" : profile.data?.avatar_url ? "photo" : "initial";
  return (
    <>
      <ProfileImagePicker
        me={me}
        nickname={person?.nickname ?? ""}
        initial={kind}
        character={{ character: snap.character, stage: snap.stage, branch: snap.branch, level: snap.level }}
        characterName={isCharacterId(snap.character) ? CHARACTER_INFO[snap.character].name : ""}
        photoUrl={photoUrl}
      />
      <ProfileForm nickname={person?.nickname ?? ""} bio={bio} />
    </>
  );
}
