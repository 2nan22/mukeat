import { VISIBILITY_LABEL, type Visibility } from "./listConst";

const HINT: Record<Visibility, string> = {
  private: "나만 볼 수 있어요",
  link: "링크를 받은 사람만 볼 수 있어요",
  public: "누구나 볼 수 있어요. 메모는 나만 봐요",
};

// 리스트 공개 범위 고르기 — 리스트 화면 · 가져오기 끝 공유 시트가 함께 쓴다
export function ListVisibilityOptions({ options, value, disabled, onPick }: { options: readonly Visibility[]; value: Visibility; disabled?: boolean; onPick: (v: Visibility) => void }) {
  return (
    <div role="radiogroup" aria-label="공개 범위" className="flex flex-col overflow-hidden rounded-[16px] border border-line">
      {options.map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          disabled={disabled}
          onClick={() => onPick(v)}
          className="flex min-h-14 items-center justify-between gap-3 border-b border-line px-4 text-left last:border-b-0"
        >
          <span className="flex flex-col gap-0.5">
            <span className="text-body font-semibold">{v === "link" ? "링크 공유" : VISIBILITY_LABEL[v]}</span>
            <span className="text-meta text-muted">{HINT[v]}</span>
          </span>
          {value === v && (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-ink" aria-hidden="true">
              <path d="M5 12l5 5 9-10" />
            </svg>
          )}
        </button>
      ))}
    </div>
  );
}
