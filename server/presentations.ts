import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { currentAdmin } from "./auth";
import { sqlClient } from "./db";

/*
 * Presentations saved for the team. They have their own tables (or .data/presentations on your own computer), because
 * they are too big for the main store, which is read as a whole. A picture is kept once, under the SHA-256 of its bytes.
 */

export interface SavedSlide { key: string; id: string; html: string }
export interface SavedPresentation {
  id: string;
  name: string;
  lang: "both" | "te" | "en";
  slides: SavedSlide[];
  version: number;
  createdBy: string;
  createdById: string;
  updatedBy: string;
  updatedAt: string;
}
/** What the list shows: the first slide and how many there are, not the slides themselves. */
export type PresentationRow = Omit<SavedPresentation, "slides"> & { count: number; first: SavedSlide };

const MAX_PICTURE = 4 * 1024 * 1024;
const isId = (s: string) => /^[0-9a-f-]{36}$/.test(s);
const isPicture = (s: string) => /^[0-9a-f]{64}$/.test(s);
const dir = () => path.join(process.env.PVP_DATA_DIR || path.join(process.cwd(), ".data"), "presentations");
const fileOf = (id: string) => path.join(dir(), `${id}.json`);
const pictureOf = (id: string) => path.join(dir(), "pictures", id);

let tableReady = false;
/** Whether presentations can be saved: the tables exist (005_pvp_presentations.sql has been run). */
export async function presentationsOn(): Promise<boolean> {
  const client = sqlClient();
  if (!client || tableReady) return true;
  try {
    const s = await client;
    const [r] = await s<{ ok: boolean }[]>`select to_regclass('pvp.presentation_pictures') is not null as ok`;
    return (tableReady = r.ok);
  } catch {
    return false;
  }
}

type Row = { updatedAt: Date };
const dated = <T extends Row>(r: T) => ({ ...r, updatedAt: r.updatedAt.toISOString() });

export async function listPresentations(): Promise<PresentationRow[]> {
  const client = sqlClient();
  if (client) {
    const s = await client;
    const rows = await s<(Omit<PresentationRow, "updatedAt"> & Row)[]>`
      select id, name, lang, version, created_by as "createdBy", created_by_id as "createdById", updated_by as "updatedBy", updated_at as "updatedAt",
             jsonb_array_length(slides) as count, slides->0 as first
      from pvp.presentations order by updated_at desc limit 500`;
    return rows.map(dated);
  }
  const names = await fs.readdir(dir()).catch(() => [] as string[]);
  const all = await Promise.all(names.filter((n) => n.endsWith(".json")).map((n) => getPresentation(n.slice(0, -5))));
  return all
    .filter((p) => p !== null)
    .map(({ slides, ...p }) => ({ ...p, count: slides.length, first: slides[0] }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getPresentation(id: string): Promise<SavedPresentation | null> {
  if (!isId(id)) return null;
  const client = sqlClient();
  if (!client) return fs.readFile(fileOf(id), "utf8").then((t) => JSON.parse(t) as SavedPresentation, () => null);
  const s = await client;
  const [r] = await s<(Omit<SavedPresentation, "updatedAt"> & Row)[]>`
    select id, name, lang, slides, version, created_by as "createdBy", created_by_id as "createdById", updated_by as "updatedBy", updated_at as "updatedAt"
    from pvp.presentations where id = ${id}`;
  return r ? dated(r) : null;
}

/** Adds a presentation, or replaces version `version - 1` of it. Returns false when somebody saved or deleted it in between. */
export async function putPresentation(p: SavedPresentation): Promise<boolean> {
  const client = sqlClient();
  if (!client) {
    const old = await getPresentation(p.id);
    if ((old?.version ?? 0) !== p.version - 1) return false;
    await fs.mkdir(dir(), { recursive: true });
    await fs.writeFile(fileOf(p.id), JSON.stringify(p), { mode: 0o600 });
    return true;
  }
  const s = await client;
  const slides = s.json(p.slides as unknown as Parameters<typeof s.json>[0]);
  const done =
    p.version === 1
      ? await s`insert into pvp.presentations (id, name, lang, slides, created_by, created_by_id, updated_by, updated_at)
                values (${p.id}, ${p.name}, ${p.lang}, ${slides}, ${p.createdBy}, ${p.createdById}, ${p.updatedBy}, ${p.updatedAt})`
      : await s`update pvp.presentations set name = ${p.name}, lang = ${p.lang}, slides = ${slides}, version = ${p.version}, updated_by = ${p.updatedBy}, updated_at = ${p.updatedAt}
                where id = ${p.id} and version = ${p.version - 1}`;
  return done.count === 1;
}

/** Deletes a presentation, and pictures that no presentation has used for a month (somebody may still be working with newer ones). */
export async function removePresentation(id: string) {
  if (!isId(id)) return;
  const client = sqlClient();
  if (!client) return fs.rm(fileOf(id), { force: true });
  const s = await client;
  await s`delete from pvp.presentations where id = ${id}`;
  await s`delete from pvp.presentation_pictures x where x.created_at < now() - interval '30 days'
          and not exists (select 1 from pvp.presentations p where strpos(p.slides::text, x.id) > 0)`;
}

/* ---------- pictures ---------- */

const signedOut = () => Response.json({ error: "signed_out" }, { status: 401 });
const typeOf = (b: Buffer) => (b.length > 8 && b.readUInt32BE(0) === 0x89504e47 ? "image/png" : b.length > 3 && b.readUIntBE(0, 3) === 0xffd8ff ? "image/jpeg" : null);

/** POST /api/admin/presentation-pictures: the bytes of one JPEG or PNG. Answers with the id to use for it. */
export async function POST(req: Request) {
  if (!(await currentAdmin())) return signedOut();
  if (!(await presentationsOn())) return Response.json({ error: "off" }, { status: 503 });
  if (Number(req.headers.get("content-length")) > MAX_PICTURE) return Response.json({ error: "too_big" }, { status: 413 });
  const data = Buffer.from(await req.arrayBuffer());
  const type = typeOf(data);
  if (!type) return Response.json({ error: "type" }, { status: 400 });
  if (data.length > MAX_PICTURE) return Response.json({ error: "too_big" }, { status: 413 });
  const id = createHash("sha256").update(data).digest("hex");
  const client = sqlClient();
  if (client) {
    const s = await client;
    await s`insert into pvp.presentation_pictures (id, type, data) values (${id}, ${type}, ${data}) on conflict (id) do update set created_at = now()`;
  } else {
    await fs.mkdir(path.dirname(pictureOf(id)), { recursive: true });
    await fs.writeFile(pictureOf(id), data, { mode: 0o600 });
  }
  return Response.json({ id });
}

async function loadPicture(id: string): Promise<Buffer | null> {
  const client = sqlClient();
  if (!client) return fs.readFile(pictureOf(id)).catch(() => null);
  const s = await client;
  const [r] = await s<{ data: Buffer }[]>`select data from pvp.presentation_pictures where id = ${id}`;
  return r?.data ?? null;
}

/** GET /api/admin/presentation-pictures/:id, for signed-in staff. */
export async function GET(_: Request, id: string) {
  if (!(await currentAdmin())) return signedOut();
  const data = isPicture(id) ? await loadPicture(id) : null;
  const type = data && typeOf(data);
  if (!data || !type) return Response.json({ error: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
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
