import Link from "next/link";

// 구역 제목 — 오른쪽은 그 구역 전체로 가는 글자 링크 (피드 보기 · 전체 보기 · 지도 열기)
export function SectionHead({ title, sub, more, moreLabel = "전체 보기" }: { title: string; sub?: string; more?: string; moreLabel?: string }) {
  return (
    <div className="flex items-center justify-between px-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-section font-bold">{title}</h2>
        {sub && <span className="text-meta text-muted">{sub}</span>}
      </div>
      {more && (
        <Link href={more} className="flex h-btn-m items-center text-meta font-semibold text-muted">
          {moreLabel}
        </Link>
      )}
    </div>
  );
}
