import { z } from "zod";
import { can, requireAdmin } from "../auth";
import { audit, newId, now, tx } from "../db";
import { getPresentation, presentationsOn, putPresentation, removePresentation } from "../presentations";
import { slides as templates } from "@/content/slides";

/* Presentations saved for the team. Everybody in the control room may open and change them. */

const MAX_ALL = 3_000_000;
const clean = (s: string) => s.replaceAll("\0", "");
const schema = z.object({
  name: z.string().transform((s) => clean(s).trim().slice(0, 160)),
  lang: z.enum(["both", "te", "en"]),
  slides: z
    .array(z.object({ key: z.uuid(), id: z.string().refine((id) => templates.some((t) => t.id === id)), html: z.string().max(200_000).transform(clean) }))
    .min(1)
    .max(200),
});

export type SavePresentationResult =
  | { ok: true; id: string; version: number; by: string; at: string }
  /** newer: a teammate saved it meanwhile. gone: a teammate deleted it. */
  | { ok: false; why: "newer" | "gone" | "other"; error: string };

/** Saves a presentation: a new one without `from`, or the next version of the one that was opened. */
export async function savePresentation(input: z.input<typeof schema>, from?: { id: string; version: number } | null): Promise<SavePresentationResult> {
  const u = await requireAdmin();
  const no = (error: string, why: "newer" | "gone" | "other" = "other") => ({ ok: false as const, why, error });
  if (!(await presentationsOn())) return no("Saving for the team is not switched on yet.");
  const parsed = schema.safeParse(input);
  if (!parsed.success) return no("This presentation cannot be saved. It needs 1 to 200 slides.");
  const p = parsed.data;
  if (!p.name) return no("Give the presentation a name first, so that your team can find it.");
  if (JSON.stringify(p.slides).length > MAX_ALL) return no("This presentation is too long to save. Make two of it.");
  const old = from ? await getPresentation(String(from.id)) : null;
  if (from && !old) return no("A teammate deleted this presentation. Yours is still here: save again to keep it as a new one.", "gone");
  const newer = (by: string) => no(`${by} saved this presentation while you were working on it.`, "newer");
  if (old && old.version !== from!.version) return newer(old.updatedBy);
  const at = now();
  const next = { ...p, id: old?.id ?? newId(), version: (old?.version ?? 0) + 1, createdBy: old?.createdBy ?? u.name, createdById: old?.createdById ?? u.id, updatedBy: u.name, updatedAt: at };
  if (!(await putPresentation(next))) return newer("A teammate");
  await tx((db) => audit(db, { actor: u.email, action: old ? "presentation.update" : "presentation.create", target: next.name }));
  return { ok: true, id: next.id, version: next.version, by: u.name, at };
}

/** Deletes a presentation for good: the person who made it, the founder or a state coordinator. */
export async function deletePresentation(id: string): Promise<{ error: string } | undefined> {
  const u = await requireAdmin();
  const p = await getPresentation(String(id));
  if (!p) return;
  if (p.createdById !== u.id && !can.deletePresentations(u)) return { error: `Only ${p.createdBy}, the founder or a state coordinator can delete it.` };
  await removePresentation(p.id);
  await tx((db) => audit(db, { actor: u.email, action: "presentation.delete", target: p.name }));
}

/** Deletes a slide from the Presentation Maker for everybody. Presentations that already have it keep their copy. */
export async function deleteSlide(id: string): Promise<{ error: string } | undefined> {
  const u = await requireAdmin();
  if (!can.deleteSlides(u)) return { error: "Only the founder or a state coordinator can delete a slide for the whole team." };
  const slide = templates.find((t) => t.id === id);
  if (!slide) return { error: "This slide was not found." };
  await tx((db) => {
    const gone = db.settings?.deletedSlides ?? [];
    if (gone.includes(slide.id)) return;
    db.settings = { ...db.settings, deletedSlides: [...gone, slide.id] };
    audit(db, { actor: u.email, action: "slide.delete", target: slide.name });
  });
}
