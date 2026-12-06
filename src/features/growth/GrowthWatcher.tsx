"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Character, CHARACTER_INFO, isCharacterId } from "@/components/growth/Character";
import type { Branch } from "@/domain/growth";
import { useBackClose } from "@/lib/nav/useBackClose";
import { growthSnapshot } from "./actions";
import { CHECK_EVENT, claimGrowthDevice, readSnap, takeGrowthCheck, writeSnap, type GrowthSnap } from "./growthClient";

// 저장 직후 성장 순간 (133, 사용자 '두두 Lv.N 처럼 경험치 상승 애니메이션') — 앱 전체에 하나
// 평가를 저장한 쪽이 requestGrowthCheck() 를 부르면, 화면을 옮긴 뒤 한 번 지금 값과 지난번 본 값을 견준다
// 점수가 올랐으면 위에 경험치 줄(얻은 점수 숫자 없이 레벨 · 막대), 단계가 올랐으면 아래 시트로 크게 한 번
// 처음 쓰는 기기 · 캐릭터를 안 골랐으면 조용히 기억만
type Moment = { kind: "xp" | "stage"; prev: GrowthSnap; next: GrowthSnap };

const SEEN_KEY = "mukeat-growth-seen";

export function GrowthWatcher() {
  const pathname = usePathname();
  const [moment, setMoment] = useState<Moment | null>(null);
  const busy = useRef(false);

  const check = useCallback(() => {
    if (busy.current || !takeGrowthCheck()) return;
    busy.current = true;
    // 화면이 바뀐 뒤 — 이동 중 사라지지 않게 조금 기다린다
    window.setTimeout(async () => {
      const next = await growthSnapshot().catch(() => null);
      busy.current = false;
      if (!next) return;
      // 다른 계정의 기억이면 지우고 조용히 기억만 (154, 3차 QA T12)
      claimGrowthDevice(next.user);
      const prev = readSnap();
      writeSnap(next);
      if (!prev || prev.character !== next.character || next.total <= prev.total) return;
      if (next.stage > prev.stage) {
        // 내 정보 카드에서 같은 장면을 또 틀지 않게 — 시트가 이 단계 오름을 보여 준다
        try {
          localStorage.setItem(SEEN_KEY, `${prev.character}:${prev.stage}`);
        } catch {}
        setMoment({ kind: "stage", prev, next });
      } else setMoment({ kind: "xp", prev, next });
    }, 500);
  }, []);

  useEffect(check, [pathname, check]);
  useEffect(() => {
    window.addEventListener(CHECK_EVENT, check);
    return () => window.removeEventListener(CHECK_EVENT, check);
  }, [check]);

  if (!moment || !isCharacterId(moment.next.character)) return null;
  return moment.kind === "stage" ? <StageSheet next={moment.next} onClose={() => setMoment(null)} /> : <XpToast prev={moment.prev} next={moment.next} onDone={() => setMoment(null)} />;
}

function ratio(s: GrowthSnap): number {
  return s.max ? 100 : Math.max(4, (s.into / Math.max(1, s.need)) * 100);
}

// 위에서 내려오는 줄 — 막대가 차오르고, 레벨이 오르면 끝까지 찬 뒤 숫자가 바뀌며 캐릭터가 통
function XpToast({ prev, next, onDone }: { prev: GrowthSnap; next: GrowthSnap; onDone: () => void }) {
  const id = next.character as keyof typeof CHARACTER_INFO;
  const levelUp = next.level > prev.level;
  const [width, setWidth] = useState(ratio(prev));
  const [level, setLevel] = useState(prev.level);
  const [hop, setHop] = useState(false);
  const [out, setOut] = useState(false);

  useEffect(() => {
    const t: number[] = [];
    const at = (ms: number, fn: () => void) => t.push(window.setTimeout(fn, ms));
    if (levelUp) {
      at(350, () => setWidth(100));
      at(1200, () => {
        setLevel(next.level);
        setHop(true);
        setWidth(4);
      });
      at(1300, () => setWidth(ratio(next)));
      at(3600, () => setOut(true));
      at(3900, onDone);
    } else {
      at(350, () => setWidth(ratio(next)));
      at(2800, () => setOut(true));
      at(3100, onDone);
    }
    return () => t.forEach(clearTimeout);
  }, [levelUp, next, onDone]);

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-[calc(0.75rem+env(safe-area-inset-top))]">
      <Link
        href="/my/growth"
        role="status"
        className={`xp-toast pointer-events-auto flex w-full max-w-[440px] items-center gap-3 rounded-[18px] bg-white px-3.5 py-2.5 shadow-float ${out ? "xp-out" : ""}`}
      >
        <span className={hop ? "xp-hop" : ""}>
          <Character id={id} stage={next.stage} branch={next.branch as Branch | null} size={40} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex items-baseline gap-1.5 text-meta">
            <span className="font-bold text-ink">{CHARACTER_INFO[id].name}</span>
            <span className="font-semibold text-ink-2">Lv.{level}</span>
            {levelUp && level === next.level && <span className="font-semibold text-ink">레벨 업</span>}
          </span>
          <span className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
            <span className={`xp-bar block h-full rounded-full bg-ink ${width === 4 && hop ? "!transition-none" : ""}`} style={{ width: `${width}%` }} />
          </span>
        </span>
      </Link>
    </div>,
    document.body,
  );
}

// 다섯 단계 중 하나가 오른 때만 — 평생 네 번. 캐릭터 단계 오름 장면(통 · 반짝)을 크게
function StageSheet({ next, onClose }: { next: GrowthSnap; onClose: () => void }) {
  const id = next.character as keyof typeof CHARACTER_INFO;
  useBackClose(true, onClose);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="stage-title"
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-[480px] flex-col items-center gap-2 rounded-t-[20px] bg-white px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-center"
      >
        <span aria-hidden="true" className="mx-auto block h-1 w-9 rounded-full bg-line-strong" />
        <div className="pt-6 pb-2">
          <Character id={id} stage={next.stage} branch={next.branch as Branch | null} size={128} motion celebrate />
        </div>
        <h2 id="stage-title" className="text-[20px] font-bold tracking-[-0.02em]">
          {CHARACTER_INFO[id].name}가 {next.stage}단계로 자랐어요
        </h2>
        <p className="text-body text-ink-2">{CHARACTER_INFO[id].line}</p>
        <div className="grid w-full grid-cols-2 gap-2 pt-5">
          <button type="button" onClick={onClose} className="h-btn-l rounded-btn-l bg-surface text-[16px] font-bold text-ink">
            확인
          </button>
          <Link href="/my/growth" onClick={onClose} className="flex h-btn-l items-center justify-center rounded-btn-l bg-ink text-[16px] font-bold text-white">
            자란 모습 보기
          </Link>
        </div>
      </section>
    </div>,
    document.body,
  );
}
