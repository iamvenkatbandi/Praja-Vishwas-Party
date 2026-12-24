import { z } from "zod";
import { redirect } from "../http";
import { tx, audit, now, newId, type FactCheck, type FactFields, type FactStatus } from "../db";
import { requireAdmin, can } from "../auth";
import { mediaKeys, releaseKinds, verdictKeys } from "@/content/factcheck";

/* The Fact Check Wing's releases. A fact checker writes and sends for approval; only approvers publish. */

const text = (max: number) => z.string().max(max * 2).default("").transform((s) => s.replace(/\r\n/g, "\n").trim().slice(0, max));
const both = (max: number) => z.object({ te: text(max), en: text(max) });
const has = (b: { te: string; en: string }) => !!(b.te || b.en);
const link = z.string().trim().max(1000).default("").refine((s) => !s || /^https?:\/\/[^\s]+$/.test(s), "link");

const schema = z.object({
  kind: z.enum(releaseKinds),
  media: z.enum(mediaKeys),
  verdict: z.enum(verdictKeys),
  title: both(200),
  claim: both(600),
  truth: both(800),
  points: both(1200),
  body: both(20000),
  seenOn: both(120),
  sources: z.array(z.object({ te: text(200), en: text(200), url: link, shows: both(300).default({ te: "", en: "" }) })).max(12).transform((l) => l.filter((x) => x.te || x.en || x.url || has(x.shows))),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  correction: both(600),
  claimUrl: link,
  notes: text(4000),
});

/** What is still missing before a release may go to the public. */
function missing(f: FactFields): string | null {
  if (f.kind === "info") {
    if (!has(f.points) && !has(f.body)) return "Write at least one fact, or the full text.";
  } else {
    if (!has(f.claim)) return "Write the claim that you checked.";
    if (!has(f.truth)) return "Write what is true, in one or two sentences.";
  }
  if (f.kind === "counter" && f.verdict === "true") return "An answer to false news cannot have the result True. Choose another result, or use Fact check.";
  if (!f.sources.some(has)) return "Add at least one source with its name. Nothing goes out without proof.";
  if (f.sources.some((s) => has(s.shows) && !has(s))) return "Give every proof a name: where it is from.";
  return null;
}

export type SaveFactResult = { ok: true; id: string } | { ok: false; error: string };

export async function saveFactCheck(id: string | null, input: FactFields, status: FactStatus): Promise<SaveFactResult> {
  const u = await requireAdmin();
  if (!can.factCheck(u)) return { ok: false, error: "You cannot write fact checks." };
  if (!["draft", "ready", "published"].includes(status)) return { ok: false, error: "Unknown status." };
  if (status === "published" && !can.approveFacts(u)) return { ok: false, error: "Only the founder or a state coordinator can publish. Send it for approval." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const badLink = parsed.error.issues.some((i) => i.message === "link");
    return { ok: false, error: badLink ? "A web address must start with https:// and have no spaces." : "Something in the form is not right. Check the date and the texts." };
  }
  const f: FactFields = parsed.data;
  if (!has(f.title)) return { ok: false, error: "Write a headline, in Telugu or English." };
  if (status !== "draft") {
    const m = missing(f);
    if (m) return { ok: false, error: m };
  }
  return tx((db): SaveFactResult => {
    const t = now();
    const old = id ? db.factChecks.find((x) => x.id === id) : undefined;
    if (id && !old) return { ok: false, error: "This release was deleted. Copy your text into a new one to keep it." };
    if (old?.status === "published" && !can.approveFacts(u)) return { ok: false, error: "It is already on the website. Ask the founder or a state coordinator to change it." };
    // People have already seen the first result, so a new one must say that it changed.
    const newWords = (["te", "en"] as const).some((l) => f.correction[l] && f.correction[l] !== old?.correction[l]);
    if (old?.publishedAt && status === "published" && f.kind !== "info" && f.verdict !== old.verdict && !newWords)
      return { ok: false, error: "You changed the result of a published fact check. Write under Correction what changed and why." };
    const changed: Partial<FactCheck> = { ...f, status, updatedAt: t };
    if (newWords) changed.correctedAt = t;
    if (!has(f.correction)) changed.correctedAt = undefined;
    if (status === "published") {
      changed.approvedBy = u.name;
      changed.publishedAt = old?.publishedAt || t;
    }
    if (old) {
      const detail = old.status === status ? status : `${old.status} → ${status}`;
      Object.assign(old, changed);
      audit(db, { actor: u.email, action: "fact.update", target: old.refNo, detail });
      return { ok: true, id: old.id };
    }
    db.counters.fact = (db.counters.fact || 0) + 1;
    const rec = { ...changed, id: newId(), refNo: `FC-${String(db.counters.fact).padStart(5, "0")}`, createdBy: u.name, createdAt: t } as FactCheck;
    db.factChecks.push(rec);
    audit(db, { actor: u.email, action: "fact.create", target: rec.refNo, detail: status });
    return { ok: true, id: rec.id };
  });
}

/** Deletes a release for good. A fact checker may delete only what has never been published. */
export async function deleteFactCheck(fd: FormData) {
  const u = await requireAdmin();
  if (!can.factCheck(u)) return;
  const id = String(fd.get("id") || "");
  await tx((db) => {
    const f = db.factChecks.find((x) => x.id === id);
    if (!f || (f.publishedAt && !can.approveFacts(u))) return;
    db.factChecks = db.factChecks.filter((x) => x.id !== id);
    audit(db, { actor: u.email, action: "fact.delete", target: f.refNo });
  });
  redirect("/admin/fact-checks");
}
