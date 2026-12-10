import Link from "next/link";
import { ListThumb, topCuisines } from "@/components/ui/ListThumb";
import { MetaLine } from "@/components/ui/MetaLine";
import type { Cuisine } from "@/domain/cuisine";
import { VISIBILITY_LABEL, type ListSummary, type ListThumb as Thumb } from "@/features/lists/lists";
import type { SavedList } from "@/features/share/savedLists";
import type { RecentList } from "@/features/social/social";
import type { FollowingList } from "./followingLists";
import { SectionHead } from "./HomeSections";
import { LikedLine } from "@/features/share/ListLikes";

const MAX = 10;
type Covers = Record<string, string>;

const coverPhotos = (l: RecentList, covers: Covers) => l.points.flatMap((p) => (covers[p.placeId] ? [covers[p.placeId]] : [])).slice(0, 4);

// 리스트 이름은 두 줄까지 — 긴 테마 이름이 잘려 뜻을 잃지 않게
const NAME = "line-clamp-2 text-[16px] leading-[1.4] font-semibold tracking-[-0.015em]";

// 홈 리스트 카드 156px — 내 리스트 · 많이 저장된 리스트 같은 모양
export function ListCard({ href, name, photos, cuisines, meta, fresh = 0 }: { href: string; name: string; photos: string[]; cuisines: Cuisine[]; meta: (string | null | undefined)[]; fresh?: number }) {
  return (
    <Link href={href} className="flex w-[156px] flex-col gap-1">
      <ListThumb size="card" frame="size-[156px] rounded-[16px]" photos={photos} cuisines={cuisines} />
      <span className={`mt-1 ${NAME}`}>{name}</span>
      <MetaLine items={meta} />
      {fresh > 0 && <FreshLine count={fresh} />}
    </Link>
  );
}

function FreshLine({ count }: { count: number }) {
  return (
    <span className="flex items-center gap-1.5 text-meta font-semibold text-ink">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-ink" />
      새로 담긴 곳 {count}
    </span>
  );
}

function Row({ children }: { children: React.ReactNode[] }) {
  return <ul className="relative flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">{children}</ul>;
}

// 팔로잉의 리스트 — 280px 큰 카드, 사진 2×2 · 이름 두 줄 · N곳 | 이번 주 담긴 곳 N | 사람
// '새로 담긴 곳'은 저장한 리스트의 본 뒤 수 하나로만 — 여기는 이레 안 직접 담은 곳이라 말을 가름 (180, 177 D5)
export function FollowingListsRow({ lists, covers }: { lists: FollowingList[]; covers: Covers }) {
  return (
    <section className="flex flex-col gap-3">
      <SectionHead title="팔로잉의 리스트" />
      <Row>
        {lists.map((l) => (
          <li key={l.id} className="shrink-0">
            <Link href={`/l/${l.id}`} className="flex w-[280px] flex-col gap-1.5">
              <ListThumb size="card" frame="aspect-[7/5] rounded-[16px]" photos={coverPhotos(l, covers)} cuisines={topCuisines(l.points)} />
              <span className={NAME}>{l.name}</span>
              <MetaLine items={[`${l.count}곳`, l.fresh > 0 ? `이번 주 담긴 곳 ${l.fresh}` : null, l.ownerNickname]} />
              {/* 좋아한 팔로잉이 있을 때만 — 버튼은 /l 에만 (174 A안) */}
              <LikedLine followingLikes={l.likedFollowing} faces={l.likedFaces} />
            </Link>
          </li>
        ))}
      </Row>
    </section>
  );
}

// 내 리스트 — 만든 리스트와 저장한 리스트를 한 줄에. 저장한 리스트에 새로 담긴 곳이 있으면 맨 앞
// 하나도 없으면 만들기 안내 한 줄 — 위 '새 리스트' 칸과 같은 곳으로
export function MyListsRow({ lists, thumbs, saved, savedThumbs }: { lists: ListSummary[]; thumbs: Map<string, Thumb>; saved: SavedList[]; savedThumbs: Map<string, Thumb> }) {
  const fresh = saved.filter((l) => l.newCount > 0);
  const rest = saved.filter((l) => l.newCount === 0);
  const savedCard = (l: SavedList) => (
    // 'N곳 | 주인' — 어디서나 같은 순서, 긴 닉네임만 잘리게 주인은 끝 (184 D2)
    <ListCard key={`s:${l.id}`} href={`/l/${l.id}`} name={l.name} photos={savedThumbs.get(l.id)?.photos ?? []} cuisines={savedThumbs.get(l.id)?.cuisines ?? l.cuisines} meta={[`${l.count}곳`, l.ownerNickname]} fresh={l.newCount} />
  );
  const cards = [
    ...fresh.map((l) => savedCard(l)),
    ...lists.map((l) => (
      <ListCard
        key={l.id}
        href={`/lists/${l.id}`}
        name={l.name}
        photos={thumbs.get(l.id)?.photos ?? []}
        cuisines={thumbs.get(l.id)?.cuisines ?? []}
        meta={[`${l.count}곳`, VISIBILITY_LABEL[l.visibility]]}
      />
    )),
    ...rest.map((l) => savedCard(l)),
  ].slice(0, MAX);
  return (
    <section className="flex flex-col gap-3">
      <SectionHead title="내 리스트" more="/lists" />
      {cards.length > 0 ? (
        <Row>
          {cards.map((c) => (
            <li key={c.key} className="shrink-0">
              {c}
            </li>
          ))}
        </Row>
      ) : (
        <Link href="/lists/new" className="mx-5 flex min-h-[52px] items-center justify-between gap-3 rounded-[14px] bg-surface px-4">
          <span className="min-w-0 truncate text-meta text-muted">지역, 음식 종류, 테마로 묶어 보세요</span>
          <span className="shrink-0 text-[16px] font-semibold tracking-[-0.015em]">새 리스트 만들기</span>
        </Link>
      )}
    </section>
  );
}

// 저장된 리스트가 하나라도 있으면 '요즘 많이 저장된', 아직 없으면 '새로 올라온' — 제목이 사실과 맞게
export function RecentLists({ lists, covers = {} }: { lists: RecentList[]; covers?: Covers }) {
  if (lists.length === 0) return null;
  const popular = lists.some((l) => (l.saves ?? 0) > 0);
  return (
    <section className="flex flex-col gap-3">
      <SectionHead title={popular ? "요즘 많이 저장된 리스트" : "새로 올라온 리스트"} more="/lists/popular" />
      <Row>
        {lists.slice(0, 6).map((l) => (
          <li key={l.id} className="shrink-0">
            <ListCard
              href={`/l/${l.id}`}
              name={l.name}
              photos={coverPhotos(l, covers)}
              cuisines={topCuisines(l.points)}
              // 'N곳 | N명 저장 | 주인' — MetaLine 은 마지막 항목만 말줄임이라 주인을 끝에
              meta={[`${l.count}곳`, l.saves ? `${l.saves}명 저장` : null, l.ownerNickname]}
            />
          </li>
        ))}
      </Row>
    </section>
  );
}
