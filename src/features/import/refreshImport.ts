import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetchAll";
import { chunks } from "@/lib/supabase/inChunks";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ImportError, type ImportedList, type PlaceSource, type PlaceSourceName } from "@/domain/importedPlace";
import type { ImportMode } from "./importMode";
import { applyToSavedPlaces, saveImportedList } from "./saveImportedList";
import { placeSourceFor } from "./sources";
import { noteVisibilityFromDb, noteVisibilityToDb, type NoteVisibility, type RatingVisibility } from "@/features/rating/rating";

const NOTE_MAX = 300;
const LIST_NAME_MAX = 40;
// 한 번에 이만큼 넘게 빠지면 원본 쪽 일시 오류로 보고 반영하지 않는다
const MAX_REMOVE_RATIO = 0.5;
const MIN_FOR_GUARD = 3;

export type ImportSourceKey = { source: PlaceSourceName; sourceListId: string; mode: ImportMode };
export type RefreshResult =
  | { status: "unchanged" }
  | { status: "updated"; added: number; removed: number; memos: number; rated: number }
  | { status: "unavailable" | "error" | "dropped" };

// 원본 요약 — 반영하는 값(목록 · 메모 · 리스트 이름)만. 장소 자체 정보(이름 · 업종 · 폐업)는 폐업 확인 작업 몫
export function hashList(list: ImportedList): string {
  const places = [...list.places].sort((a, b) => a.sourcePlaceId.localeCompare(b.sourcePlaceId)).map((p) => [p.sourcePlaceId, p.memo, p.alias ?? ""]);
  return createHash("sha256").update(JSON.stringify([list.name, list.memo, places])).digest("hex");
}

// 원본 기록은 서버만 쓴다 (150, 97 R12) — 사용자 키로 읽은 때 · 실패 횟수를 되돌려 새벽 몫을 차지하지 못하게. userId 는 부르는 쪽이 로그인으로 확인한 값
export function importSourcesWriter(client: SupabaseClient): SupabaseClient {
  return createSupabaseAdminClient() ?? client;
}

// 가져올 때 · 새로 고칠 때 기록 남기기
export async function recordImportSource(client: SupabaseClient, userId: string, list: ImportedList, mode: ImportMode, visibility?: RatingVisibility, noteVisibility?: NoteVisibility): Promise<{ error: { code?: string } | null }> {
  const { error } = await importSourcesWriter(client).from("import_sources").upsert(
    {
      user_id: userId,
      source: list.source,
      source_list_id: list.sourceListId,
      mode: mode.kind,
      tier: mode.kind === "tier" ? mode.tier : null,
      list_name: list.name,
      last_hash: hashList(list),
      last_synced_at: new Date().toISOString(),
      status: "ok",
      fail_count: 0,
      // 고르지 않았으면(새로 고침 등) 그 전 값을 그대로 둔다
      ...(visibility ? { visibility } : {}),
      ...(noteVisibility !== undefined ? { note_visibility: noteVisibilityToDb(noteVisibility) } : {}),
    },
    { onConflict: "user_id,source,source_list_id" },
  );
  return { error };
}

