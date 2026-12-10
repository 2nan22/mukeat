import { isCronAuthorized } from "@/lib/cron/authorized";
import { CLOSURE_BUDGET_MS, runClosureCheck } from "@/features/closure/runClosureCheck";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

// 매일 새벽 Vercel Cron 이 부른다 — Authorization: Bearer <CRON_SECRET> 일 때만
// 300초 = 정리(DB만) + 외부 확인 예산 200초 + 예산 끝에 걸린 요청 10초(timedFetch) + 판정 쓰기 여유
export const maxDuration = 300;

export async function GET(request: Request): Promise<Response> {
  const started = Date.now();
  if (!isCronAuthorized(request.headers.get("authorization"))) return new Response("Unauthorized", { status: 401 });
  const admin = createSupabaseAdminClient();
  if (!admin) return Response.json({ ok: false, error: "서비스 키 없음" }, { status: 500 });
  // 개인정보 정리를 외부 확인보다 먼저 — 외부가 늦어 함수가 잘려도 그날 정리는 돈다
  // 끝났거나 지난 약속의 위치 기록
  const cleaned = await admin.rpc("cleanup_meetup_points");
  console.info("[cron meetup-cleanup]", JSON.stringify({ deleted: cleaned.data ?? null, error: cleaned.error?.code ?? null }));
  // 90일 지난 알림
  const oldNotes = await admin.rpc("cleanup_notifications");
  console.info("[cron notifications-cleanup]", JSON.stringify({ deleted: oldNotes.data ?? null, error: oldNotes.error?.code ?? null }));
  // 30일 지난 대중교통 구간 · 90일 지난 호출 수 (86, 처리방침 제11조)
  const oldLegs = await admin.from("transit_legs").delete({ count: "exact" }).lt("fetched_at", new Date(Date.now() - 30 * 86_400_000).toISOString());
  console.info("[cron transit-cleanup]", JSON.stringify({ deleted: oldLegs.count ?? null, error: oldLegs.error?.code ?? null }));
  const oldUsage = await admin.from("api_usage").delete({ count: "exact" }).lt("day", new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10));
  console.info("[cron api-usage-cleanup]", JSON.stringify({ deleted: oldUsage.count ?? null, error: oldUsage.error?.code ?? null }));

  const result = await runClosureCheck(admin, undefined, started + CLOSURE_BUDGET_MS);
  console.info("[cron closure-check]", JSON.stringify({ ok: result.ok, checked: result.checked, closed: result.closed, reopened: result.reopened, detail: result.detail, error: result.error, ms: Date.now() - started }));
  return Response.json(result, { status: result.ok ? 200 : 500 });
}
