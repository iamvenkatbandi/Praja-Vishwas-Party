import { tx, audit, now, newId, type VideoProject } from "../db";
import { requireAdmin, can } from "../auth";

/* Video studio scripts. Only the words and settings are kept here; the voice, picture and finished video stay in the browser. */

const s = (v: unknown, max = 200) => String(v ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T => (list.includes(v as T) ? (v as T) : list[0]);

export type VideoInput = Pick<
  VideoProject,
  "title" | "lines" | "presenter" | "format" | "voice" | "realFootage" | "madeBy" | "endCard" | "endTitle" | "endText" | "endAction"
> & { id?: string };
export type SaveVideoResult = { ok: true; id: string } | { ok: false; error: string };

const NOT_ALLOWED = { ok: false as const, error: "You cannot make videos." };

export async function saveVideo(input: VideoInput): Promise<SaveVideoResult> {
  const u = await requireAdmin();
  if (!can.makeVideos(u)) return NOT_ALLOWED;
  const lines = (Array.isArray(input?.lines) ? input.lines : [])
    .slice(0, 60)
    .map((l) => ({ id: s(l?.id, 40) || newId(), te: s(l?.te, 600), en: s(l?.en, 600) }));
  if (!lines.some((l) => l.te)) return { ok: false, error: "Write at least one line before saving." };
  const v = {
    title: s(input.title, 120) || "Untitled video",
    lines,
    presenter: oneOf(input.presenter, ["masked", "studio", "own"] as const),
    format: oneOf(input.format, ["vertical", "square"] as const),
    voice: s(input.voice, 40),
    realFootage: !!input.realFootage,
    madeBy: s(input.madeBy, 120),
    endCard: !!input.endCard,
    endTitle: s(input.endTitle, 80),
    endText: s(input.endText, 160),
    endAction: s(input.endAction, 120),
  };
  return tx((db) => {
    const t = now();
    if (input.id) {
      const p = db.videos.find((x) => x.id === input.id);
      if (!p) return { ok: false as const, error: "That video script no longer exists." };
      Object.assign(p, v, { updatedAt: t });
      audit(db, { actor: u.email, action: "video.update", target: p.title });
      return { ok: true as const, id: p.id };
    }
    const p: VideoProject = { id: newId(), ...v, exports: [], createdBy: u.name, createdAt: t, updatedAt: t };
    db.videos.unshift(p);
    audit(db, { actor: u.email, action: "video.create", target: p.title });
    return { ok: true as const, id: p.id };
  });
}

/** Notes that a video was made: when, by whom, how long and which AI label it carries. */
export async function recordVideoExport(id: string, seconds: number, label: string) {
  const u = await requireAdmin();
  if (!can.makeVideos(u)) return;
  await tx((db) => {
    const p = db.videos.find((x) => x.id === id);
    if (!p) return;
    p.exports = [{ at: now(), by: u.name, seconds: Math.max(0, Math.round(Number(seconds) || 0)), label: s(label, 120) }, ...p.exports].slice(0, 100);
    audit(db, { actor: u.email, action: "video.export", target: p.title, detail: s(label, 120) });
  });
}

export async function deleteVideo(id: string) {
  const u = await requireAdmin();
  if (!can.makeVideos(u)) return;
  await tx((db) => {
    const p = db.videos.find((x) => x.id === id);
    if (!p) return;
    db.videos = db.videos.filter((x) => x.id !== id);
    audit(db, { actor: u.email, action: "video.delete", target: p.title });
  });
}
