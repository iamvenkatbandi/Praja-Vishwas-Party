import { promises as fs } from "node:fs";
import path from "node:path";
import { currentAdmin, can } from "./auth";
import { newId, sqlClient, type AdminUser } from "./db";
import { approves, isDraft, ownPlace, reaches, desksOf, seesPost, type SocialPlace, type SocialPost, type SocialShare } from "@/lib/social";
import { addDays, dayIST } from "@/lib/legal";

/*
 * Storage for the Social Media Wing's posts, places, shares and pictures: their own tables (or .data/social on your own
 * computer), so that no other page loads them. Nothing here checks who is asking; the views and actions do.
 */

interface Kinds { post: SocialPost; place: SocialPlace }
type Kind = keyof Kinds;
export type ShareRow = { postId: string; place: string } & SocialShare;

const dir = () => path.join(process.env.PVP_DATA_DIR || path.join(process.cwd(), ".data"), "social");
const fileOf = (kind: string, id: string) => path.join(dir(), kind, `${encodeURIComponent(id)}.json`);
const pictureOf = (id: string) => path.join(dir(), "files", encodeURIComponent(id));
const isId = (s: string) => /^[0-9a-f-]{36}$/.test(s);
const readJson = <T>(file: string) => fs.readFile(file, "utf8").then((t) => JSON.parse(t) as T, () => null);
async function writeJson(file: string, data: unknown) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(data, null, 2), { mode: 0o600 });
}
const namesIn = (kind: string) => fs.readdir(path.join(dir(), kind)).then((n) => n.filter((x) => x.endsWith(".json")).map((x) => decodeURIComponent(x.slice(0, -5))), () => [] as string[]);
/** Local files are changed one after another; in Postgres the row is locked. */
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn);
  queue = run.catch(() => undefined);
  return run;
}

let tableReady = false;
/** Whether posts can be kept: the tables exist (009_pvp_social.sql has been run). */
export async function socialOn(): Promise<boolean> {
  const client = sqlClient();
  if (!client || tableReady) return true;
  try {
    const s = await client;
    const [r] = await s<{ ok: boolean }[]>`select to_regclass('pvp.social_files') is not null as ok`;
    return (tableReady = r.ok);
  } catch {
    return false;
  }
}

export async function getRecord<K extends Kind>(kind: K, id: string): Promise<Kinds[K] | null> {
  const client = sqlClient();
  if (!client) return readJson<Kinds[K]>(fileOf(kind, id));
  const s = await client;
  const [r] = await s<{ data: Kinds[K] }[]>`select data from pvp.social_records where kind = ${kind} and id = ${id}`;
  return r?.data ?? null;
}

/** A post as lists need it: without the words and the log. */
export type PostHead = Omit<SocialPost, "words" | "log">;
export async function listPosts(): Promise<PostHead[]> {
  const client = sqlClient();
  if (client) {
    const s = await client;
    return (await s<{ data: PostHead }[]>`select data - 'words' - 'log' as data from pvp.social_records where kind = 'post'`).map((r) => r.data);
  }
  return (await Promise.all((await namesIn("post")).map((id) => getRecord("post", id)))).filter((x) => x !== null);
}
export async function listPlaces(): Promise<SocialPlace[]> {
  const client = sqlClient();
  if (client) {
    const s = await client;
    return (await s<{ data: SocialPlace }[]>`select data from pvp.social_records where kind = 'place'`).map((r) => r.data);
  }
  return (await Promise.all((await namesIn("place")).map((id) => getRecord("place", id)))).filter((x) => x !== null);
}

/** Adds a record. One that is already there stays as it is. */
export async function addRecord<K extends Kind>(kind: K, data: Kinds[K]) {
  const client = sqlClient();
  if (!client) return inTurn(async () => void ((await getRecord(kind, data.id)) ?? (await writeJson(fileOf(kind, data.id), data))));
  const s = await client;
  await s`insert into pvp.social_records (id, kind, data) values (${data.id}, ${kind}, ${s.json(data as unknown as Parameters<typeof s.json>[0])}) on conflict (id) do nothing`;
}

