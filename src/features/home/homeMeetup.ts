import type { SupabaseClient } from "@supabase/supabase-js";
import { autoMeetupTitle, PURPOSE_LABEL, type Purpose } from "@/domain/meetup";
import { meetShort } from "@/domain/meetTime";

// 홈 약속 칸 (96) — 답하지 않은 초대 · 다음 약속
export type HomeMeetup = {
  invites: { count: number; meetupId: string | null; host: string | null };
  // others: 나를 뺀 참여자 별명
  next: { id: string; title: string | null; purpose: Purpose; startsAt: string | null; others: string[] } | null;
};

type InviteRow = { meetup_id: string; meetups: { host: { nickname: string } | null } | null };
type MemberRow = { meetup_id: string; meetups: { id: string; title: string | null; purpose: Purpose; starts_at: string | null; ends_at: string | null; meetup_members: { user_id: string; profiles: { nickname: string } | null }[] } | null };

// 끝난 지(끝 시각 없으면 시작 시각부터) 3시간 안 약속까지는 '진행 중'으로 둔다 — 만나는 중에 홈을 열어도 보이게
const GRACE_MS = 3 * 3600_000;

export async function getHomeMeetup(supabase: SupabaseClient, me: string, now = Date.now()): Promise<HomeMeetup> {
  const nowIso = new Date(now).toISOString();
  const [invites, mine] = await Promise.all([
    supabase
      .from("meetup_invites")
      .select("meetup_id, meetups!inner(status, expires_at, host:profiles!meetups_host_id_fkey(nickname))", { count: "exact" })
      .eq("user_id", me)
      .eq("meetups.status", "open")
      .gt("meetups.expires_at", nowIso)
      .order("created_at", { ascending: false })
      .limit(1)
      .returns<InviteRow[]>(),
    supabase
      .from("meetup_members")
      .select("meetup_id, meetups!inner(id, title, purpose, starts_at, ends_at, status, expires_at, meetup_members(user_id, profiles(nickname)))")
      .eq("user_id", me)
      .eq("meetups.status", "open")
      .gt("meetups.expires_at", nowIso)
      .limit(50)
      .returns<MemberRow[]>(),
  ]);
  const first = invites.data?.[0];
  const open = (mine.data ?? []).flatMap((r) => (r.meetups ? [r.meetups] : []));
  // 시각이 정해진 가까운 약속 먼저, 시간 미정은 그 뒤
  const upcoming = open
    .filter((m) => !m.starts_at || new Date(m.ends_at ?? m.starts_at).getTime() > now - GRACE_MS)
    .sort((a, b) => (a.starts_at ? new Date(a.starts_at).getTime() : Infinity) - (b.starts_at ? new Date(b.starts_at).getTime() : Infinity))[0];
  const others = (upcoming?.meetup_members ?? []).flatMap((m) => (m.user_id !== me && m.profiles ? [m.profiles.nickname] : []));
  return {
    invites: { count: invites.count ?? 0, meetupId: first?.meetup_id ?? null, host: first?.meetups?.host?.nickname ?? null },
    next: upcoming ? { id: upcoming.id, title: upcoming.title, purpose: upcoming.purpose, startsAt: upcoming.starts_at, others } : null,
  };
}

// 도구 알약 셋 — 주황은 하나: 기본은 뭐 먹지, 저장 0곳이면 가져오기 카드가 주황이라 셋 모두 회색 (가져오기는 리스트 탭 · 내 정보에서)
export type ToolTile = { href: string; icon: "eat" | "people" | "list" | "import"; title: string; primary: boolean };

// 도구 네 칸 (128 으로 되돌림, 사용자 2026-12-09 '알약이 거르기 버튼 같다') — 주황은 하나: 기본 뭐 먹지, 저장 0곳이면 가져오기 카드가 주황이라 모두 회색
// 저장 0곳이면 가져오기 칸은 뺀다 — 바로 위 가져오기 카드와 같은 곳이라
export function homeTools({ empty }: { empty: boolean }): ToolTile[] {
  const tools: ToolTile[] = [
    { href: "/eat", icon: "eat", title: "뭐 먹지", primary: !empty },
    { href: "/meet/new", icon: "people", title: "약속 잡기", primary: false },
    { href: "/lists/new", icon: "list", title: "새 리스트", primary: false },
  ];
  return empty ? tools : [...tools, { href: "/import", icon: "import", title: "가져오기", primary: false }];
}

// 알림 — 답할 것(초대 · 함께 방문 요청)이 먼저, 다음 약속은 그 뒤 · 홈은 첫 줄만 보이고 나머지는 '외 N개'
export type HomeNotice = { href: string; text: string; answer: boolean };

export function homeNotices({ meetup, visitTags, now = Date.now() }: { meetup: HomeMeetup; visitTags: number; now?: number }): HomeNotice[] {
  const out: HomeNotice[] = [];
  const { invites, next } = meetup;
  if (invites.count > 0) {
    const one = invites.count === 1;
    out.push({
      href: one && invites.meetupId ? `/meet/${invites.meetupId}` : "/meet",
      text: one && invites.host ? `${invites.host}님이 약속에 초대했어요` : `받은 약속 초대 ${invites.count}개`,
      answer: true,
    });
  }
  if (visitTags > 0) out.push({ href: "/visits", text: `함께 방문 요청 ${visitTags}개`, answer: true });
  if (next) {
    const when = meetShort(next.startsAt, now);
    // 이름이 없으면 상세 · 목록과 같은 자동 이름
    const title = next.title ?? autoMeetupTitle(PURPOSE_LABEL[next.purpose], next.others);
    out.push({ href: `/meet/${next.id}`, text: `${when ? `${when.day} ${when.part} ${when.clock}` : "시간 미정"}, ${title}`, answer: false });
  }
  return out;
}
