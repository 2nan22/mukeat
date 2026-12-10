import { SourceMark } from "@/components/brand/BrandLogo";
import { Avatar } from "@/components/ui/Avatar";
import { TierBadge } from "@/components/ui/TierBadge";
import { type Tier } from "@/domain/tier";
import { LIST_COLORS } from "@/domain/listColor";
import { MetaLine } from "@/components/ui/MetaLine";

// 소개 3장의 그림 — 세 장 모두 같은 틀: 색 패널 위에 아래로 잘린 휴대폰 화면 하나 + 떠 있는 카드
// 화면 안 내용은 실제 화면을 본뜬 장식이라 글자가 작다 (낭독기에는 숨긴다)

const FLOAT = "absolute z-10 rounded-[14px] bg-white shadow-[0_8px_24px_rgb(23_24_28/0.14),0_1px_2px_rgb(23_24_28/0.08)]";

function Phone({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute top-6 -bottom-10 left-1/2 w-[236px] -translate-x-1/2 rounded-t-[36px] bg-ink p-[5px] pb-0 shadow-[0_18px_40px_rgb(23_24_28/0.22)] [@media(max-height:700px)]:top-4">
      <div className="relative flex h-full flex-col overflow-hidden rounded-t-[31px] bg-white">
        <div className="relative flex h-8 shrink-0 items-center justify-between px-5 text-[10px] font-semibold text-ink">
          <span>9:41</span>
          <span className="absolute top-2 left-1/2 h-[14px] w-[58px] -translate-x-1/2 rounded-full bg-ink" />
          <svg width="34" height="10" viewBox="0 0 34 10" fill="#17181c">
            <rect x="0" y="6" width="2.4" height="4" rx="0.6" />
            <rect x="3.8" y="4" width="2.4" height="6" rx="0.6" />
            <rect x="7.6" y="2" width="2.4" height="8" rx="0.6" />
            <rect x="11.4" y="0" width="2.4" height="10" rx="0.6" />
            <rect x="18.5" y="0.5" width="13" height="9" rx="2.6" fill="none" stroke="#17181c" strokeOpacity="0.4" />
            <rect x="20" y="2" width="8" height="6" rx="1.4" />
          </svg>
        </div>
        {children}
      </div>
    </div>
  );
}

