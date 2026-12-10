import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import { FoodArt } from "@/components/ui/CuisineIcon";
import { ListThumb } from "@/components/ui/ListThumb";
import { MetaLine } from "@/components/ui/MetaLine";
import { CUISINE_LABEL } from "@/domain/cuisine";
import { LikedLine } from "@/features/share/ListLikes";
import { ListSaveButton } from "./ListSaveButton";
import type { ListNews } from "./listNews";
import { newsDateLabel, newsRest, newsSentence } from "./newsText";
import { TapToPlace } from "./TapToPlace";

const CARD = "-mx-5 flex flex-col gap-3 border-b border-line px-5 pt-6 pb-4";
const BOX = "overflow-hidden rounded-[16px] border border-line-strong";
const ROW = "flex items-center gap-2.5 border-t border-line px-3.5";

// 피드 리스트 소식 큰 카드 (176 A안) — 머리 줄(사람 · 날짜) › 문장 › 리스트 상자 › 좋아한 팔로잉 · 리스트 저장
// 카드 어디를 눌러도 /l, 리스트 저장 버튼 · 사람 링크만 따로. 가게 줄은 이름 · 업종만(주인의 등급 · 메모 없음)
export function ListNewsCard({ news, now }: { news: ListNews; now?: Date }) {
  const head = (
    <div className="flex h-8 items-center gap-2">
      <Link href={`/u/${news.ownerId}`} className="flex min-w-0 items-center gap-2">
        <Avatar name={news.ownerNickname} size={32} userId={news.ownerId} />
        <span className="truncate text-[14px] font-semibold tracking-[-0.01em]">{news.ownerNickname}</span>
      </Link>
      <span className="shrink-0 text-meta text-muted">{newsDateLabel(news.at, now)}</span>
    </div>
  );
  const say = <p className="text-[16px] leading-[1.45] text-ink">{newsSentence(news)}</p>;

  // 같은 날 셋 이상 공개 — 리스트마다 한 줄, 눌러 /l
  if (news.kind === "bundle" || !news.listId) {
    const shown = news.lists.slice(0, 3);
    const more = news.lists.length - shown.length;
    return (
      <article className={CARD}>
        {head}
        {say}
        <ul className={BOX}>
          {shown.map((l, i) => (
            <li key={l.id}>
              <Link href={`/l/${l.id}`} className={`${ROW} h-14 ${i === 0 ? "border-t-0" : ""}`}>
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold tracking-[-0.01em]">{l.name}</span>
                <span className="shrink-0 text-meta text-muted">{l.count}곳</span>
                <Chevron />
              </Link>
            </li>
          ))}
          {more > 0 && (
            <li>
              <Link href={`/u/${news.ownerId}`} className={`${ROW} h-10 justify-center text-meta text-muted`}>
                외 {more}개 더 보기
              </Link>
            </li>
          )}
        </ul>
      </article>
    );
  }

  const rest = newsRest(news);
  const href = `/l/${news.listId}`;
  return (
    <TapToPlace href={href} className={CARD}>
      {head}
      {say}
      <div className={BOX}>
        <ListThumb size="card" frame="aspect-[7/4] rounded-none" photos={news.photos} cuisines={news.cuisines} />
        <div className="flex flex-col gap-0.5 px-3.5 pt-3 pb-1.5">
          {/* 키보드 · 화면 읽기는 리스트 이름 링크로 (카드 누르기와 같은 곳) */}
          <Link href={href} className="line-clamp-2 text-[16px] leading-[1.35] font-semibold tracking-[-0.015em]">
            {news.listName}
          </Link>
          <MetaLine items={[`${news.total}곳`, news.saves > 0 ? `${news.saves}명 저장` : null]} />
        </div>
        {news.places.map((p) => (
          <div key={p.placeId} className={`${ROW} h-12`}>
            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-surface">
              <FoodArt cuisine={p.cuisine} kind={p.foodKind} size={22} />
            </span>
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold tracking-[-0.01em]">{p.name}</span>
            {news.kind === "added" && <span className="shrink-0 rounded-[5px] border border-ink px-[5px] text-caption font-bold text-ink">새로</span>}
            <span className="shrink-0 text-meta text-muted">{CUISINE_LABEL[p.cuisine]}</span>
          </div>
        ))}
        {rest > 0 && <div className={`${ROW} h-10 justify-center text-meta text-muted`}>외 {rest}곳 더 보기</div>}
      </div>
      <div className="flex min-h-11 items-center gap-2">
        <span className="min-w-0 flex-1 [&>span]:mt-0">
          <LikedLine followingLikes={news.followingLikes} faces={news.likedFaces} />
        </span>
        <ListSaveButton listId={news.listId} saved={news.saved} />
      </div>
    </TapToPlace>
  );
}

function Chevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-subtle">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}
