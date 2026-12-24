import { Fragment, type ReactNode } from "react";

/** Bold (**text**) and web links ([text](https://...)). Anything else is shown as typed. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g).map((part, i) => {
    const link = part.match(/^\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (link) return <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">{link[1]}</a>;
    if (/^\*\*[^*\n]+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

const isItem = (line: string) => /^[-•]\s+/.test(line);

/** The text of a news post: paragraphs, "## " headings, "- " lists, bold and links. */
export default function RichText({ paragraphs }: { paragraphs: string[] }) {
  return paragraphs.map((para, i) => {
    // A heading or a list may touch the text around it, so each paragraph is cut into runs of the same kind.
    const runs: { kind: "h" | "ul" | "p"; lines: string[] }[] = [];
    for (const line of para.split("\n")) {
      const kind = line.startsWith("## ") ? "h" : isItem(line) ? "ul" : "p";
      const last = runs[runs.length - 1];
      if (last && last.kind === kind && kind !== "h") last.lines.push(line);
      else runs.push({ kind, lines: [line] });
    }
    return runs.map((r, j) => {
      const key = `${i}-${j}`;
      if (r.kind === "h") return <h2 key={key} className="font-display text-2xl font-semibold">{inline(r.lines[0].slice(3))}</h2>;
      if (r.kind === "ul") return <ul key={key} className="list-disc space-y-2 pl-6">{r.lines.map((l, k) => <li key={k}>{inline(l.replace(/^[-•]\s+/, ""))}</li>)}</ul>;
      return <p key={key} className="whitespace-pre-line">{inline(r.lines.join("\n"))}</p>;
    });
  });
}