/** Changes one record while it is locked. `change` edits it in place, or answers with an error, and then nothing is saved. */
export async function updateRecord<K extends Kind>(kind: K, id: string, change: (r: Kinds[K]) => string | void): Promise<{ error: string } | { record: Kinds[K] }> {
  const gone = { error: "This was not found. Someone may have deleted it." };
  const client = sqlClient();
  if (client) {
    const s = await client;
    return (await s.begin(async (t) => {
      const [r] = await t<{ data: Kinds[K] }[]>`select data from pvp.social_records where kind = ${kind} and id = ${id} for update`;
      if (!r) return gone;
      const error = change(r.data);
      if (error) return { error };
      await t`update pvp.social_records set data = ${t.json(r.data as unknown as Parameters<typeof t.json>[0])}, updated_at = now() where id = ${id}`;
      return { record: r.data };
    })) as { error: string } | { record: Kinds[K] };
  }
  return inTurn(async () => {
    const record = await getRecord(kind, id);
    if (!record) return gone;
    const error = change(record);
    if (error) return { error };
    await writeJson(fileOf(kind, id), record);
    return { record };
  });
}

/** Deletes a record. A post's pictures and shares go with it. */
export async function deleteRecord(kind: Kind, id: string) {
  const client = sqlClient();
  if (client) {
    const s = await client;
    await s`delete from pvp.social_records where kind = ${kind} and id = ${id}`;
    return;
  }
  const p = kind === "post" ? await getRecord("post", id) : null;
  for (const x of p?.pictures ?? []) await fs.rm(pictureOf(x.id), { force: true });
  await fs.rm(fileOf(kind, id), { force: true });
}

/* ---------- what each place did ---------- */

export async function listShares(by: { postId: string } | { place: string } | { postIds: string[] }): Promise<ShareRow[]> {
  const client = sqlClient();
  if (client) {
    const s = await client;
    const where = "postId" in by ? s`post_id = ${by.postId}` : "place" in by ? s`place = ${by.place}` : s`post_id = any(${by.postIds})`;
    return (await s<{ postId: string; place: string; data: SocialShare }[]>`select post_id as "postId", place, data from pvp.social_shares where ${where}`).map(({ data, ...r }) => ({ ...r, ...data }));
  }
  const all = (await Promise.all((await namesIn("share")).map((n) => readJson<ShareRow>(fileOf("share", n))))).filter((x) => x !== null);
  return all.filter((x) => ("postId" in by ? x.postId === by.postId : "place" in by ? x.place === by.place : by.postIds.includes(x.postId)));
}

/** How many constituencies have posted each post. `area` is the start of a place's key: "AP/" or "AP/Guntur/". */
export async function shareCounts(areas: string[]): Promise<Record<string, number>> {
  const client = sqlClient();
  if (client) {
    const s = await client;
    const rows = await s<{ id: string; n: number }[]>`
      select post_id as id, count(*)::int as n from pvp.social_shares
      where place like any(${areas.map((a) => `${a}%`)}) and data->'links' <> '{}'::jsonb group by post_id`;
    return Object.fromEntries(rows.map((r) => [r.id, r.n]));
  }
  const out: Record<string, number> = {};
  for (const n of await namesIn("share")) {
    const x = await readJson<ShareRow>(fileOf("share", n));
    if (x && Object.keys(x.links).length && areas.some((a) => x.place.startsWith(a))) out[x.postId] = (out[x.postId] ?? 0) + 1;
  }
  return out;
}

/** Changes what one place did with one post. `change` also gets the lines of the other places, because no two may be the same. */
export async function updateShare(postId: string, place: string, change: (x: SocialShare, otherLines: string[]) => string | void): Promise<{ error: string } | { share: SocialShare }> {
  const client = sqlClient();
  if (client) {
    const s = await client;
    return (await s.begin(async (t) => {
      // The post is locked, so that two places cannot save the same line at the same moment.
      const [post] = await t`select 1 from pvp.social_records where kind = 'post' and id = ${postId} for update`;
      if (!post) return { error: "This post was not found." };
      const rows = await t<{ place: string; line: string | null }[]>`select place, data->>'line' as line from pvp.social_shares where post_id = ${postId}`;
      const [mine] = await t<{ data: SocialShare }[]>`select data from pvp.social_shares where post_id = ${postId} and place = ${place}`;
      const share = mine?.data ?? { links: {} };
      const error = change(share, rows.filter((r) => r.place !== place && r.line).map((r) => r.line!));
      if (error) return { error };
      await t`insert into pvp.social_shares (post_id, place, data) values (${postId}, ${place}, ${t.json(share as unknown as Parameters<typeof t.json>[0])})
              on conflict (post_id, place) do update set data = excluded.data, updated_at = now()`;
      return { share };
    })) as { error: string } | { share: SocialShare };
  }
  return inTurn(async () => {
    const rows = await listShares({ postId });
    const { postId: _p, place: _k, ...share } = rows.find((r) => r.place === place) ?? { postId, place, links: {} };
    const error = change(share, rows.filter((r) => r.place !== place && r.line).map((r) => r.line!));
    if (error) return { error };
    await writeJson(fileOf("share", `${postId} ${place}`), { postId, place, ...share });
    return { share };
  });
}

