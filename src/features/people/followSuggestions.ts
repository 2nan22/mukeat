import type { SupabaseClient } from "@supabase/supabase-js";
import { subjectJosa } from "@/domain/josa";
import type { Referrer } from "@/features/auth/referrer";

// 팔로우할 사람 — 순서와 거르기는 DB 함수 follow_suggestions 한 곳, 여기는 줄을 이유 문구로만
export type FollowSuggestion = { userId: string; nickname: string; why: string; popular: boolean };
type Row = { user_id: string; nickname: string; reason: string; n: number | null; list_name: string | null };

// 사실인 것만 말한다 — 쿠키는 가입 직전에 본 화면만 알아 '보낸 사람' · '링크로 받은'은 쓰지 않음. 모르는 이유 · 빠진 값은 버린다
export function suggestionWhy(row: Pick<Row, "reason" | "n" | "list_name">): string | null {
  const n = row.n ?? 0;
  switch (row.reason) {
    case "ref_list":
      return "가입할 때 본 리스트를 만든 사람이에요";
    case "ref_profile":
      return "가입할 때 본 프로필이에요";
    case "saved_list":
      return "이 사람 리스트를 저장했어요";
    case "liked":
      return n > 0 ? `이 사람 리스트를 ${n}개 좋아했어요` : null;
    case "saved":
      return n > 0 ? `내가 저장한 곳 ${n}곳이 겹쳐요` : null;
    case "list_saved":
      return n > 0 ? `이 사람 리스트에서 ${n}곳을 저장했어요` : null;
    case "rating_three":
      return n > 0 ? `같이 3숟가락 준 곳 ${n}곳` : null;
    case "rating":
      return n > 0 ? `같이 평가한 곳 ${n}곳` : null;
    case "popular":
      return row.list_name ? `'${row.list_name}'${subjectJosa(row.list_name)} 요즘 많이 저장됐어요` : null;
    default:
      return null;
  }
}

export async function getFollowSuggestions(supabase: SupabaseClient, ref: Referrer | null, limit = 10): Promise<FollowSuggestion[]> {
  const { data, error } = await supabase.rpc("follow_suggestions", { p_ref_kind: ref?.kind ?? null, p_ref_id: ref?.id ?? null, p_limit: limit });
  if (error) throw new Error(`팔로우할 사람 조회 실패: ${error.code}`);
  return (data as Row[]).flatMap((r) => {
    const why = suggestionWhy(r);
    return why ? [{ userId: r.user_id, nickname: r.nickname, why, popular: r.reason === "popular" }] : [];
  });
}
