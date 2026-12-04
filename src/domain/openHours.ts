// 영업시간 (143) — 카카오맵 장소 정보의 날짜별 영업시간(오늘부터 7일)으로 지금 상태를 계산한다
// 카카오가 주는 지금 상태(headline)는 캐시하면 금세 틀려서 쓰지 않는다 · 시각은 한국 시간

export type OpenDay = {
  month: number;
  day: number;
  weekday: string; // 월 ~ 일
  hours: string | null; // '11:00 ~ 22:00' 그대로 · 휴무면 null
  breaks: string[]; // '15:00 ~ 17:00 브레이크타임'
  off: boolean;
};

export type OpenStatus = { label: string; info: string | null; open: boolean };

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
  if (late && late[1] > 1440 && t.min < late[1] - 1440) return { label: "영업 중", info: `${hhmm(late[1])}까지`, open: true };
  if (!today) return null;
  if (today.off) return { label: "오늘 휴무", info: null, open: false };
  const range = rangeOf(today.hours);
  if (!range) return null;
  const [start, end] = range;
  if (t.min < start) return { label: "영업 전", info: `${hhmm(start)} 오픈`, open: false };
  if (t.min >= end) return { label: "영업 끝", info: null, open: false };
  for (const b of today.breaks) {
    const br = rangeOf(b);
    if (br && t.min >= br[0] && t.min < br[1]) return { label: "브레이크타임", info: `${hhmm(br[1])} 오픈`, open: false };
  }
  return { label: "영업 중", info: `${hhmm(end)}까지`, open: true };
}

// '금(12/4)' › 요일 · 월 · 일
export function parseDayDesc(desc: string): { weekday: string; month: number; day: number } | null {
  const m = /^(.)\((\d{1,2})\/(\d{1,2})\)/.exec(desc.trim());
  return m ? { weekday: m[1], month: Number(m[2]), day: Number(m[3]) } : null;
}
