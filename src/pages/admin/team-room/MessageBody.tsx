import { Fragment, type ReactNode } from "react";
import type { Staff } from "@server/chat";
import { nameOf } from "./format";

// Builds React nodes (never HTML strings), so message text cannot inject markup.
const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+?\*\*)|(~[^~\n]+~)|((?<![\w*])\*[^*\n]+\*(?![\w*]))|((?<!\w)_[^_\n]+_(?!\w))|(<@[0-9a-f-]{36}>)|(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])/g;

type Ctx = { byId: Map<string, Staff>; me: string };

function inline(text: string, ctx: Ctx, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(INLINE)) {
    const start = m.index ?? 0;
    if (start > last) out.push(text.slice(last, start));
    const t = m[0];
    const k = `${key}-${i++}`;
    if (m[1]) out.push(<code key={k} className="rounded bg-teal-950/[0.07] px-1 py-0.5 font-mono text-[0.85em] text-teal-900">{t.slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={k} className="font-semibold">{inline(t.slice(2, -2), ctx, k)}</strong>);
    else if (m[3]) out.push(<s key={k}>{inline(t.slice(1, -1), ctx, k)}</s>);
    else if (m[4] || m[5]) out.push(<em key={k}>{inline(t.slice(1, -1), ctx, k)}</em>);
    else if (m[6]) {
      const id = t.slice(2, -1);
      out.push(
        <span key={k} className={`rounded px-0.5 font-medium ${id === ctx.me ? "bg-gold-100 text-gold-900" : "bg-teal-50 text-teal-800"}`}>
          @{nameOf(ctx.byId, id, "someone")}
        </span>,
      );
    } else if (m[7]) {
      out.push(<a key={k} href={t} target="_blank" rel="noopener noreferrer" className="break-all text-teal-700 underline underline-offset-2 hover:text-teal-900">{t}</a>);
    }
    last = start + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function MessageBody({ body, byId, me }: { body: string; byId: Map<string, Staff>; me: string }) {
  const ctx = { byId, me };
  const parts = body.split(/```/);
  return (
    <div className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-ink">
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <pre key={i} className="my-1 overflow-x-auto rounded-lg bg-teal-950/[0.05] p-3 font-mono text-[13px] ring-1 ring-line">{part.replace(/^\n/, "")}</pre>
        ) : (
          part.split("\n").map((line, j, arr) => {
            const quote = line.startsWith("> ");
            const content = inline(quote ? line.slice(2) : line, ctx, `${i}-${j}`);
            return (
              <Fragment key={`${i}-${j}`}>
                {quote ? <span className="block border-l-4 border-teal-200 pl-3 text-muted">{content}</span> : content}
                {!quote && j < arr.length - 1 ? "\n" : null}
              </Fragment>
            );
          })
        ),
      )}
    </div>
  );
}
