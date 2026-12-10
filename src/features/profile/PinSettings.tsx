"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Toast } from "@/components/ui/Toast";
import { LIST_COLORS } from "@/domain/listColor";
import { PIN_ICONS } from "@/domain/pinIcon";
import { DEFAULT_PIN_STYLE, type PinStyle } from "@/domain/pinStyle";
import { pinMarkup } from "@/features/map/PlaceMap";
import { PinPickSheet } from "@/features/map/PinPickSheet";
import { savePinStyle } from "./profileActions";

// 설정 › 지도 핀 (181-2) — 등급 핀은 여기서, 리스트 핀은 리스트마다. 고르면 바로 저장
export function PinSettings({ initial }: { initial: PinStyle }) {
  const [style, setStyle] = useState(initial);
  const [open, setOpen] = useState<"want" | "unrated" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const changed = style.tier !== "number" || style.wantColor || style.wantIcon || style.unratedIcon;

  function save(next: PinStyle) {
    const before = style;
    setStyle(next);
    start(async () => {
      const res = await savePinStyle(next);
      if (!res.error) return;
      setStyle(before);
      setError(res.error);
    });
  }
  const pin = (p: Parameters<typeof pinMarkup>[0]) => <span aria-hidden="true" className="flex w-7 shrink-0 justify-center" dangerouslySetInnerHTML={{ __html: pinMarkup(p, false, style) }} />;

  return (
    <div className="flex flex-col">
      <Section title="등급 보기">
        <div className="flex min-h-14 items-center gap-3 border-b border-line">
          <span className="flex shrink-0 -space-x-1">
            {pin({ tier: "three" })}
            {pin({ tier: "two" })}
            {pin({ tier: "one" })}
          </span>
          <span className="min-w-0 flex-1 text-body whitespace-nowrap max-[359px]:text-meta">3, 2, 1숟가락</span>
          <span role="radiogroup" aria-label="3, 2, 1숟가락 핀" className="flex h-9 shrink-0 items-center gap-0.5 rounded-full bg-surface p-0.5">
            {(["number", "spoon"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={style.tier === t}
                onClick={() => save({ ...style, tier: t })}
                className={`h-8 rounded-full px-3 text-meta ${style.tier === t ? "bg-ink font-bold text-white" : "text-ink-2"}`}
              >
                {t === "number" ? "숫자" : "숟가락"}
              </button>
            ))}
          </span>
        </div>
        <p className="py-2 text-caption leading-normal text-muted">숟가락으로 바꾸면 3, 2, 1이 색으로만 갈려요. 빨강과 주황이 비슷해 보이면 숫자로 두세요</p>
        <Row icon={pin({ tier: "wantToGo" })} label="가고 싶은 곳" value={style.wantColor || style.wantIcon ? [style.wantColor ? LIST_COLORS[style.wantColor].label : "기본 색", style.wantIcon ? PIN_ICONS[style.wantIcon].label : "깃발"].join(", ") : "기본"} onClick={() => setOpen("want")} />
        <Row icon={pin({ tier: "unrated" })} label="평가 전" value={style.unratedIcon ? PIN_ICONS[style.unratedIcon].label : "기본"} onClick={() => setOpen("unrated")} />
        <Row icon={pin({ tier: "notRecommended" })} label="추천 안 함" value="바꿀 수 없어요" />
      </Section>
      <Section title="리스트 보기">
        <Link href="/lists" className="flex min-h-14 items-center gap-3 border-b border-line">
          {pin({ tier: null, color: { bg: LIST_COLORS.teal.hex, text: LIST_COLORS.teal.text }, icon: "coffee" })}
          <span className="min-w-0 flex-1 text-body">내 리스트</span>
          <span className="shrink-0 text-meta text-muted">리스트마다 바꿔요</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="shrink-0 text-subtle" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </Link>
        <Row icon={pin({ tier: "unrated", color: null })} label="리스트에 없는 곳" value="바꿀 수 없어요" />
      </Section>
      <Section title="팔로잉 지도">
        <Row icon={pin({ tier: null })} label="팔로잉 리스트 가게" value="바꿀 수 없어요" />
      </Section>
      <div className="px-5 pt-6">
        <button
          type="button"
          disabled={!changed}
          onClick={() => save(DEFAULT_PIN_STYLE)}
          className="h-11 w-full rounded-btn-m bg-surface text-body font-semibold text-ink disabled:text-subtle"
        >
          기본 모양으로 되돌리기
        </button>
      </div>
      {open && (
        <PinPickSheet
          kind={open}
          title={open === "want" ? "가고 싶은 곳 핀" : "평가 전 핀"}
          color={open === "want" ? style.wantColor : null}
          icon={open === "want" ? style.wantIcon : style.unratedIcon}
          footNote="고르면 내 지도에서만 바로 바뀌어요"
          onPick={(n) => save(open === "want" ? { ...style, wantColor: n.color, wantIcon: n.icon } : { ...style, unratedIcon: n.icon })}
          onClose={() => setOpen(null)}
        />
      )}
      {error && <Toast message={error} place="top" duration={2500} onClose={() => setError(null)} />}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col px-5 pt-5">
      <h2 className="pb-1 text-meta text-muted">{title}</h2>
      {children}
    </section>
  );
}

// onClick 이 없으면 고정 줄(바꿀 수 없음)
function Row({ icon, label, value, onClick }: { icon: React.ReactNode; label: string; value: string; onClick?: () => void }) {
  const inner = (
    <>
      {icon}
      <span className="min-w-0 flex-1 text-body">{label}</span>
      <span className="min-w-0 truncate text-meta text-muted">{value}</span>
      {onClick && (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="shrink-0 text-subtle" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      )}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} aria-haspopup="dialog" className="flex min-h-14 w-full items-center gap-3 border-b border-line text-left">
      {inner}
    </button>
  ) : (
    <div className="flex min-h-14 items-center gap-3 border-b border-line">{inner}</div>
  );
}
