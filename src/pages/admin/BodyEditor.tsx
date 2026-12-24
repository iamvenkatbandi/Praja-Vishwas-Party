import { useRef } from "react";
import { Bold, Heading2, Link2, List } from "lucide-react";
import { cx, input } from "./ui";

const tools = [["Heading", Heading2], ["Bold", Bold], ["List", List], ["Link", Link2]] as const;
type Tool = (typeof tools)[number][0];

/** A text box for a news post with buttons for headings, bold, lists and links (see RichText for how they show). */
export default function BodyEditor({ name, label, defaultValue, rows = 14 }: { name: string; label: string; defaultValue: string; rows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const replace = (from: number, to: number, text: string, selectFrom: number, selectTo: number) => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setRangeText(text, from, to, "end");
    el.setSelectionRange(selectFrom, selectTo);
  };
  /** Puts text around the selection, or around a sample word when nothing is selected. */
  const wrap = (before: string, after: string, sample: string) => {
    const el = ref.current;
    if (!el) return;
    const picked = el.value.slice(el.selectionStart, el.selectionEnd);
    const word = picked.trim() || sample;
    const from = el.selectionStart + (picked.trim() ? picked.length - picked.trimStart().length : 0);
    const to = picked.trim() ? from + word.length : el.selectionEnd;
    replace(from, to, before + word + after, from + before.length, from + before.length + word.length);
  };
  /** Adds a mark to the start of each selected line, or takes it off when every line has it. */
  const mark = (prefix: string) => {
    const el = ref.current;
    if (!el) return;
    const from = el.value.lastIndexOf("\n", el.selectionStart - 1) + 1;
    const next = el.value.indexOf("\n", el.selectionEnd);
    const to = next < 0 ? el.value.length : next;
    const lines = el.value.slice(from, to).split("\n");
    const on = lines.every((l) => l.startsWith(prefix));
    const text = lines.map((l) => (on ? l.slice(prefix.length) : l.startsWith(prefix) ? l : prefix + l)).join("\n");
    replace(from, to, text, from + text.length, from + text.length);
  };
  const addLink = () => {
    const url = window.prompt("Web address of the link", "https://")?.trim();
    if (!url || url === "https://") return;
    wrap("[", `](${/^https?:\/\//.test(url) ? url : `https://${url}`})`, "link text");
  };

  const run = (tool: Tool) => {
    if (tool === "Heading") mark("## ");
    else if (tool === "Bold") wrap("**", "**", "bold text");
    else if (tool === "List") mark("- ");
    else addLink();
  };
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-semibold">{label}</label>
      <div className="mt-1 overflow-hidden rounded-md border border-line focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/20">
        <div role="toolbar" aria-label={`Formatting: ${label}`} className="flex flex-wrap gap-1 border-b border-line bg-surface px-2 py-1">
          {tools.map(([label, Icon]) => (
            <button key={label} type="button" onClick={() => run(label)} className="inline-flex min-h-8 items-center gap-1.5 rounded px-2 text-xs font-medium text-ink hover:bg-teal-50">
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
        <textarea ref={ref} id={name} name={name} rows={rows} defaultValue={defaultValue} className={cx(input, "block w-full rounded-none border-0 leading-relaxed focus:ring-0")} />
      </div>
    </div>
  );
}
