import "server-only";
import { honor } from "@/domain/honor";
import { sendPush } from "@/features/push/send";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { listLikersHref } from "./listHref";

// 리스트 새 좋아요 (174) — 리스트 주인에게. 제목 '새 좋아요', 본문은 사람만(리스트 이름은 잠금 화면에 싣지 않음)
// 같은 리스트는 기기 tag 하나 · 30분에 한 번 · 같은 사람이 취소 뒤 다시 눌러도 알림함 줄이 남아 있는 동안은 한 번 (claim_list_like_push)
// 줄이 없으면 차단한 사이 · 이미 알린 좋아요 등으로 트리거가 건너뛴 것
export async function notifyListLike(likerId: string, listId: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  const { data: list } = await admin.from("lists").select("owner_id").eq("id", listId).maybeSingle();
  const ownerId = list?.owner_id as string | undefined;
  if (!ownerId || ownerId === likerId) return;
  const { data: claimed } = await admin.rpc("claim_list_like_push", { p_actor: likerId, p_owner: ownerId, p_list: listId });
  if (claimed !== true) return;
  // '외 N명'은 주인이 보는 좋아요 수와 같게 — 차단한 사이는 뺀다 (list_reaction_summary 와 같은 기준)
  const { data: blocks } = await admin.from("blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${ownerId},blocked_id.eq.${ownerId}`);
  const blocked = (blocks ?? []).map((b) => (b.blocker_id === ownerId ? b.blocked_id : b.blocker_id) as string);
  let likeCount = admin.from("list_reactions").select("user_id", { count: "exact", head: true }).eq("list_id", listId).eq("kind", "like");
  if (blocked.length > 0) likeCount = likeCount.not("user_id", "in", `(${blocked.join(",")})`);
  const [{ data: actor }, { count: likes }, { count: still }] = await Promise.all([
    admin.from("profiles").select("nickname").eq("id", likerId).maybeSingle(),
    likeCount,
    // 누르자마자 풀었으면 보내지 않는다 (알림함도 이 줄을 숨김)
    admin.from("list_reactions").select("user_id", { count: "exact", head: true }).eq("list_id", listId).eq("user_id", likerId).eq("kind", "like"),
  ]);
  if (!still || !actor) return;
  const who = honor(actor.nickname as string);
  const others = Math.max(0, (likes ?? 1) - 1);
  const body = others > 0 ? `${who} 외 ${others}명이 내 리스트를 좋아해요` : `${who}이 내 리스트를 좋아해요`;
  await sendPush([ownerId], { title: "새 좋아요", body, url: listLikersHref(listId), tag: `list-likes-${listId}` }, "list_like");
}
