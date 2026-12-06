import "server-only";
import { avatarLooks, type AvatarLook } from "./actions";

// 서버가 화면을 그릴 때 프로필 원 모습도 함께 (154, 3차 QA T13) — 첫 글자로 그렸다가 캐릭터로 바뀌지 않게
// 화면마다 한 번 묶어 부르는 것은 그대로 · 실패하면 빈 값(그 원만 화면에서 다시 부름)
export async function seedAvatarLooks(ids: (string | null | undefined)[]): Promise<Record<string, AvatarLook>> {
  const clean = ids.filter((id): id is string => Boolean(id));
  if (clean.length === 0) return {};
  return avatarLooks(clean).catch((e: unknown) => {
    console.warn("[growth] 프로필 원 모습 조회 실패: %s", e instanceof Error ? e.message : "unknown");
    return {};
  });
}
