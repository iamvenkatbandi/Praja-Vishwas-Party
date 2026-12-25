import { occasions } from "@/content/scripts";
import type { LetterheadDetails, ScriptFields } from "@/lib/types";
import { downloadLetter, type Format } from "./download";
import type { LetterText } from "./letterhead";
import type { Lang } from "./letter-lang";

const words = {
  en: { speaker: "Speaker", place: "Place", audience: "For", message: "Core message", avoid: "Do not talk about", questions: "Questions they may ask", q: "Q", a: "A", proofs: "Proof for each part", asOf: "as of", draft: "DRAFT, NOT APPROVED" },
  te: { speaker: "వక్త", place: "స్థలం", audience: "ఎవరి కోసం", message: "ముఖ్య సందేశం", avoid: "మాట్లాడకూడనివి", questions: "అడిగే అవకాశం ఉన్న ప్రశ్నలు", q: "ప్ర", a: "జ", proofs: "ప్రతి భాగానికి ఆధారాలు", asOf: "నాటికి", draft: "ముసాయిదా, ఆమోదం పొందలేదు" },
} as const;

/** A script as A4 pages. The proofs and questions are for the speaker, so they come after the speech. */
export function scriptLetter(f: ScriptFields, refNo: string, lang: Lang, o: { approved: boolean; extras: boolean }): LetterText {
  const w = words[lang];
  const other = lang === "te" ? "en" : "te";
  const pick = (b: { te: string; en: string }) => (b[lang] || b[other]).trim();
  const written = f.sections.filter((s) => pick(s.text));
  const meta = [f.speaker && `${w.speaker}: ${f.speaker}`, f.place && `${w.place}: ${f.place}`, f.audience && `${w.audience}: ${f.audience}`, f.message && `${w.message}: ${f.message}`, f.avoid && `${w.avoid}: ${f.avoid}`].filter(Boolean).join("\n");
  const parts = written.map((s) => [pick(s.heading), pick(s.text)].filter(Boolean).join("\n"));
  const extras: string[] = [];
  if (o.extras) {
    const qa = f.questions.filter((x) => x.q.trim());
    if (qa.length) extras.push(w.questions, ...qa.map((x, i) => `${w.q}${i + 1}. ${x.q.trim()}${x.a.trim() ? `\n${w.a}. ${x.a.trim()}` : ""}`));
    const proofs = f.sections.flatMap((s) => s.uses.map((u) => ({ s, u })));
    if (proofs.length)
      extras.push(w.proofs, ...proofs.map(({ s, u }, i) => `${i + 1}. ${pick(s.heading)}: ${pick(u.text)}\n${[u.source, u.asOf && (lang === "te" ? `${u.asOf} ${w.asOf}` : `${w.asOf} ${u.asOf}`), u.url, u.refNo].filter(Boolean).join(" · ")}`));
  }
  return {
    kind: "appointment", // the letter with a heading in the middle of the page; it has no table here
    title: [o.approved ? "" : w.draft, occasions[f.occasion][lang], f.title.trim()].filter(Boolean).join("\n"),
    refNo,
    date: f.date || undefined,
    headings: [...f.sections.map((s) => pick(s.heading)), w.questions, w.proofs],
    body: [meta, ...parts, ...extras].filter(Boolean).join("\n\n"),
  };
}

export const downloadScript = (f: ScriptFields, refNo: string, details: LetterheadDetails, lang: Lang, format: Format, o: { approved: boolean; extras: boolean }) =>
  downloadLetter(scriptLetter(f, refNo, lang, o), details, `${refNo} script`, lang, format);
