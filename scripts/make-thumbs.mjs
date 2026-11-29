// 예전 평가 사진에 작은 사진(<이름>.t.jpg, 긴 변 800px)을 만들어 같은 폴더에 올린다 (104, 전체 QA 97 R24)
// - 원본은 건드리지 않는다. 이미 작은 사진이 있으면 건너뛴다. 여러 번 돌려도 된다
// - 작은 사진이 없어도 화면은 원본으로 보이니, 이 스크립트는 속도를 위한 것이지 꼭 돌려야 하는 것은 아니다
// 쓰는 법
//   pnpm dlx 대신 한 번만: pnpm add -D sharp   (또는 npm i --no-save sharp)
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/make-thumbs.mjs --dry   ← 몇 장인지만
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/make-thumbs.mjs         ← 실제로 올림
//   운영에 돌릴 때는 --prod 를 붙여야 한다(실수 방지)
import { createClient } from "@supabase/supabase-js";

const URL_ = process.env.SUPABASE_URL;
const SECRET = process.env.SUPABASE_SECRET_KEY;
const DRY = process.argv.includes("--dry");
const PROD = process.argv.includes("--prod");
if (!URL_ || !SECRET) throw new Error("SUPABASE_URL, SUPABASE_SECRET_KEY 필요");
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(URL_) && !PROD) throw new Error("로컬이 아니면 --prod 를 붙여 주세요");

const BUCKET = "rating-media";
const EDGE = 800;
const PAGE = 1000;
const db = createClient(URL_, SECRET, { auth: { persistSession: false } });
const thumbOf = (path) => (/\.jpg$/i.test(path) && !/\.t\.jpg$/i.test(path) ? path.replace(/\.jpg$/i, ".t.jpg") : null);

async function allImagePaths() {
  const out = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from("rating_media").select("path").eq("kind", "image").order("id").range(from, from + PAGE - 1);
    if (error) throw new Error(`rating_media 조회 실패: ${error.code}`);
    out.push(...data.map((r) => r.path));
    if (data.length < PAGE) return out;
  }
}

// 폴더(<사용자>/<장소>)마다 한 번만 목록을 읽어 이미 있는 작은 사진을 가린다
async function existingIn(folder) {
  const { data, error } = await db.storage.from(BUCKET).list(folder, { limit: 1000 });
  if (error) throw new Error(`목록 실패: ${folder}`);
  return new Set(data.map((f) => `${folder}/${f.name}`));
}

const paths = (await allImagePaths()).filter(thumbOf);
const byFolder = new Map();
for (const p of paths) {
  const folder = p.split("/").slice(0, 2).join("/");
  byFolder.set(folder, [...(byFolder.get(folder) ?? []), p]);
}
const todo = [];
for (const [folder, list] of byFolder) {
  const have = await existingIn(folder);
  // 원본 파일이 실제로 있고 작은 사진이 아직 없는 것만
  todo.push(...list.filter((p) => have.has(p) && !have.has(thumbOf(p))));
}
console.info("사진 %d장 가운데 작은 사진을 만들 것 %d장", paths.length, todo.length);
if (DRY || todo.length === 0) process.exit(0);

const { default: sharp } = await import("sharp").catch(() => {
  throw new Error("sharp 가 없어요. 먼저 pnpm add -D sharp");
});
let done = 0;
let failed = 0;
for (const path of todo) {
  try {
    const file = await db.storage.from(BUCKET).download(path);
    if (file.error) throw new Error("download");
    const small = await sharp(Buffer.from(await file.data.arrayBuffer())).rotate().resize({ width: EDGE, height: EDGE, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
    const up = await db.storage.from(BUCKET).upload(thumbOf(path), small, { contentType: "image/jpeg", upsert: false });
    if (up.error) throw new Error("upload");
    done += 1;
  } catch (e) {
    failed += 1;
    console.warn("실패: %s (%s)", path.split("/").pop(), e instanceof Error ? e.message : "unknown");
  }
  if ((done + failed) % 50 === 0) console.info("%d / %d", done + failed, todo.length);
}
console.info("끝: 만든 것 %d장, 실패 %d장", done, failed);
