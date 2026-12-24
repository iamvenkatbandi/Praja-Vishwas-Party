import { promises as fs } from "node:fs";
import path from "node:path";
import { currentAdmin, can, inScope } from "./auth";
import { sqlClient, read, tx, audit, now, newId, type AdminUser, type Member } from "./db";

/*
 * Members' photos. The picture itself lives in its own private table (or .data/photos on your own computer), and the
 * member record holds only its id. `photo` is the one the team has checked; `photoNew` waits for a check. A photo sent
 * from the website never replaces a checked one by itself, because members have no login.
 */

const MAX_BYTES = 400 * 1024;
const MAX_SIDE = 1200;
const isId = (s: string) => /^[0-9a-f-]{36}$/.test(s);
const dir = () => path.join(process.env.PVP_DATA_DIR || path.join(process.cwd(), ".data"), "photos");
const fileOf = (id: string) => path.join(dir(), `${id}.jpg`);

/** The photo filter on the Members page: "yes", "new" (waits for a check), "none", or anyone. */
export const hasPhoto = (m: Member, want: string) => (want === "yes" ? !!m.photo : want === "new" ? !!m.photoNew : want === "none" ? !m.photo && !m.photoNew : true);

let tableReady = false;
/** Whether photos can be kept: the table exists (004_pvp_member_photos.sql has been run). */
export async function photosOn(): Promise<boolean> {
  const client = sqlClient();
  if (!client || tableReady) return true;
  try {
    const s = await client;
    const [r] = await s<{ ok: boolean }[]>`select to_regclass('pvp.member_photos') is not null as ok`;
    return (tableReady = r.ok);
  } catch {
    return false;
  }
}

/**
 * Checks that the bytes are a square JPEG, and drops what a camera writes beside the picture (place, time, phone).
 * Returns null for anything else.
 */
export function cleanJpeg(b: Buffer): Buffer | null {
  if (b.length < 4 || b.length > MAX_BYTES || b.readUInt16BE(0) !== 0xffd8) return null;
  const parts = [b.subarray(0, 2)];
  let square = false;
  for (let i = 2; i + 4 <= b.length; ) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    const end = i + 2 + b.readUInt16BE(i + 2);
    if (end < i + 4 || end > b.length) return null;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      if (end < i + 9) return null;
      const h = b.readUInt16BE(i + 5);
      const w = b.readUInt16BE(i + 7);
      square = w === h && w >= 100 && w <= MAX_SIDE;
    }
    if (marker === 0xda) {
      // The picture data runs to the end marker; anything after that is not part of the picture.
      const stop = b.lastIndexOf(Buffer.from([0xff, 0xd9]));
      return square && stop > end ? Buffer.concat([...parts, b.subarray(i, stop + 2)]) : null;
    }
    // Keep only what is needed to draw it: APP0 (JFIF), APP2 (colours), APP14 (Adobe) and the tables.
    const extra = (marker >= 0xe0 && marker <= 0xef && ![0xe0, 0xe2, 0xee].includes(marker)) || marker === 0xfe;
    if (!extra) parts.push(b.subarray(i, end));
    i = end;
  }
  return null;
}

/** The photo in a form: a JPEG data URL made by PhotoField. Null when it is missing or not a proper picture. */
export function photoIn(fd: FormData): Buffer | null {
  const raw = String(fd.get("photo") || "");
  const head = "data:image/jpeg;base64,";
  if (!raw.startsWith(head) || raw.length > MAX_BYTES * 1.4) return null;
  return cleanJpeg(Buffer.from(raw.slice(head.length), "base64"));
}

async function store(memberId: string, data: Buffer) {
  const id = newId();
  const client = sqlClient();
  if (client) {
    const s = await client;
    await s`insert into pvp.member_photos (id, member_id, data) values (${id}, ${memberId}, ${data})`;
  } else {
    await fs.mkdir(dir(), { recursive: true });
    await fs.writeFile(fileOf(id), data, { mode: 0o600 });
  }
  return id;
}

export async function deletePhotos(ids: (string | undefined)[]) {
  const list = ids.filter((x): x is string => !!x && isId(x));
  if (!list.length) return;
  const client = sqlClient();
  if (client) {
    const s = await client;
    await s`delete from pvp.member_photos where id = any(${list})`;
  } else await Promise.all(list.map((id) => fs.rm(fileOf(id), { force: true })));
}

async function load(id: string): Promise<Buffer | null> {
  const client = sqlClient();
  if (!client) return fs.readFile(fileOf(id)).catch(() => null);
  const s = await client;
  const [r] = await s<{ data: Buffer }[]>`select data from pvp.member_photos where id = ${id}`;
  return r?.data ?? null;
}

/**
 * Keeps a photo for a member. From the public website it waits for a check; from staff it counts as checked.
 * `allowed` is asked again when the record is changed. Returns false when the member is not there.
 */
export async function addPhoto(memberId: string, data: Buffer, allowed: (m: Member) => boolean, staff?: AdminUser): Promise<boolean> {
  const id = await store(memberId, data);
  let old: (string | undefined)[] | null = null;
  try {
    old = await tx((db) => {
      const m = db.members.find((x) => x.id === memberId);
      if (!m || !allowed(m)) return null;
      const t = now();
      const replaced = [m.photoNew?.id, staff && m.photo?.id];
      if (staff) {
        m.photo = { id, at: t, by: staff.name };
        delete m.photoNew;
      } else m.photoNew = { id, at: t };
      m.consent.photo = t;
      m.updatedAt = t;
      audit(db, { actor: staff?.email || "public", action: "photo.add", target: m.memberNo });
      return replaced;
    });
  } finally {
    if (!old) await deletePhotos([id]);
  }
  if (!old) return false;
  await deletePhotos(old);
  return true;
}

/** GET /api/admin/photos/:id. Only for signed-in staff who may see that member. */
export async function GET(_: Request, id: string) {
  const u = await currentAdmin();
  if (!u) return Response.json({ error: "signed_out" }, { status: 401 });
  const m = isId(id) ? await read((db) => db.members.find((x) => x.photo?.id === id || x.photoNew?.id === id)) : undefined;
  const data = m && can.seeMembers(u) && inScope(u, m) ? await load(id) : null;
  if (!data) return Response.json({ error: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
