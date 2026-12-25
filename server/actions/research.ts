import { z } from "zod";
import { redirect } from "../http";
import { tx, audit, now, newId, type DB, type Research, type ResearchFields, type ResearchStatus } from "../db";
import { requireAdmin, can } from "../auth";
import { areaKeys, findingKeys } from "@/content/scripts";
import { hasText } from "@/lib/scripts";

/* The Research Team's work. A researcher writes and sends for approval; scripts may use only approved research. */

export const text = (max: number) => z.string().max(max * 2).default("").transform((s) => s.replace(/\r\n/g, "\n").trim().slice(0, max));
export const both = (max: number) => z.object({ te: text(max), en: text(max) });
export const link = z.string().trim().max(1000).default("").refine((s) => !s || /^https?:\/\/[^\s]+$/.test(s), "link");
export const day = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default("");
export const rowId = z.string().regex(/^[\w-]{1,60}$/);
export const questions = z.array(z.object({ q: text(400), a: text(2000) })).max(40).transform((l) => l.filter((x) => x.q || x.a));

const schema = z.object({
  title: text(200),
  question: text(2000),
  area: z.enum(areaKeys),
  place: text(120),
  due: day,
  summary: both(3000),
  findings: z.array(z.object({ id: rowId, kind: z.enum(findingKeys), text: both(1500), source: text(300), url: link, asOf: text(60), checked: z.boolean() }))
    .max(60)
    .transform((l) => l.filter((f) => hasText(f.text) || f.source || f.url))
    .refine((l) => new Set(l.map((f) => f.id)).size === l.length),
  questions,
  notes: text(6000),
});

/** What is still missing before others may rely on the research. */
function missing(f: ResearchFields): string | null {
  if (!hasText(f.summary)) return "Write the answer in short.";
  if (!f.findings.length) return "Add at least one finding with its source.";
  for (const [i, x] of f.findings.entries()) {
    if (!hasText(x.text)) return `Finding ${i + 1} has a source but no text.`;
    if (!x.source) return `Finding ${i + 1} has no source. Say where it comes from.`;
    if (!x.checked) return `Finding ${i + 1} is not checked. Open the source, compare it, then tick the box.`;
  }
  return null;
}

export type SaveResult = { ok: true; id: string; updatedAt: string } | { ok: false; error: string };

export const badInput = (e: z.ZodError) =>
  e.issues.some((i) => i.message === "link") ? "A web address must start with https:// and have no spaces." : "Something in the form is not right. A text may be too long.";
export const newerSaved = "Someone else saved this after you opened it. Copy what you wrote, load the newer version and add it there.";

function add(db: DB, rec: Omit<Research, "id" | "refNo" | "createdAt" | "updatedAt">): Research {
  const t = now();
  db.counters.research = (db.counters.research || 0) + 1;
  const full = { ...rec, id: newId(), refNo: `RS-${String(db.counters.research).padStart(5, "0")}`, createdAt: t, updatedAt: t };
  db.research.push(full);
  return full;
}

/** A script writer or a leader asks the Research Team to find something out. */
export async function askResearch(input: { title: string; question: string; due: string; scriptId?: string }): Promise<SaveResult> {
  const u = await requireAdmin();
  if (!can.seeResearch(u)) return { ok: false, error: "You cannot ask for research." };
  const parsed = z.object({ title: text(200), question: text(2000), due: day, scriptId: z.string().max(60).optional() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: badInput(parsed.error) };
  const { title, question, due, scriptId } = parsed.data;
  if (!title) return { ok: false, error: "Write what you need to know." };
  return tx((db): SaveResult => {
    const none = { te: "", en: "" };
    const script = can.writeScripts(u) && scriptId ? db.scripts.find((s) => s.id === scriptId) : undefined;
    const r = add(db, { title, question, due, area: "other", place: "", summary: none, findings: [], questions: [], notes: "", status: "asked", askedBy: u.name, askedById: u.id, scriptId: script?.id, createdBy: u.name });
    audit(db, { actor: u.email, action: "research.ask", target: r.refNo, detail: title });
    return { ok: true, id: r.id, updatedAt: r.updatedAt };
  });
}

/** `base` is the updatedAt the writer started from, so that nobody's newer text is overwritten. */
export async function saveResearch(id: string | null, input: ResearchFields, status: ResearchStatus, base: string): Promise<SaveResult> {
  const u = await requireAdmin();
  if (!can.doResearch(u)) return { ok: false, error: "You cannot write research." };
  if (!["working", "review", "ready"].includes(status)) return { ok: false, error: "Unknown status." };
  if (status === "ready" && !can.approveScripts(u)) return { ok: false, error: "Only the founder or a state coordinator can approve. Send it for approval." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: badInput(parsed.error) };
  const f: ResearchFields = parsed.data;
  if (!f.title) return { ok: false, error: "Write the subject." };
  if (status !== "working") {
    const m = missing(f);
    if (m) return { ok: false, error: m };
  }
  return tx((db): SaveResult => {
    const approvedBy = status === "ready" ? u.name : undefined;
    if (!id) {
      const r = add(db, { ...f, status, approvedBy, createdBy: u.name });
      audit(db, { actor: u.email, action: "research.create", target: r.refNo, detail: status });
      return { ok: true, id: r.id, updatedAt: r.updatedAt };
    }
    const old = db.research.find((x) => x.id === id);
    if (!old) return { ok: false, error: "This research was deleted. Copy your text into a new one to keep it." };
    if (old.status === "ready" && !can.approveScripts(u)) return { ok: false, error: "It is approved and scripts may use it. Ask the founder or a state coordinator to send it back to you first." };
    if (old.updatedAt !== base) return { ok: false, error: newerSaved };
    audit(db, { actor: u.email, action: "research.update", target: old.refNo, detail: old.status === status ? status : `${old.status} → ${status}` });
    // Whoever takes up a request is the researcher from then on.
    Object.assign(old, f, { status, approvedBy, updatedAt: now(), createdBy: old.status === "asked" ? u.name : old.createdBy });
    return { ok: true, id: old.id, updatedAt: old.updatedAt };
  });
}

/** Deletes research that no script uses. Approved research can be deleted only by an approver, a request also by whoever asked. */
export async function deleteResearch(id: string): Promise<{ error: string } | undefined> {
  const u = await requireAdmin();
  const error = await tx((db) => {
    const r = db.research.find((x) => x.id === id);
    if (!r) return "";
    const mine = r.status === "asked" && r.askedById === u.id;
    if (!(can.approveScripts(u) || mine || (can.doResearch(u) && r.status !== "ready"))) return "You cannot delete this.";
    const used = db.scripts.filter((s) => s.sections.some((x) => x.uses.some((y) => y.researchId === id))).map((s) => s.refNo);
    if (used.length) return `It is used in ${used.join(", ")}. Take it out of there first.`;
    db.research = db.research.filter((x) => x.id !== id);
    audit(db, { actor: u.email, action: "research.delete", target: r.refNo, detail: r.title });
    return "";
  });
  if (error) return { error };
  redirect("/admin/research");
}
