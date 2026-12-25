import { z } from "zod";
import { redirect } from "../http";
import { tx, audit, now, newId, type Script, type ScriptFields, type ScriptStatus } from "../db";
import { requireAdmin, can } from "../auth";
import { occasionKeys, speakerKeys } from "@/content/scripts";
import { blanksIn, langsOf, linkState } from "@/lib/scripts";
import { badInput, both, day, link, newerSaved, questions, rowId, text, type SaveResult } from "./research";

/* Scripts for press meets, speeches and meetings. A script writer writes; a leader approves. */

const schema = z.object({
  title: text(200),
  occasion: z.enum(occasionKeys),
  speakerKind: z.enum(speakerKeys),
  speaker: text(120),
  place: text(160),
  audience: text(200),
  message: text(300),
  avoid: text(600),
  date: day,
  lang: z.enum(["te", "en", "both"]),
  sections: z.array(z.object({
    id: rowId,
    heading: both(160),
    hint: text(600),
    minutes: z.number().min(0).max(180),
    text: both(20000),
    uses: z.array(z.object({ researchId: rowId, findingId: rowId, refNo: text(20), text: both(1500), source: text(300), url: link, asOf: text(60) })).max(40),
  })).min(1).max(40),
  questions,
  notes: text(6000),
});

export async function saveScript(id: string | null, input: ScriptFields, status: ScriptStatus, base: string): Promise<SaveResult> {
  const u = await requireAdmin();
  if (!can.writeScripts(u)) return { ok: false, error: "You cannot write scripts." };
  if (!["draft", "ready", "approved"].includes(status)) return { ok: false, error: "Unknown status." };
  if (status === "approved" && !can.approveScripts(u)) return { ok: false, error: "Only the founder or a state coordinator can approve. Send it for approval." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: badInput(parsed.error) };
  const f: ScriptFields = parsed.data;
  if (!f.title) return { ok: false, error: "Give the script a title." };
  if (status !== "draft" && !f.sections.some((s) => langsOf(f).some((l) => s.text[l]))) return { ok: false, error: "The script is still empty." };
  if (status !== "draft") {
    for (const s of f.sections) {
      const left = blanksIn(langsOf(f).map((l) => s.text[l]).join("\n"));
      if (left.length) return { ok: false, error: `“${s.heading.en || s.heading.te}” still has a blank to fill: ${left[0]}. Fill it, or remove the part. For a note to the speaker use (round brackets).` };
    }
    const left = f.questions.flatMap((x) => blanksIn(x.a));
    if (left.length) return { ok: false, error: `An answer under “Questions they may ask” still has a blank to fill: ${left[0]}.` };
  }
  return tx((db): SaveResult => {
    if (status !== "draft") {
      const ready = db.research.filter((r) => r.status === "ready");
      const notReady = db.research.filter((r) => r.status !== "ready").map((r) => r.id);
      for (const s of f.sections) {
        const bad = s.uses.find((x) => linkState(x, ready, notReady) !== "ok");
        if (bad) return { ok: false, error: `The research ${bad.refNo} in “${s.heading.en || s.heading.te}” has changed or is no longer approved. Check that part first.` };
      }
    }
    const t = now();
    const approvedBy = status === "approved" ? u.name : undefined;
    if (!id) {
      db.counters.script = (db.counters.script || 0) + 1;
      const rec: Script = { ...f, id: newId(), refNo: `SC-${String(db.counters.script).padStart(5, "0")}`, status, approvedBy, createdBy: u.name, createdAt: t, updatedAt: t };
      db.scripts.push(rec);
      audit(db, { actor: u.email, action: "script.create", target: rec.refNo, detail: status });
      return { ok: true, id: rec.id, updatedAt: t };
    }
    const old = db.scripts.find((x) => x.id === id);
    if (!old) return { ok: false, error: "This script was deleted. Copy your text into a new one to keep it." };
    if (old.status === "approved" && !can.approveScripts(u)) return { ok: false, error: "It is approved. Ask the founder or a state coordinator to send it back to you, or make a copy." };
    if (old.updatedAt !== base) return { ok: false, error: newerSaved };
    audit(db, { actor: u.email, action: "script.update", target: old.refNo, detail: old.status === status ? status : `${old.status} → ${status}` });
    Object.assign(old, f, { status, approvedBy, updatedAt: t });
    return { ok: true, id: old.id, updatedAt: t };
  });
}

/** Deletes a script for good. An approved one can be deleted only by an approver. */
export async function deleteScript(id: string): Promise<{ error: string } | undefined> {
  const u = await requireAdmin();
  const error = await tx((db) => {
    const s = db.scripts.find((x) => x.id === id);
    if (!s) return "";
    if (!can.writeScripts(u) || (s.status === "approved" && !can.approveScripts(u))) return "You cannot delete this script.";
    db.scripts = db.scripts.filter((x) => x.id !== id);
    audit(db, { actor: u.email, action: "script.delete", target: s.refNo, detail: s.title });
    return "";
  });
  if (error) return { error };
  redirect("/admin/scripts");
}