// 원본을 다시 읽어 반영
// - 빠진 곳: 먹킷 리스트 · 원본 기록에서만 뺀다 (내 장소 · 등급 · 메모 · 사진은 그대로)
// - 새 곳: 가져올 때 고른 방식대로 추가 (전에 있던 곳은 다시 넣지 않는다 — 내가 리스트에서 뺀 곳이 되살아나지 않게)
// - 원본 메모 · 리스트 이름: 내가 고치지 않은 것만 원본대로
// - 원본이 일부만 오거나 절반 넘게 빠지면 반영하지 않고 실패로 남긴다
export async function refreshImport(client: SupabaseClient, userId: string, key: ImportSourceKey, opts: { placeSource?: PlaceSource } = {}): Promise<RefreshResult> {
  const where = { user_id: userId, source: key.source, source_list_id: key.sourceListId };

  // 그냥 저장한 리스트인데 먹킷 리스트를 지웠으면 새로 고침을 멈춘다
  let listId: string | null = null;
  if (key.mode.kind === "plain") {
    const own = await client.from("lists").select("id").eq("owner_id", userId).eq("source", key.source).eq("source_list_id", key.sourceListId).maybeSingle();
    if (!own.data) {
      await client.from("import_sources").delete().match(where);
      return { status: "dropped" };
    }
    listId = own.data.id as string;
  }

  // 원본 기록이 1000곳을 넘어도 끝까지 — 잘리면 남아 있는 곳을 빠진 곳으로 보고 리스트에서 뺀다
  const before = await fetchAll((from, to) =>
    client.from("imported_items").select("source_place_id, place_id, memo, alias").match(where).order("source_place_id").range(from, to),
  );
  if (before.error) {
    await markFailed(client, userId, key, "error");
    return { status: "error" };
  }
  const oldItems = before.data as { source_place_id: string; place_id: string; memo: string; alias: string }[];
  const known = new Set(oldItems.map((o) => o.source_place_id));

  let list: ImportedList;
  try {
    list = await (opts.placeSource ?? placeSourceFor(key.source)).fetchList(key.sourceListId, { knownIds: known });
  } catch (e) {
    const unavailable = e instanceof ImportError && e.code === "LIST_NOT_FOUND_OR_PRIVATE";
    await markFailed(client, userId, key, unavailable ? "unavailable" : "error");
    return { status: unavailable ? "unavailable" : "error" };
  }

  const fresh = new Map(list.places.map((p) => [p.sourcePlaceId, p]));
  const gone = oldItems.filter((o) => !fresh.has(o.source_place_id));
  const partial = list.skipped.length > 0 || list.places.length < list.expectedCount;
  const tooMany = oldItems.length >= MIN_FOR_GUARD && gone.length / oldItems.length > MAX_REMOVE_RATIO;
  if (partial || tooMany) {
    await markFailed(client, userId, key, "error");
    return { status: "error" };
  }

  // 원본에 그대로 있는 곳도 등급 · 빈 메모를 원본에 맞춤 — 다른 리스트에서 옮겨 와 전에 반영이 안 된 곳 (54)
  const knownNow = list.places.filter((p) => known.has(p.sourcePlaceId));
  let knownRated = 0;
  if (knownNow.length > 0) {
    const ids = new Map(oldItems.map((o) => [o.source_place_id, o.place_id]));
    knownRated = await applyToSavedPlaces(client, userId, knownNow, ids, new Set(knownNow.map((p) => ids.get(p.sourcePlaceId)!)), key.mode, true);
  }

  const prev = await client.from("import_sources").select("last_hash, list_name").match(where).maybeSingle();
  if (prev.data?.last_hash === hashList(list)) {
    await importSourcesWriter(client).from("import_sources").update({ last_synced_at: new Date().toISOString(), status: "ok", fail_count: 0 }).match(where);
    // 원본은 그대로여도 이미 내 장소였던 곳에 등급을 매겼으면 알린다
    return knownRated > 0 ? { status: "updated", added: 0, removed: 0, memos: 0, rated: knownRated } : { status: "unchanged" };
  }

  // 쓰기가 하나라도 실패하면 해시를 저장하지 않는다 — 'updated' 로 끝나 다음 새벽에 '바뀐 것 없음'으로 넘어가던 것 (97 R34)
  let writeFailed = false;
  const wrote = <R extends { error: unknown }>(r: R): R => {
    if (r.error) writeFailed = true;
    return r;
  };

  // 원본 메모가 바뀌었고 내 메모가 예전 원본 그대로면 새 메모로 · 원본 기록의 메모도 갱신
  let memos = 0;
  const changedPlaces: string[] = [];
  for (const old of oldItems) {
    const now = fresh.get(old.source_place_id);
    if (!now) continue;
    // 별명만 바뀌면 원본 기록만 (별명은 원본 기록에서 읽는다, 68-7)
    if (now.memo === old.memo) {
      if ((now.alias ?? "") !== (old.alias ?? "")) {
        wrote(await client.from("imported_items").update({ alias: now.alias ?? "" }).match({ ...where, source_place_id: old.source_place_id }));
        // 새 별명도 이 리스트에 고른 메모 공개 범위로
        if (now.alias) changedPlaces.push(old.place_id);
      }
      continue;
    }
    const res = wrote(
      await client
        .from("user_places")
        .update({ note: now.memo.slice(0, NOTE_MAX) })
        .eq("user_id", userId)
        .eq("place_id", old.place_id)
        .eq("note", old.memo.slice(0, NOTE_MAX))
        .select("place_id"),
    );
    memos += res.data?.length ?? 0;
    if (res.data?.length) changedPlaces.push(old.place_id);
    wrote(await client.from("imported_items").update({ memo: now.memo, alias: now.alias ?? "" }).match({ ...where, source_place_id: old.source_place_id }));
  }

  // 바뀐 메모도 이 리스트에 고른 메모 공개 범위로 — 좁히기만 (DB 함수가 거름, 68-5)
  if (changedPlaces.length > 0 && key.mode.kind === "tier") {
    const src = await client.from("import_sources").select("note_visibility").match(where).maybeSingle();
    const vis = (src.data?.note_visibility as RatingVisibility | null) ?? null;
    if (vis) wrote(await client.rpc("set_imported_note_visibility", { p_user: userId, p_vis: vis, p_places: changedPlaces }));
  }

  // 새 곳만 가져오기 규칙으로
  const added = list.places.filter((p) => !known.has(p.sourcePlaceId));
  // 새로 들어온 곳도 가져올 때 고른 공개 범위로 (68)
  const vis = added.length > 0 && key.mode.kind === "tier" ? await client.from("import_sources").select("visibility, note_visibility").match(where).maybeSingle() : null;
  const saved =
    added.length > 0
      ? await saveImportedList(client, userId, { ...list, places: added }, key.mode, (vis?.data?.visibility as RatingVisibility | null) ?? undefined, noteVisibilityFromDb((vis?.data?.note_visibility as string | null) ?? null))
      : null;

  // 빠진 곳 — 원본 기록 · 먹킷 리스트에서만
  if (gone.length > 0) {
    for (const part of chunks(gone.map((g) => g.source_place_id))) wrote(await client.from("imported_items").delete().match(where).in("source_place_id", part));
    if (listId) {
      const still = await fetchAll((from, to) => client.from("imported_items").select("place_id").match(where).order("source_place_id").range(from, to));
      if (still.error) {
        await markFailed(client, userId, key, "error");
        return { status: "error" };
      }
      const keep = new Set(still.data.map((r) => r.place_id as string));
      const drop = [...new Set(gone.map((g) => g.place_id))].filter((id) => !keep.has(id));
      for (const part of chunks(drop)) wrote(await client.from("list_items").delete().eq("list_id", listId).in("place_id", part));
    }
  }

  // 리스트 이름 — 먹킷에서 고치지 않았으면 원본 이름으로
  if (listId && prev.data && list.name.trim()) {
    wrote(
      await client
        .from("lists")
        .update({ name: list.name.trim().slice(0, LIST_NAME_MAX) })
        .eq("id", listId)
        .eq("name", (prev.data.list_name as string).trim().slice(0, LIST_NAME_MAX)),
    );
  }

  if (writeFailed || (await recordImportSource(client, userId, list, key.mode)).error) {
    await markFailed(client, userId, key, "error");
    return { status: "error" };
  }
  return { status: "updated", added: saved?.added ?? 0, removed: gone.length, memos, rated: knownRated + (saved?.rated ?? 0) };
}

async function markFailed(client: SupabaseClient, userId: string, key: ImportSourceKey, status: "unavailable" | "error"): Promise<void> {
  const where = { user_id: userId, source: key.source, source_list_id: key.sourceListId };
  const row = await client.from("import_sources").select("fail_count").match(where).maybeSingle();
  await importSourcesWriter(client)
    .from("import_sources")
    .update({ status, fail_count: ((row.data?.fail_count as number | undefined) ?? 0) + 1, last_synced_at: new Date().toISOString() })
    .match(where);
}
