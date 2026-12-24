import { factText } from "@/content/factcheck";
import { committeeTe } from "@/lib/org-te";
import type { FactFields, LetterheadDetails } from "@/lib/types";
import { downloadLetter, type Format } from "./download";
import type { LetterText } from "./letterhead";
import type { Lang } from "./letter-lang";

/** The markup of the long text (headings, bold, lists, links) as plain printed text. */
const plain = (s: string) =>
  s
    .replace(/^## /gm, "")
    .replace(/^[-•]\s+/gm, "•  ")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1 ($2)");

/** A release as an A4 press note on the Fact Check Wing letterhead. */
export function releaseLetter(f: FactFields, refNo: string, lang: Lang): LetterText {
  const t = factText[lang];
  const pick = (b: { te: string; en: string }) => b[lang] || b[lang === "te" ? "en" : "te"];
  const part = (label: string, text: string) => (text ? `${label}\n${text}` : "");
  const points = pick(f.points).split("\n").map((x) => x.trim()).filter(Boolean).map((x, i) => `${i + 1}.  ${x}`).join("\n");
  const seen = pick(f.seenOn);
  const sources = f.sources
    .map((s) => [pick(s), pick(s.shows), s.url].filter(Boolean).join(": "))
    .filter(Boolean)
    .map((x, i) => `${i + 1}.  ${x}`)
    .join("\n");
  const result = `${t.verdict}: ${lang === "en" ? t.verdicts[f.verdict].toUpperCase() : t.verdicts[f.verdict]}`;
  const body = [
    pick(f.title),
    ...(f.kind === "info"
      ? [part(t.facts, points)]
      : [
          part(f.kind === "counter" ? t.shared : t.claim, pick(f.claim) && `“${pick(f.claim)}”${seen ? `\n${t.seenOn}: ${seen}` : ""}`),
          result,
          part(t.truth, pick(f.truth)),
        ]),
    part(t.explain, plain(pick(f.body))),
    part(t.updated, pick(f.correction)),
    part(t.sources, sources),
  ];
  return {
    kind: "appointment", // the letter with a heading in the middle of the page; it has no table here
    title: `${t.letter[f.kind]}\n${t.letter.release}`,
    refNo,
    date: f.date,
    headings: [
      pick(f.title), result, t.facts, t.shared, t.claim, t.truth, t.explain, t.updated, t.sources,
      ...[...pick(f.body).matchAll(/^## (.+)$/gm)].map((m) => plain(m[1])),
    ],
    body: body.filter(Boolean).join("\n\n"),
    signTitle: t.card.wing,
    head: { kind: "unit", committeeId: "wing-fact-check", en: [factText.en.card.wing], te: [committeeTe["wing-fact-check"] || factText.te.card.wing] },
  };
}

export function downloadRelease(f: FactFields, refNo: string, details: LetterheadDetails, lang: Lang, format: Format) {
  // The text is already in the right language, so the letter's own translation step has nothing to change.
  return downloadLetter(releaseLetter(f, refNo, lang), details, `${refNo} press release`, lang, format);
}
