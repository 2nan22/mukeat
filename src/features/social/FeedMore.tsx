"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { loadMoreFeed } from "./actions";
import { FeedDivider } from "./FeedDivider";
import { cursorOf, itemId, type FeedItem, type FeedItemCursor } from "./feedItem";
import { dividerIndex } from "./feedSeen";
import { ListNewsCard } from "./ListNewsCard";
import { RatingCard } from "./RatingCard";

// 피드 카드 하나 — 평가 또는 리스트 소식 (176)
export function FeedCard({ item, viewerId }: { item: FeedItem; viewerId: string }) {
  return item.type === "rating" ? <RatingCard rating={item.rating} showOwner viewerId={viewerId} reaction={item.reaction} /> : <ListNewsCard news={item.news} />;
}

// 피드 더 보기 (70) — 맨 아래에 닿으면 20개씩 이어 받는다. 서버가 그린 첫 쪽 뒤에 붙는다
// shown: 서버가 그린 첫 쪽 카드 — 새로 고침(차단 · 댓글)으로 첫 쪽이 당겨 올라와도 두 번 그리지 않는다
// 첫 쪽이 바뀌면 부르는 쪽이 key 로 이 목록을 처음부터 다시 받게 한다
// seenAt: 첫 쪽이 모두 새 소식이라 구분선을 못 그렸을 때만 — 더 받은 목록 안에서 그린다 (70-3)
export function FeedMore({ first, shown, seenAt, viewerId, pageSize }: { first: FeedItemCursor | null; shown: string[]; seenAt: string | null; viewerId: string; pageSize: number }) {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [cursor, setCursor] = useState<FeedItemCursor | null>(first);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // 불러오는 중 표시는 ref 로 — 지켜보는 콜백이 옛 화면 값을 들고 있어도 두 번 부르지 않게
  const loading = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const load = async () => {
    if (!cursor || loading.current) return;
    loading.current = true;
    setPending(true);
    setError(null);
    try {
      const res = await loadMoreFeed(cursor);
      if (res.error || !res.items) return setError(res.error ?? "불러오지 못했어요.");
      setItems((prev) => [...prev, ...res.items!]);
      const last = res.items.at(-1);
      setCursor(res.items.length < pageSize || !last ? null : cursorOf(last));
    } catch {
      setError("불러오지 못했어요.");
    } finally {
      loading.current = false;
      setPending(false);
    }
  };

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor || error || pending) return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && void load(), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 다 받은 뒤 다시 지켜본다(아직 보이면 곧바로 다음 쪽)
  }, [cursor, error, pending]);

  // 앞 쪽과 겹친 카드(다른 종류와 같은 시각 · 그사이 위로 올라온 담기 소식)는 한 번만
  const seen = new Set(shown);
  const visible = items.filter((i) => (seen.has(itemId(i)) ? false : (seen.add(itemId(i)), true)));
  const divider = dividerIndex(visible, seenAt);
  return (
    <>
      {visible.map((item, i) => (
        <Fragment key={itemId(item)}>
          {i === divider && <FeedDivider />}
          <FeedCard item={item} viewerId={viewerId} />
        </Fragment>
      ))}
      <div ref={sentinel} aria-live="polite" className="flex min-h-14 items-center justify-center text-meta text-muted">
        {error ? (
          <span className="flex flex-col items-center gap-2">
            {error}
            {!error.includes("로그인") && (
              <button type="button" onClick={() => void load()} className="h-10 rounded-full bg-surface px-4 font-semibold text-ink">
                다시 불러오기
              </button>
            )}
          </span>
        ) : cursor ? (
          pending && "불러오는 중"
        ) : (
          first && "더 이전 소식은 없어요"
        )}
      </div>
    </>
  );
}