/** How much waits for this person: posts to approve or sent back, posts of the last week not posted yet, and stopped posts still up. */
export async function socialWaiting(u: AdminUser): Promise<number> {
  if (!can.social(u) || !(await socialOn())) return 0;
  const posts = (await listPosts()).filter((p) => seesPost(u, p));
  const own = ownPlace(u);
  if (own) {
    const today = dayIST();
    const done = new Map((await listShares({ place: own })).map((x) => [x.postId, x]));
    return posts.filter((p) => {
      const x = done.get(p.id);
      const posted = !!x && Object.keys(x.links).length > 0;
      return reaches(p, own) && (p.status === "approved" ? p.day <= today && p.day >= addDays(today, -7) && !posted : p.status === "stopped" && posted && !x?.downAt);
    }).length;
  }
  return posts.filter((p) => (approves(u).includes(p.from) ? p.status === "review" : desksOf(u).includes(p.from) && isDraft(p) && !!p.backReason)).length;
}

/* ---------- pictures ---------- */

const MAX_PICTURE = 4 * 1024 * 1024;
export const MAX_PICTURES = 10;
const typeOf = (b: Buffer) => (b.length > 8 && b.readUInt32BE(0) === 0x89504e47 ? "image/png" : b.length > 3 && b.readUIntBE(0, 3) === 0xffd8ff ? "image/jpeg" : null);

export async function deletePicture(id: string) {
  if (!isId(id)) return;
  const client = sqlClient();
  if (!client) return fs.rm(pictureOf(id), { force: true });
  const s = await client;
  await s`delete from pvp.social_files where id = ${id}`;
}

const say = (error: string, status: number) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** POST /api/admin/social-pictures/:post: the bytes of one JPEG or PNG. Adds it to a post that is still being made. */
export async function POST(req: Request, postId: string) {
  const u = await currentAdmin();
  if (!u) return say("You are signed out. Sign in again.", 401);
  const may = (p: SocialPost) => desksOf(u).includes(p.from) && isDraft(p);
  const before = can.social(u) && (await socialOn()) ? await getRecord("post", postId) : null;
  if (!before || !may(before)) return say("Pictures can be added only while the post is being made.", 403);
  if (Number(req.headers.get("content-length")) > MAX_PICTURE) return say("The picture is larger than 4 MB.", 413);
  const data = Buffer.from(await req.arrayBuffer());
  const type = typeOf(data);
  if (!type) return say("Only JPG and PNG pictures can be added.", 400);
  if (data.length > MAX_PICTURE) return say("The picture is larger than 4 MB.", 413);
  const id = newId();
  const client = sqlClient();
  if (client) {
    const s = await client;
    await s`insert into pvp.social_files (id, post_id, type, data) values (${id}, ${postId}, ${type}, ${data})`;
  } else {
    await fs.mkdir(path.dirname(pictureOf(id)), { recursive: true });
    await fs.writeFile(pictureOf(id), data, { mode: 0o600 });
  }
  const r = await updateRecord("post", postId, (p) => {
    if (!may(p)) return "This post is no longer being made.";
    if (p.pictures.length >= MAX_PICTURES) return `A post can have ${MAX_PICTURES} pictures.`;
    p.pictures.push({ id, type, name: `${p.postNo} ${p.pictures.length + 1}` });
    if (p.status === "idea") p.status = "making";
    p.updatedAt = new Date().toISOString();
  });
  if ("error" in r) {
    await deletePicture(id);
    return say(r.error, 409);
  }
  return Response.json({ id });
}

/** GET /api/admin/social-pictures/:post/:picture, for everybody who may see the post. */
export async function GET(_: Request, postId: string, id: string) {
  const u = await currentAdmin();
  if (!u) return say("signed_out", 401);
  const p = can.social(u) && isId(id) && (await socialOn()) ? await getRecord("post", postId) : null;
  let data: Buffer | null = null;
  if (p && seesPost(u, p) && p.pictures.some((x) => x.id === id)) {
    const client = sqlClient();
    if (client) {
      const s = await client;
      data = (await s<{ data: Buffer }[]>`select data from pvp.social_files where id = ${id}`)[0]?.data ?? null;
    } else data = await fs.readFile(pictureOf(id)).catch(() => null);
  }
  const type = data && typeOf(data);
  if (!data || !type) return say("not_found", 404);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
