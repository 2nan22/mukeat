import type { SupabaseClient } from "@supabase/supabase-js";
import { topCuisines } from "@/components/ui/ListThumb";
import type { Cuisine } from "@/domain/cuisine";
import { getPlaceCovers } from "@/features/place/covers";
import type { Face } from "@/features/share/listReactions";
import { SocialError } from "./social";

// 피드 리스트 소식 (176) — 만들었어요 · 담았어요 · 같은 날 셋 이상 공개 묶음. 규칙은 DB 함수 list_news 한 곳
// key: 소식 하나 — 같은 리스트 같은 날 담기는 하루 한 카드라 그날 담으면 key 는 그대로, 자리(at)만 올라온다
export type ListNewsPlace = { placeId: string; name: string; cuisine: Cuisine; foodKind: string | null };
export type ListNews = {
  kind: "created" | "added" | "bundle";
  at: string;
  key: string;
  ownerId: string;
  ownerNickname: string;
  listId: string | null;
  listName: string;
  total: number;
  added: number;
  saves: number;
  saved: boolean;
  followingLikes: number;
  likedFaces: Face[];
  places: ListNewsPlace[];
  photos: string[];
  cuisines: Cuisine[];
  lists: { id: string; name: string; count: number }[];
};

type Row = {
  kind: ListNews["kind"];
  at: string;
  key: string;
  owner_id: string;
  owner_nickname: string;
  list_id: string | null;
  list_name: string | null;
  total: number;
  added: number;
  saves: number;
  saved: boolean;
  following_likes: number;
  liked_faces: string[] | null;
  places: ListNewsPlace[] | null;
  points: { placeId: string; cuisine: Cuisine }[] | null;
  lists: { id: string; name: string; count: number }[] | null;
};

export type NewsCursor = { at: string; ownerId: string | null; key: string | null };

// 사진 넷 — 이번에 담긴 곳 먼저(DB 가 그 순서로 줌), 사진 있는 곳만. faces: 홈 얼굴 줄은 사진 · 얼굴을 쓰지 않는다
export async function getListNews(supabase: SupabaseClient, { after, limit, faces = false }: { after?: NewsCursor; limit: number; faces?: boolean }): Promise<ListNews[]> {
  const { data, error } = await supabase.rpc("list_news", {
    p_before: after?.at ?? null,
    p_limit: limit,
    p_before_owner: after?.ownerId ?? null,
    p_before_key: after?.key ?? null,
  });
  if (error) throw new SocialError("list_news", error.code);
  const rows = data as Row[];
  const points = rows.flatMap((r) => r.points ?? []);
  const faceIds = [...new Set(rows.flatMap((r) => r.liked_faces ?? []))];
  const [covers, people] = faces
    ? [new Map(), [] as { id: string; nickname: string }[]]
    : await Promise.all([
        getPlaceCovers(supabase, points.map((p) => p.placeId)),
        faceIds.length ? supabase.from("profiles").select("id, nickname").in("id", faceIds).then((r) => (r.data ?? []) as { id: string; nickname: string }[]) : [],
      ]);
  const nick = new Map(people.map((p) => [p.id, p.nickname ?? ""]));
  return rows.map((r) => ({
    kind: r.kind,
    at: r.at,
    key: r.key,
    ownerId: r.owner_id,
    ownerNickname: r.owner_nickname,
    listId: r.list_id,
    listName: r.list_name ?? "",
    total: r.total,
    added: r.added,
    saves: r.saves,
    saved: r.saved,
    followingLikes: r.following_likes ?? 0,
    likedFaces: (r.liked_faces ?? []).flatMap((id) => (nick.get(id) ? [{ id, nickname: nick.get(id)! }] : [])),
    places: r.places ?? [],
    photos: (r.points ?? []).flatMap((p) => (covers.get(p.placeId) ? [covers.get(p.placeId)!.url] : [])).slice(0, 4),
    cuisines: topCuisines(r.points ?? []),
    lists: r.lists ?? [],
  }));
}
