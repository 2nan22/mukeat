// 영업시간 (143) — 카카오맵 장소 정보의 날짜별 영업시간(오늘부터 7일)으로 지금 상태를 계산한다
// 카카오가 주는 지금 상태(headline)는 캐시하면 금세 틀려서 쓰지 않는다 · 시각은 한국 시간

export type OpenDay = {
  month: number;
  day: number;
  weekday: string; // 월 ~ 일
  hours: string | null; // '11:00 ~ 22:00' 그대로 · 휴무면 null
  breaks: string[]; // '15:00 ~ 17:00 브레이크타임'
  lastOrders?: string[]; // '21:00 라스트오더' (147)
  off: boolean;
};

export type OpenStatusKind = "open" | "closing" | "break" | "before" | "closed" | "off";
export type OpenStatus = { kind: OpenStatusKind; label: string; info: string | null; open: boolean };
// 기본 영업시간(요일마다) — 카카오 '기본 영업시간'에 없는 요일은 정기 휴무
export type WeeklyHours = { weekday: string; hours: string; breaks: string[]; lastOrders?: string[] };

const RANGE = /(\d{1,2}):(\d{2})\s*~\s*(\d{1,2}):(\d{2})/;

function minutes(h: string, m: string): number {
  return Number(h) * 60 + Number(m);
}

