import { requireAdmin, can } from "../auth";
import { read, type AdminUser, type DB, type Research } from "../db";
import { notFound, redirect } from "../http";
import { linkState } from "@/lib/scripts";

/* Research and Script writing pages of the control room. */

const newest = (a: { updatedAt: string }, b: { updatedAt: string }) => b.updatedAt.localeCompare(a.updatedAt);
/** A script writer sees approved research and their own requests, never unfinished work. */
const maySee = (u: AdminUser, r: Research) => can.doResearch(u) || r.status === "ready" || r.askedById === u.id;
/** Research as others may read it: unfinished text and the team's own notes stay with the Research Team. */
const forReader = (r: Research): Research => (r.status === "ready" ? { ...r, notes: "" } : { ...r, notes: "", summary: { te: "", en: "" }, findings: [], questions: [] });
const parts = (db: DB) => ({ ready: db.research.filter((r) => r.status === "ready").sort(newest), notReady: db.research.filter((r) => r.status !== "ready").map((r) => r.id) });

export const scriptViews = {
  "admin.researchList": async () => {
    const u = await requireAdmin();
    if (!can.seeResearch(u)) redirect("/admin");
    return read((db) => ({
      canWrite: can.doResearch(u),
      canScript: can.writeScripts(u),
      list: db.research.filter((r) => maySee(u, r)).sort(newest).map((r) => ({
        id: r.id, refNo: r.refNo, title: r.title, area: r.area, place: r.place, status: r.status, due: r.due, askedBy: r.askedBy, createdBy: r.createdBy, updatedAt: r.updatedAt,
        findings: can.doResearch(u) || r.status === "ready" ? r.findings.length : 0,
        used: db.scripts.filter((s) => s.sections.some((x) => x.uses.some((y) => y.researchId === r.id))).length,
      })),
    }));
  },

  "admin.research": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.seeResearch(u)) redirect("/admin");
    const id = q.get("id") || "";
    return read((db) => {
      const base = { canWrite: can.doResearch(u), canApprove: can.approveScripts(u), canScript: can.writeScripts(u) };
      if (id === "new") return { ...base, research: null, usedIn: [], mine: false };
      const r = db.research.find((x) => x.id === id);
      if (!r || !maySee(u, r)) notFound();
      const usedIn = !can.writeScripts(u) ? [] : db.scripts.filter((s) => s.id === r.scriptId || s.sections.some((x) => x.uses.some((y) => y.researchId === id))).map((s) => ({ id: s.id, refNo: s.refNo, title: s.title }));
      return { ...base, research: can.doResearch(u) ? r : forReader(r), usedIn, mine: r.askedById === u.id };
    });
  },

  "admin.scripts": async () => {
    const u = await requireAdmin();
    if (!can.writeScripts(u)) redirect("/admin");
    return read((db) => {
      const { ready, notReady } = parts(db);
      return {
        scripts: [...db.scripts].sort(newest).map((s) => ({
          id: s.id, refNo: s.refNo, title: s.title, occasion: s.occasion, speakerKind: s.speakerKind, speaker: s.speaker, date: s.date, status: s.status, createdBy: s.createdBy,
          stale: s.sections.some((x) => x.uses.some((y) => linkState(y, ready, notReady) !== "ok")),
        })),
      };
    });
  },

  "admin.script": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.writeScripts(u)) redirect("/admin");
    const id = q.get("id") || "";
    const copy = q.get("copy");
    return read((db) => {
      const script = id === "new" ? null : db.scripts.find((x) => x.id === id);
      if (script === undefined) notFound();
      const { ready, notReady } = parts(db);
      const { address, phone, email } = db.settings?.letterhead || {};
      return {
        script,
        copyOf: (copy && db.scripts.find((x) => x.id === copy)) || null,
        canApprove: can.approveScripts(u),
        library: ready.map(({ id, refNo, title, area, place, summary, findings, questions }) => ({ id, refNo, title, area, place, summary, findings, questions })),
        notReady,
        asked: script ? db.research.filter((r) => r.scriptId === script.id).sort(newest).map(({ id, refNo, title, status, due }) => ({ id, refNo, title, status, due })) : [],
        letterhead: { address, phone, email },
      };
    });
  },
};
