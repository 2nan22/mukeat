import type { SupabaseClient } from "@supabase/supabase-js";
import { honor } from "@/domain/honor";

export const MAX_COMPANIONS = 10;

export type VisitMember = { id: string; userId: string | null; nickname: string; guest: boolean; status: "invited" | "accepted" | "declined" };
export type MyVisit = {
  visitId: string;
  isCreator: boolean;
  creatorNickname: string;
  visitedOn: string | null;
  meetupId: string | null;
  myShowInFeed: boolean;
  members: VisitMember[];
};
export type CompanionInput = { userIds: string[]; guests: string[]; showInFeed: boolean };
export type ReceivedTag = { visitId: string; placeId: string; placeName: string; creatorId: string; creatorNickname: string; visitedOn: string | null };

type MyVisitRow = {
  visit_id: string; is_creator: boolean; creator_nickname: string; visited_on: string | null; meetup_id: string | null;
  my_status: string; my_show_in_feed: boolean; members: VisitMember[];
};

// 이 장소에서 내가 들어간 방문 — 내가 만든 것이 맨 앞
export async function getMyVisits(supabase: SupabaseClient, placeId: string): Promise<MyVisit[]> {
  const { data, error } = await supabase.rpc("my_visits", { p_place: placeId });
  if (error) throw new Error(`방문 조회 실패: ${error.code}`);
  return ((data ?? []) as MyVisitRow[]).map((r) => ({
    visitId: r.visit_id,
    isCreator: r.is_creator,
    creatorNickname: r.creator_nickname,
    visitedOn: r.visited_on,
    meetupId: r.meetup_id,
    myShowInFeed: r.my_show_in_feed,
    members: r.members,
  }));
}

export async function getReceivedTags(supabase: SupabaseClient): Promise<ReceivedTag[]> {
  const { data, error } = await supabase.rpc("received_visit_tags");
  if (error) throw new Error(`받은 태그 조회 실패: ${error.code}`);
  return ((data ?? []) as { visit_id: string; place_id: string; place_name: string; creator_id: string; creator_nickname: string; visited_on: string | null }[]).map((r) => ({
    visitId: r.visit_id,
    placeId: r.place_id,
    placeName: r.place_name,
    creatorId: r.creator_id,
    creatorNickname: r.creator_nickname,
    visitedOn: r.visited_on,
  }));
}

// 어느 방문을 고칠지 — visitId(평가 화면에서 고른 약속 방문) › meetupId(그 약속의 방문) › 둘 다 없으면 약속 없는 방문
export type VisitTarget = { visitId?: string | null; meetupId?: string | null; meetupSeq?: number | null };

async function findMyVisit(supabase: SupabaseClient, me: string, placeId: string, target: VisitTarget) {
  const q = supabase.from("visits").select("id, visited_on, meetup_id").eq("created_by", me).eq("place_id", placeId);
  if (target.visitId) return (await q.eq("id", target.visitId).maybeSingle()).data;
  if (target.meetupId) return (await q.eq("meetup_id", target.meetupId).maybeSingle()).data;
  // 약속 없는 방문은 가게마다 하나를 고쳐 쓴다 — 지워진 약속의 방문도 비어 있어 가장 최근 것
  return (await q.is("meetup_id", null).order("created_at", { ascending: false }).limit(1).maybeSingle()).data;
}