function hhmm(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

// '17:00 ~ 01:00' 처럼 끝이 시작보다 이르면 다음 날 새벽까지
function rangeOf(text: string | null): [number, number] | null {
  const m = text ? RANGE.exec(text) : null;
  if (!m) return null;
  const start = minutes(m[1], m[2]);
  let end = minutes(m[3], m[4]);
  if (end <= start) end += 1440;
  return [start, end];
}

const TIME = /(\d{1,2}):(\d{2})/;
// 곧 영업 종료 (147, 사용자 '얼마 안 남았으면') — 닫기 · 브레이크타임 1시간 전부터, 또는 라스트오더 30분 전부터
const CLOSING_MIN = 60;
const LAST_ORDER_MIN = 30;

// '21:00 라스트오더' › 분 · 시작보다 이르면 다음 날 새벽
function lastOrderMins(list: string[] | undefined, start: number): number[] {
  return (list ?? []).flatMap((x) => {
    const m = TIME.exec(x);
    if (!m) return [];
    const v = minutes(m[1], m[2]);
    return [v < start ? v + 1440 : v];
  });
}

// 여는 중일 때 — 이번 구간(다음 브레이크타임 또는 닫는 때)까지 남은 시간 · 라스트오더로 '곧 영업 종료'
function openNow(range: [number, number], breaks: [number, number][], los: number[], now: number): OpenStatus {
  const nextBreak = breaks.filter((b) => b[0] > now && b[0] < range[1]).sort((a, b) => a[0] - b[0])[0];
  const segEnd = nextBreak ? nextBreak[0] : range[1];
  const segStart = Math.max(range[0], ...breaks.filter((b) => b[1] <= now).map((b) => b[1]));
  const lo = los.filter((x) => x > segStart && x <= segEnd).sort((a, b) => a - b)[0];
  const closing = segEnd - now <= CLOSING_MIN || (lo !== undefined && now >= lo - LAST_ORDER_MIN);
  if (!closing) return { kind: "open", label: "영업 중", info: `${hhmm(range[1])}까지`, open: true };
  const info = lo === undefined ? `${hhmm(segEnd)}까지` : now < lo ? `${hhmm(lo)} 라스트오더` : `주문 마감, ${hhmm(segEnd)}까지`;
  return { kind: "closing", label: nextBreak ? "곧 브레이크타임" : "곧 영업 종료", info, open: true };
}

function kst(now: Date): { month: number; day: number; min: number } {
  const t = new Date(now.getTime() + 9 * 3600_000);
  return { month: t.getUTCMonth() + 1, day: t.getUTCDate(), min: t.getUTCHours() * 60 + t.getUTCMinutes() };
}

function yesterdayOf(now: Date): { month: number; day: number } {
  const t = new Date(now.getTime() + 9 * 3600_000 - 86400_000);
  return { month: t.getUTCMonth() + 1, day: t.getUTCDate() };
}

function find(days: OpenDay[], d: { month: number; day: number }): OpenDay | undefined {
  return days.find((x) => x.month === d.month && x.day === d.day);
}

// 오늘 줄이 없으면(정보가 오래됨) 상태를 만들지 않는다
export function openStatus(days: OpenDay[], now: Date): OpenStatus | null {
  const t = kst(now);
  const today = find(days, t);
  // 어제 밤에 시작해 새벽까지 여는 곳
  const yesterday = find(days, yesterdayOf(now));
  const late = yesterday && !yesterday.off ? rangeOf(yesterday.hours) : null;
  if (late && late[1] > 1440 && t.min < late[1] - 1440) return openNow(late, [], lastOrderMins(yesterday!.lastOrders, late[0]), t.min + 1440);
  if (!today) return null;
  if (today.off) return { kind: "off", label: "오늘 휴무", info: null, open: false };
  const range = rangeOf(today.hours);
  if (!range) return null;
  const [start, end] = range;
  if (t.min < start) return { kind: "before", label: "영업 전", info: `${hhmm(start)} 오픈`, open: false };
  if (t.min >= end) return { kind: "closed", label: "영업 종료", info: nextOpen(days, now), open: false };
  const breaks = today.breaks.map(rangeOf).filter((b): b is [number, number] => b !== null);
  const inBreak = breaks.find((br) => t.min >= br[0] && t.min < br[1]);
  if (inBreak) return { kind: "break", label: "브레이크타임", info: `${hhmm(inBreak[1])} 오픈`, open: false };
  return openNow(range, breaks, lastOrderMins(today.lastOrders, start), t.min);
}

// 영업 종료 뒤 다음에 여는 때 — 7일 안 쉬지 않는 첫날 (145, 사용자 '영업 끝만 바꾸면')
export function nextOpen(days: OpenDay[], now: Date): string | null {
  const t = kst(now);
  const i = days.findIndex((d) => d.month === t.month && d.day === t.day);
  if (i < 0) return null;
  for (let k = i + 1; k < days.length; k++) {
    const range = days[k].off ? null : rangeOf(days[k].hours);
    if (range) return `${k === i + 1 ? "내일" : `${days[k].weekday}요일`} ${hhmm(range[0])} 오픈`;
  }
  return null;
}

const WEEK = ["월", "화", "수", "목", "금", "토", "일"];

// '15:00 ~ 17:00 브레이크타임' › '브레이크타임 15:00 ~ 17:00' (못 읽으면 그대로)
export function breakLabel(text: string): string {
  const m = RANGE.exec(text);
  if (!m) return text;
  const rest = text.replace(m[0], "").trim() || "브레이크타임";
  return `${rest} ${m[0].replace(/\s*~\s*/, " ~ ")}`;
}

// 요일 묶음 이름 — 붙은 요일은 '월 ~ 토', 떨어지면 쉼표, 7일 모두면 '매일'
function weekdaysLabel(list: string[]): string {
  if (list.length === 7) return "매일";
  const idx = list.map((w) => WEEK.indexOf(w)).sort((a, b) => a - b);
  const runs: number[][] = [];
  for (const i of idx) {
    const last = runs.at(-1);
    if (last && i === last.at(-1)! + 1) last.push(i);
    else runs.push([i]);
  }
  return runs.map((r) => (r.length >= 3 ? `${WEEK[r[0]]} ~ ${WEEK[r.at(-1)!]}` : r.map((i) => WEEK[i]).join(", "))).join(", ");
}

export type HoursGroup = { label: string; hours: string | null; breaks: string[]; lastOrder: string | null; today: boolean };

// '21:00 라스트오더' 여럿 › '라스트오더 14:30, 21:00' (147)
export function lastOrderLabel(list: string[] | undefined): string | null {
  const times = (list ?? []).flatMap((x) => TIME.exec(x)?.[0] ?? []).map((x) => x.padStart(5, "0"));
  return times.length ? `라스트오더 ${times.join(", ")}` : null;
}
export type DayOff = { label: string; today: boolean };

// 펼친 표 (145 A안) — 같은 시간 · 브레이크타임인 요일끼리, 기본 영업시간에 없는 요일은 '정기 휴무'
// 이번 주에 기본과 달리 쉬는 날은 날짜를 붙여 따로
export function groupHours(weekly: WeeklyHours[], days: OpenDay[], today: { month: number; day: number }): { groups: HoursGroup[]; dayOffs: DayOff[] } {
  const regular = new Set(weekly.map((w) => w.weekday));
  const todayRow = days.find((d) => d.month === today.month && d.day === today.day);
  // 오늘이 이번 주만 쉬는 날이면 '오늘'은 그 날짜 줄에
  const todayWeekday = todayRow && !(todayRow.off && regular.has(todayRow.weekday)) ? todayRow.weekday : null;
  const byKey = new Map<string, { weekdays: string[]; hours: string | null; breaks: string[]; lastOrders: string[] }>();
  for (const w of WEEK) {
    const row = weekly.find((x) => x.weekday === w);
    const key = row ? `${row.hours}|${row.breaks.join(",")}|${(row.lastOrders ?? []).join(",")}` : "off";
    const g = byKey.get(key) ?? { weekdays: [], hours: row?.hours ?? null, breaks: row?.breaks ?? [], lastOrders: row?.lastOrders ?? [] };
    g.weekdays.push(w);
    byKey.set(key, g);
  }
  const groups = [...byKey.values()]
    .sort((a, b) => (a.hours === null ? 1 : 0) - (b.hours === null ? 1 : 0) || WEEK.indexOf(a.weekdays[0]) - WEEK.indexOf(b.weekdays[0]))
    .map((g) => ({ label: weekdaysLabel(g.weekdays), hours: g.hours, breaks: g.breaks.map(breakLabel), lastOrder: lastOrderLabel(g.lastOrders), today: todayWeekday !== null && g.weekdays.includes(todayWeekday) }));
  const dayOffs = days
    .filter((d) => d.off && regular.has(d.weekday))
    .map((d) => ({ label: `${d.month}/${d.day} (${d.weekday})`, today: d.month === today.month && d.day === today.day }));
  return { groups, dayOffs };
}

// 정기 휴무 안내 글에서 '매주 …'(표의 정기 휴무 줄이 말함)을 뺀 나머지 — 공휴일 등
export function extraOffs(offInfo: string | null): string[] {
  if (!offInfo) return [];
  const items = offInfo
    .split(",")
    .map((s) => s.trim().replace(/(\d{1,2})월\s*(\d{1,2})일/, "$1월 $2일"))
    .filter((s) => s && !s.startsWith("매주"));
  // 설전날 · 설당일 · 설다음날처럼 이어진 명절은 '설 연휴' 하나로 (둘 이상일 때만)
  const out: string[] = [];
  for (const s of items) {
    const m = /^(설|추석)\s*(전날|당일|다음날)$/.exec(s);
    if (!m) {
      out.push(s);
      continue;
    }
    const same = items.filter((x) => new RegExp(`^${m[1]}\\s*(전날|당일|다음날)$`).test(x)).length;
    const name = same > 1 ? `${m[1]} 연휴` : `${m[1]} ${m[2]}`;
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

// '금(12/4)' › 요일 · 월 · 일
export function parseDayDesc(desc: string): { weekday: string; month: number; day: number } | null {
  const m = /^(.)\((\d{1,2})\/(\d{1,2})\)/.exec(desc.trim());
  return m ? { weekday: m[1], month: Number(m[2]), day: Number(m[3]) } : null;
}
