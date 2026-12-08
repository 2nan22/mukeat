import Link from "next/link";

// 구역 제목 20 굵게 — 오른쪽은 그 구역 전체로 가는 13 회색 글자 링크 · sub 는 제목 아래 13 회색 한 줄
export function SectionHead({ title, sub, more, moreLabel = "전체 보기" }: { title: string; sub?: string; more?: string; moreLabel?: string }) {
  return (
    <div className="flex flex-col">
      <div className="flex min-h-11 items-center justify-between px-5">
        <h2 className="text-[20px] leading-[1.3] font-bold tracking-[-0.02em]">{title}</h2>
        {more && (
          <Link href={more} className="flex h-11 items-center text-meta text-muted">
            {moreLabel}
          </Link>
        )}
      </div>
      {sub && <span className="px-5 text-meta text-muted">{sub}</span>}
    </div>
  );
}
