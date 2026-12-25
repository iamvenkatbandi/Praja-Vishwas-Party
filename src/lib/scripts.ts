import type { Bilingual, Finding, Research, ScriptFields, ScriptSection, UsedFinding } from "./types";

/* Rules shared by the Script writing page and the server. */

export const hasText = (b: Bilingual) => !!(b.te.trim() || b.en.trim());

/** ok = as approved; changed = the research says something else now; recheck = no longer approved; gone = deleted. */
export type LinkState = "ok" | "changed" | "recheck" | "gone";
export type ReadyResearch = Pick<Research, "id" | "findings">;

export const findingUse = (r: Pick<Research, "id" | "refNo">, f: Finding): UsedFinding => ({
  researchId: r.id, findingId: f.id, refNo: r.refNo, text: f.text, source: f.source, url: f.url, asOf: f.asOf,
});

/** Compares a finding in a script with the research as it is now. */
export function linkState(use: UsedFinding, ready: ReadyResearch[], notReady: string[]): LinkState {
  const r = ready.find((x) => x.id === use.researchId);
  if (!r) return notReady.includes(use.researchId) ? "recheck" : "gone";
  const f = r.findings.find((x) => x.id === use.findingId);
  if (!f) return "gone";
  return f.text.te === use.text.te && f.text.en === use.text.en && f.source === use.source && f.url === use.url && f.asOf === use.asOf ? "ok" : "changed";
}

/** The languages the script is written in. */
export const langsOf = (s: Pick<ScriptFields, "lang">) => (s.lang === "both" ? (["te", "en"] as const) : ([s.lang] as const));

/** Rough speaking speed on a stage, in words a minute. Telugu words are longer, so fewer fit. */
const speed = { te: 90, en: 125 };
export const minutesOf = (text: string, lang: "te" | "en") => text.split(/\s+/).filter(Boolean).length / speed[lang];
/** Speaking time of a section: of the longer language when it is written in both, because only one is spoken. */
export const sectionMinutes = (s: ScriptSection, lang: ScriptFields["lang"]) => Math.max(...langsOf({ lang }).map((l) => minutesOf(s.text[l], l)));

export function fmtMinutes(m: number) {
  const sec = Math.round((m * 60) / 5) * 5;
  if (sec < 60) return `${sec} sec`;
  return sec % 60 ? `${Math.floor(sec / 60)} min ${sec % 60} sec` : `${sec / 60} min`;
}

/** Blanks of a template that are still to be filled, such as [name]. */
export const blanksIn = (text: string) => [...new Set(text.match(/\[[^\]\n]{1,120}\]/g) ?? [])];

/** Things worth a second look before a section is spoken. They never stop anyone from saving. */
export function sectionWarnings(s: ScriptSection, lang: ScriptFields["lang"]): string[] {
  const text = langsOf({ lang }).map((l) => s.text[l]).join("\n");
  const out: string[] = [];
  const blanks = blanksIn(text);
  if (blanks.length) out.push(`Fill in ${blanks.slice(0, 4).join(", ")}`);
  if (/[\d౦-౯]/.test(text.replace(/\[[^\]\n]*\]/g, "")) && !s.uses.length) out.push("This part has a number but no research behind it. Add the finding, or make sure of it yourself");
  return out;
}
