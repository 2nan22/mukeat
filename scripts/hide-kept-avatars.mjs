// 153 배포 전에 감춰 둔 프로필 사진의 옛 공개 주소 끊기 · 내 폴더의 남은 파일 정리 (3차 QA T04 · T05, 결정 D1 A)
// - 대상: 올린 사진(photo_path)이 있는데 지금 사진이 안 보이는 사람(avatar_url 비었거나 캐릭터를 보이는 중)
//   파일 이름을 새로 바꾸고 avatar_url 을 비운다. 사진은 남는다(144). 보이는 사진은 건드리지 않는다
// - 폴더에서 photo_path 가 아닌 파일(저장 안 한 파일 · 지우기 실패한 옛 사진)은 지운다
// - 여러 번 돌려도 된다. 153 코드 배포 뒤에 돌린다(옛 코드는 감출 때 이름을 안 바꿈)
// 쓰는 법
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/hide-kept-avatars.mjs --dry   ← 몇 명인지만
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/hide-kept-avatars.mjs         ← 실제로 바꿈
//   운영에 돌릴 때는 --prod 를 붙여야 한다(실수 방지)
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const URL_ = process.env.SUPABASE_URL;
const SECRET = process.env.SUPABASE_SECRET_KEY;
const DRY = process.argv.includes("--dry");
const PROD = process.argv.includes("--prod");
if (!URL_ || !SECRET) throw new Error("SUPABASE_URL, SUPABASE_SECRET_KEY 필요");
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(URL_) && !PROD) throw new Error("로컬이 아니면 --prod 를 붙여 주세요");

const BUCKET = "avatars";
const db = createClient(URL_, SECRET, { auth: { persistSession: false } });

const { data: people, error } = await db.from("profiles").select("id, avatar_url, photo_path").not("photo_path", "is", null);
if (error) throw new Error(`profiles 조회 실패: ${error.code}`);
const { data: shownRows } = await db.from("growth_public").select("user_id").eq("shown", true).in("user_id", people.map((p) => p.id));
const shown = new Set((shownRows ?? []).map((r) => r.user_id));

let renamed = 0;
let swept = 0;
for (const p of people) {
  const hidden = !p.avatar_url || shown.has(p.id);
  let keep = p.photo_path;
  if (hidden) {
    const next = `${p.id}/${randomUUID().replaceAll("-", "")}.jpg`;
    if (!DRY) {
      const moved = await db.storage.from(BUCKET).move(p.photo_path, next);
      if (moved.error) {
        console.warn("이름 바꾸기 실패(파일 없음 등), 건너뜀");
        continue;
      }
      const up = await db.from("profiles").update({ avatar_url: null, photo_path: next }).eq("id", p.id);
      if (up.error) {
        await db.storage.from(BUCKET).move(next, p.photo_path);
        console.warn(`profiles 쓰기 실패: ${up.error.code}`);
        continue;
      }
      keep = next;
    }
    renamed += 1;
  }
  const { data: files } = await db.storage.from(BUCKET).list(p.id, { limit: 100 });
  const stale = (files ?? []).map((f) => `${p.id}/${f.name}`).filter((f) => f !== keep && f !== p.photo_path);
  if (stale.length && !DRY) await db.storage.from(BUCKET).remove(stale);
  swept += stale.length;
}
// 사진을 저장하지 않은 사람의 폴더(올리기만 하고 끝난 파일)
const withPhoto = new Set(people.map((p) => p.id));
for (let offset = 0; ; offset += 1000) {
  const { data: folders, error: listError } = await db.storage.from(BUCKET).list("", { limit: 1000, offset });
  if (listError) throw new Error("폴더 목록 실패");
  for (const f of folders.filter((f) => !withPhoto.has(f.name))) {
    const { data: files } = await db.storage.from(BUCKET).list(f.name, { limit: 100 });
    const stale = (files ?? []).map((x) => `${f.name}/${x.name}`);
    if (stale.length && !DRY) await db.storage.from(BUCKET).remove(stale);
    swept += stale.length;
  }
  if (folders.length < 1000) break;
}
console.log(`${DRY ? "(dry) " : ""}사진 있는 사람 ${people.length}명, 이름 바꿈 ${renamed}명, 지운 파일 ${swept}개`);