function Pin({ n, x, y, big }: { n: 1 | 2 | 3 | 0; x: number; y: number; big?: boolean }) {
  if (n === 0) {
    return <span className="absolute size-[10px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-pin-none shadow-[0_1px_2px_rgb(0_0_0/0.2)]" style={{ left: `${x}%`, top: y }} />;
  }
  const color = n === 3 ? "bg-tier-3 text-white" : n === 2 ? "bg-pin-2 text-white" : "bg-pin-1 text-[#3d2800]";
  return (
    <span
      className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white font-bold shadow-[0_2px_5px_rgb(0_0_0/0.22)] ${color} ${big ? "size-[28px] text-[13px]" : "size-[22px] text-[11px]"}`}
      style={{ left: `${x}%`, top: y }}
    >
      {n}
    </span>
  );
}

// 지도 배경 — 1 · 2장 공통
function MapBg() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 226 420" preserveAspectRatio="xMidYMin slice" fill="none">
      <path d="M-10 250C40 232 78 262 120 250s70-44 120-34v54C196 262 170 292 124 300S44 284-10 300z" fill="#d5e3f0" />
      <rect x="136" y="18" width="70" height="58" rx="10" fill="#dbe7d3" />
      <rect x="14" y="330" width="62" height="70" rx="10" fill="#dbe7d3" />
      <g stroke="#fff" strokeLinecap="round">
        <path d="M-10 108h246M-10 190h246M70-10v212M150-10v212" strokeWidth="7" />
        <path d="M-10 54h130M30 108v82M110 108v82M190 108v90M-10 330h246M110 300v130M180 290v140" strokeWidth="3.5" />
      </g>
    </svg>
  );
}

// 리스트 보기 핀 — 흰 원에 리스트 색 테두리
function ListPin({ x, y }: { x: number; y: number }) {
  return (
    <span
      className="absolute size-[20px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] bg-white shadow-[0_2px_5px_rgb(0_0_0/0.22)]"
      style={{ left: `${x}%`, top: y, borderColor: LIST_COLORS.purple.hex }}
    />
  );
}

function Done({ text, className }: { text: string; className: string }) {
  return (
    <div className={`${FLOAT} flex items-center gap-2 py-2 pr-3 pl-2 ${className}`}>
      <span className="flex size-[20px] items-center justify-center rounded-full bg-ink">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
      <span className="text-[12px] leading-tight font-bold text-ink">{text}</span>
    </div>
  );
}

// 1장 — 아는 사람의 리스트를 저장하면 내 지도에 찍힘
export function ListArt() {
  return (
    <>
      <Phone>
        <div className="flex shrink-0 flex-col px-4 pt-1.5 pb-3">
          <span className="text-[11px] leading-snug font-semibold text-muted">지민님의 리스트</span>
          <span className="text-[16px] leading-tight font-bold tracking-[-0.02em] text-ink">비 오는 날 국물</span>
          <span className="text-[11px] leading-snug text-muted">25곳</span>
        </div>
        <div className="relative flex-1 overflow-hidden bg-map-land">
          <MapBg />
          <ListPin x={30} y={44} />
          <ListPin x={62} y={30} />
          <ListPin x={48} y={96} />
          <ListPin x={78} y={118} />
          <ListPin x={22} y={150} />
          <ListPin x={66} y={176} />
          <Pin n={2} x={36} y={210} />
        </div>
      </Phone>
      <Done text="내 지도에 25곳이 찍혔어요" className="bottom-6 left-2.5" />
    </>
  );
}

const IMPORT_ROWS: { source: "naver" | "kakao" | "google"; name: string; count: number }[] = [
  { source: "naver", name: "성수 맛집", count: 32 },
  { source: "kakao", name: "회사 근처", count: 18 },
  { source: "google", name: "여행 가서 갈 곳", count: 12 },
];

// 2장 — 네이버 · 카카오 · 구글에 저장한 리스트를 한 지도로
export function ImportArt() {
  return (
    <>
      <Phone>
        <div className="flex shrink-0 flex-col px-4 pt-1.5">
          <span className="pb-1.5 text-[15px] font-bold tracking-tight text-ink">가져오기</span>
          {IMPORT_ROWS.map((r) => (
            <div key={r.name} className="flex h-[42px] shrink-0 items-center gap-2.5 border-b border-line text-[13px]">
              <SourceMark source={r.source} size={22} />
              <span className="min-w-0 flex-1 truncate font-semibold text-ink">{r.name}</span>
              <span className="text-muted">{r.count}곳</span>
            </div>
          ))}
        </div>
      </Phone>
      <Done text={`지도에 ${IMPORT_ROWS.reduce((n, r) => n + r.count, 0)}곳을 채웠어요`} className="right-2.5 bottom-6" />
    </>
  );
}

// 3장 그림의 가게 머리 줄
function PlaceHead({ name, kind, area }: { name: string; kind: string; area: string }) {
  return (
    <div className="flex shrink-0 items-center gap-2.5 px-4 pt-1.5 pb-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-tier-2-soft text-tier-2">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 11h18a9 9 0 0 1-18 0zM8 20h8M9 3c-1 1.3 1 2.2 0 4M14 3c-1 1.3 1 2.2 0 4" />
        </svg>
      </span>
      <span className="flex flex-col">
        <span className="text-[14px] leading-tight font-bold tracking-tight text-ink">{name}</span>
        <MetaLine className="text-[11px] leading-snug text-muted" items={[kind, area]} />
      </span>
    </div>
  );
}

const RATERS: { name: string; tier: Tier }[] = [
  { name: "지은", tier: "three" },
  { name: "수아", tier: "two" },
  { name: "민호", tier: "three" },
];

// 3장 — 가게 평균 칸이 지워지고 아는 사람의 숟가락이 그 자리를 채움
export function TrustArt() {
  return (
    <>
      <Phone>
        <PlaceHead name="성수 소반" kind="한식" area="성수동" />
        <div className="flex flex-col border-t border-line px-4">
          {RATERS.map((r) => (
            <div key={r.name} className="flex shrink-0 items-center gap-2.5 border-b border-line py-2.5">
              <Avatar name={r.name} size={32} />
              <span className="min-w-0 flex-1 truncate text-[13px] leading-tight font-bold text-ink">{r.name}</span>
              <TierBadge tier={r.tier} />
            </div>
          ))}
        </div>
      </Phone>
      <div className={`${FLOAT} top-[66px] right-2.5 px-3 py-2 opacity-75 [@media(max-height:700px)]:top-[58px]`}>
        <span className="text-[15px] font-bold text-subtle line-through">평균 4.3</span>
      </div>
    </>
  );
}
