import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";

// 원본 기록(import_sources · imported_items)은 서버만 쓴다 — 사용자 키로 실패 횟수를 되돌리거나 가짜 원본 줄로 성장 점수를 얻지 못하게. userId 는 부르는 쪽이 로그인으로 확인한 값
export function importSourcesWriter(client: SupabaseClient): SupabaseClient {
  return createSupabaseAdminClient() ?? client;
}
