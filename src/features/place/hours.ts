import { cacheLife } from "next/cache";
import { z } from "zod";
import { parseDayDesc, type OpenDay, type WeeklyHours } from "@/domain/openHours";
import { KAKAO_FOLDER } from "@/features/import/kakao/config";
import { fetchOrThrow, findKakaoPlaceId, type Target } from "./menu";

// 영업시간 (143, 사용자 '영업시간 · 영업 여부 · 휴일') — 카카오맵 장소 정보의 오늘부터 7일 · 정기 휴무 안내
// 메뉴와 같은 장소 정보에서 읽고 한 시간 캐시 · 지금 상태는 그릴 때 계산(domain/openHours) · 교체 지점 이 파일
export type OpenHours = { days: OpenDay[]; weekly: WeeklyHours[]; offInfo: string | null; url: string };

const DaySchema = z.object({
  day_of_the_week_desc: z.string(),
  on_days: z.object({ start_end_time_desc: z.string().nullable().optional(), break_times_desc: z.array(z.string()).nullable().optional(), last_order_times_desc: z.array(z.string()).nullable().optional() }).nullable().optional(),
  off_days_desc: z.string().nullable().optional(),
});

const HoursSchema = z.object({
  open_hours: z
    .object({
      week_from_today: z.object({ week_periods: z.array(z.object({ days: z.array(DaySchema) })) }).nullable().optional(),
      all: z
        .object({
          all_days_off_info: z.string().nullable().optional(),
          periods: z.array(z.object({ days: z.array(z.object({ day_of_the_week: z.string(), on_days: DaySchema.shape.on_days })) })).nullable().optional(),
        })
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
});

const WEEKDAY_SETS: Record<string, string[]> = { 매일: ["월", "화", "수", "목", "금", "토", "일"], 평일: ["월", "화", "수", "목", "금"], 주말: ["토", "일"] };

export function parseKakaoHours(json: unknown): Omit<OpenHours, "url"> | null {
  const parsed = HoursSchema.safeParse(json);
  const open = parsed.success ? parsed.data.open_hours : null;
  if (!open?.week_from_today) return null;
  const days = open.week_from_today.week_periods.flatMap((p) =>
    p.days.flatMap((d) => {
      const date = parseDayDesc(d.day_of_the_week_desc);
      if (!date) return [];
      const off = !d.on_days && Boolean(d.off_days_desc);
      return [{ ...date, hours: off ? null : (d.on_days?.start_end_time_desc?.trim() ?? null), breaks: off ? [] : (d.on_days?.break_times_desc ?? []).map((b) => b.trim()), lastOrders: off ? [] : (d.on_days?.last_order_times_desc ?? []).map((b) => b.trim()), off }];
    }),
  );
  if (days.length === 0) return null;
  // 기본 영업시간(첫 기간) — 요일 묶은 표용. 없으면 빈 목록(화면이 7일 표로)
  // '매일' · '평일' · '주말'로 오는 곳은 요일로 풀어 둔다 (147)
  const weekly = (open.all?.periods?.[0]?.days ?? []).flatMap((d) => {
    const on = d.on_days;
    if (!on?.start_end_time_desc) return [];
    const row = { hours: on.start_end_time_desc.trim(), breaks: (on.break_times_desc ?? []).map((b) => b.trim()), lastOrders: (on.last_order_times_desc ?? []).map((b) => b.trim()) };
    return (WEEKDAY_SETS[d.day_of_the_week.trim()] ?? [d.day_of_the_week.trim()]).map((weekday) => ({ weekday, ...row }));
  });
  // 기본 영업시간이 없는 곳은 7일 줄로 요일 표를 만든다 (147 — 같은 시간 일곱 줄이 늘어서지 않게)
  if (weekly.length === 0 && days.length >= 7) {
    for (const d of days) if (!d.off && d.hours && !weekly.some((w) => w.weekday === d.weekday)) weekly.push({ weekday: d.weekday, hours: d.hours, breaks: d.breaks, lastOrders: d.lastOrders });
  }
  return { days, weekly, offInfo: open.all?.all_days_off_info?.trim() || null };
}

export async function getOpenHours(target: Target): Promise<OpenHours | null> {
  "use cache";
  cacheLife("hours");
  const kakaoPlaceId = target.kakaoPlaceId ?? (await findKakaoPlaceId(target));
  if (!kakaoPlaceId) return null;
  const res = await fetchOrThrow(KAKAO_FOLDER.placeUrl(kakaoPlaceId), { headers: KAKAO_FOLDER.placeHeaders });
  if (!res) return null;
  const hours = parseKakaoHours(await res.json().catch(() => null));
  return hours && { ...hours, url: `https://place.map.kakao.com/${kakaoPlaceId}` };
}