// 내가 만든 방문의 함께 간 사람을 고른 대로 맞춘다 — 새로 태그한 사용자 id 를 돌려준다(알림용)
// 약속 방문은 사람을 다 빼도 남긴다(다녀온 곳 기록) · 약속 없는 방문은 사람이 없으면 지운다
export async function syncMyVisit(
  supabase: SupabaseClient,
  me: string,
  placeId: string,
  visitedOn: string | null,
  input: CompanionInput,
  target: VisitTarget = {},
): Promise<{ visitId: string | null; invited: string[] }> {
  const userIds = [...new Set(input.userIds.filter((id) => id !== me))];
  const guests = [...new Set(input.guests.map((g) => g.trim()).filter(Boolean))];
  const found = (await findMyVisit(supabase, me, placeId, target)) as { id: string; visited_on: string | null; meetup_id: string | null } | null;
  if (target.visitId && !found) throw new Error("고칠 방문이 없음");
  const forMeetup = Boolean(target.meetupId || found?.meetup_id);

  if (userIds.length + guests.length === 0 && !forMeetup) {
    if (found) await supabase.from("visits").delete().eq("id", found.id);
    return { visitId: null, invited: [] };
  }

  let visitId = found?.id;
  if (!visitId) {
    const { data, error } = await supabase
      .from("visits")
      .insert({ place_id: placeId, created_by: me, visited_on: visitedOn, meetup_id: target.meetupId ?? null, meetup_seq: target.meetupId ? (target.meetupSeq ?? null) : null })
      .select("id")
      .single();
    if (error || !data) throw new Error(`방문 만들기 실패: ${error?.code}`);
    visitId = data.id as string;
  } else if (!found!.meetup_id && found!.visited_on !== visitedOn) {
    // 약속 방문의 날짜는 약속 날 그대로 — 평가의 방문일은 약속 없는 방문만 따른다
    await supabase.from("visits").update({ visited_on: visitedOn }).eq("id", visitId);
  }

  const { data: rows } = await supabase.from("visit_members").select("id, user_id, guest_name").eq("visit_id", visitId);
  const current = (rows ?? []) as { id: string; user_id: string | null; guest_name: string | null }[];
  const drop = current.filter((m) => m.user_id !== me && (m.user_id ? !userIds.includes(m.user_id) : !guests.includes(m.guest_name ?? "")));
  if (drop.length) await supabase.from("visit_members").delete().in("id", drop.map((m) => m.id));

  const haveUsers = new Set(current.map((m) => m.user_id).filter(Boolean));
  const haveGuests = new Set(current.map((m) => m.guest_name).filter(Boolean));
  const invited = userIds.filter((id) => !haveUsers.has(id));
  const add = [
    ...invited.map((user_id) => ({ visit_id: visitId, user_id, guest_name: null, status: "invited" })),
    ...guests.filter((g) => !haveGuests.has(g)).map((guest_name) => ({ visit_id: visitId, user_id: null, guest_name, status: "accepted" })),
  ];
  if (add.length) {
    const { error } = await supabase.from("visit_members").insert(add);
    if (error) throw new Error(`함께 간 사람 저장 실패: ${error.code}`);
  }
  await supabase.rpc("set_visit_feed", { p_visit: visitId, p_show: input.showInFeed });
  return { visitId, invited };
}

export type MeetupVisit = { visitId: string; placeId: string; placeName: string; isCreator: boolean; myTier: string | null; members: VisitMember[] };

// 이 약속으로 남긴 방문들 — 내가 만들었거나 나를 태그한 것만 (RLS)
export async function getMeetupVisits(supabase: SupabaseClient, me: string, meetupId: string): Promise<MeetupVisit[]> {
  const { data } = await supabase.from("visits").select("id, place_id, created_by, created_at, places(name)").eq("meetup_id", meetupId).order("meetup_seq", { nullsFirst: false }).order("created_at");
  const rows = (data ?? []) as unknown as { id: string; place_id: string; created_by: string; places: { name: string } | null }[];
  if (rows.length === 0) return [];
  const placeIds = [...new Set(rows.map((r) => r.place_id))];
  const [{ data: mine }, details] = await Promise.all([
    supabase.from("user_places").select("place_id, tier").eq("user_id", me).in("place_id", placeIds),
    Promise.all(placeIds.map((id) => getMyVisits(supabase, id))),
  ]);
  const tierOf = new Map(((mine ?? []) as { place_id: string; tier: string }[]).map((r) => [r.place_id, r.tier]));
  const byVisit = new Map(details.flat().map((v) => [v.visitId, v]));
  return rows.map((r) => ({
    visitId: r.id,
    placeId: r.place_id,
    placeName: r.places?.name ?? "",
    isCreator: r.created_by === me,
    myTier: tierOf.get(r.place_id) ?? null,
    members: byVisit.get(r.id)?.members ?? [],
  }));
}

// 함께 간 사람 한 줄 — 거절한 사람은 빼고, 수락 전 사람 수는 따로 (방문 기록 · 약속 뒤 화면 공통)
export function visitPeople(v: MeetupVisit): { names: string; waiting: string | null } {
  const live = v.members.filter((m) => m.status !== "declined");
  if (live.length === 0) return { names: "나 혼자", waiting: null };
  const waiting = live.filter((m) => m.status === "invited").length;
  return {
    names: live.map((m) => (m.guest ? m.nickname : honor(m.nickname))).join(", "),
    waiting: waiting === 0 ? null : waiting === live.length ? "아직 아무도 수락하지 않았어요" : `${waiting}명 수락 전`,
  };
}
