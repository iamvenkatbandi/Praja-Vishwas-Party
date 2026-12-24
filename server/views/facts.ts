import { isLocale } from "@/lib/locales";
import { requireAdmin, can } from "../auth";
import { read, type Bilingual, type FactCheck } from "../db";
import { notFound, redirect } from "../http";

/* Fact check releases: the public page and the control room desk. */

const newest = (a: FactCheck, b: FactCheck) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

/** A release in one language, without the team's own notes and link to the false post. */
function publicFact(f: FactCheck, lang: "te" | "en") {
  const other = lang === "te" ? "en" : "te";
  const pick = (b: Bilingual) => b[lang] || b[other];
  return {
    refNo: f.refNo,
    kind: f.kind,
    media: f.media,
    verdict: f.verdict,
    date: f.date,
    title: pick(f.title),
    claim: pick(f.claim),
    truth: pick(f.truth),
    points: pick(f.points).split("\n").map((x) => x.trim()).filter(Boolean),
    body: pick(f.body),
    seenOn: pick(f.seenOn),
    sources: f.sources.map((s) => ({ name: pick(s) || s.url, url: s.url, shows: s.shows ? pick(s.shows) : "" })),
    correction: pick(f.correction),
    correctedAt: f.correctedAt,
  };
}
export type PublicFact = ReturnType<typeof publicFact>;

function langOf(q: URLSearchParams) {
  const l = q.get("lang") || "";
  if (!isLocale(l)) notFound();
  return l;
}

export const factViews = {
  "site.facts": async (q: URLSearchParams) => {
    const l = langOf(q);
    const list = await read((db) => db.factChecks.filter((f) => f.status === "published").sort(newest)).catch(() => []);
    return { facts: list.map((f) => publicFact(f, l)).map(({ refNo, kind, verdict, date, title, claim, truth, points }) => ({ refNo, kind, verdict, date, title, claim, truth: truth || points[0] || "" })) };
  },

  "site.fact": async (q: URLSearchParams) => {
    const l = langOf(q);
    const ref = (q.get("ref") || "").toUpperCase();
    const f = await read((db) => db.factChecks.find((x) => x.refNo === ref && x.status === "published"));
    if (!f) notFound();
    return { fact: publicFact(f, l) };
  },

  "admin.facts": async () => {
    const u = await requireAdmin();
    if (!can.factCheck(u)) redirect("/admin");
    return read((db) => ({
      facts: [...db.factChecks].sort(newest).map(({ id, refNo, kind, verdict, title, date, status, createdBy }) => ({ id, refNo, kind, verdict, title, date, status, createdBy })),
    }));
  },

  "admin.fact": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.factCheck(u)) redirect("/admin");
    const id = q.get("id") || "";
    return read((db) => {
      const fact = id === "new" ? null : db.factChecks.find((x) => x.id === id);
      if (fact === undefined) notFound();
      const { address, phone, email } = db.settings?.letterhead || {};
      // Sources saved before they could say what they show.
      const full = fact && { ...fact, sources: fact.sources.map((s) => ({ ...s, shows: s.shows ?? { te: "", en: "" } })) };
      return { fact: full, canApprove: can.approveFacts(u), letterhead: { address, phone, email } };
    });
  },
};
