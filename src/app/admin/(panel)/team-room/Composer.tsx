"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Attachment, Staff } from "@/lib/chat";
import Avatar from "./Avatar";
import { upload, errorText } from "./api";
import { EMOJI, MAX_FILES, MAX_FILE_BYTES, fileSize } from "./format";

type Pending = { key: string; name: string; size: number; file?: Attachment; error?: string };

const readDraft = (k: string) => (typeof window === "undefined" ? "" : localStorage.getItem(`pvp.chat.draft.${k}`) ?? "");
const writeDraft = (k: string, v: string) => (v ? localStorage.setItem(`pvp.chat.draft.${k}`, v) : localStorage.removeItem(`pvp.chat.draft.${k}`));

export default function Composer({
  channelId, draftKey, placeholder, disabled, staff, compact, onSend, onTyping, onEditLast,
}: {
  channelId: string; draftKey: string; placeholder: string; disabled?: boolean; staff: Staff[]; compact?: boolean;
  onSend: (text: string, files: string[]) => Promise<boolean>; onTyping: () => void; onEditLast?: () => void;
}) {
  const [text, setText] = useState(() => readDraft(draftKey));
  const [files, setFiles] = useState<Pending[]>([]);
  const [emoji, setEmoji] = useState(false);
  const [mention, setMention] = useState<{ q: string; start: number } | null>(null);
  const [active, setActive] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const lastTyping = useRef(-10000);
  const caretTo = useRef<number | null>(null);

  // Put the cursor where an inserted mention or emoji ends, before the next key press.
  useLayoutEffect(() => {
    if (caretTo.current === null || !area.current) return;
    area.current.focus();
    area.current.setSelectionRange(caretTo.current, caretTo.current);
    caretTo.current = null;
  }, [text]);

  useEffect(() => writeDraft(draftKey, text), [draftKey, text]);
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  const matches = mention
    ? staff.filter((s) => s.name.toLowerCase().includes(mention.q.toLowerCase())).slice(0, 6)
    : [];
  const uploading = files.some((f) => !f.file && !f.error);

  function change(v: string, caret: number, at?: number) {
    setText(v);
    setError(null);
    const m = /(^|\s)@([^\s@]{0,30})$/.exec(v.slice(0, caret));
    setMention(m ? { q: m[2], start: caret - m[2].length - 1 } : null);
    setActive(0);
    if (at !== undefined && at - lastTyping.current > 3000 && v.trim()) {
      lastTyping.current = at;
      onTyping();
    }
  }

  function pick(s: Staff) {
    if (!mention) return;
    const caret = area.current?.selectionStart ?? text.length;
    const next = `${text.slice(0, mention.start)}@${s.name} ${text.slice(caret)}`;
    caretTo.current = mention.start + s.name.length + 2;
    setText(next);
    setMention(null);
  }

  function insert(s: string) {
    const el = area.current;
    const a = el?.selectionStart ?? text.length;
    const b = el?.selectionEnd ?? text.length;
    const next = text.slice(0, a) + s + text.slice(b);
    caretTo.current = a + s.length;
    change(next, a + s.length);
  }

  async function addFiles(list: FileList | File[]) {
    const arr = [...list].slice(0, MAX_FILES - files.length);
    for (const f of arr) {
      const key = `${f.name}-${f.size}-${Math.random()}`;
      if (f.size > MAX_FILE_BYTES) {
        setFiles((cur) => [...cur, { key, name: f.name, size: f.size, error: "Bigger than 4 MB" }]);
        continue;
      }
      setFiles((cur) => [...cur, { key, name: f.name, size: f.size }]);
      upload(channelId, f)
        .then(({ file }) => setFiles((cur) => cur.map((p) => (p.key === key ? { ...p, file } : p))))
        .catch((e) => setFiles((cur) => cur.map((p) => (p.key === key ? { ...p, error: errorText(e) } : p))));
    }
  }

  async function send() {
    const ready = files.filter((f) => f.file).map((f) => f.file!.id);
    if ((!text.trim() && !ready.length) || sending || uploading || disabled) return;
    setSending(true);
    const ok = await onSend(text, ready).catch((e) => { setError(errorText(e)); return false; });
    setSending(false);
    if (ok) {
      setText("");
      setFiles([]);
      setMention(null);
      area.current?.focus();
    }
  }

  return (
    <div className={compact ? "px-3 pb-3" : "px-4 pb-4"}>
      <div
        className={`relative rounded-2xl bg-white ring-1 ring-line focus-within:ring-2 focus-within:ring-teal-600 ${disabled ? "opacity-60" : ""}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); if (!disabled && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); }}
      >
        {mention && matches.length > 0 && (
          <ul className="absolute bottom-full left-2 mb-2 w-72 overflow-hidden rounded-xl bg-white py-1 shadow-lg ring-1 ring-line" role="listbox">
            {matches.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); pick(s); }}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${i === active ? "bg-teal-50" : ""}`}
                >
                  <Avatar id={s.id} name={s.name} size={24} />
                  <span className="font-semibold text-ink">{s.name}</span>
                  <span className="truncate text-[12px] text-muted">{s.role}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {files.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3 pt-3">
            {files.map((f) => (
              <span key={f.key} className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] ring-1 ${f.error ? "bg-red-50 ring-red-200 text-red-800" : "bg-paper ring-line"}`}>
                <span className="max-w-[160px] truncate font-semibold">{f.name}</span>
                <span className="text-muted">{f.error ?? (f.file ? fileSize(f.size) : "Uploading…")}</span>
                <button type="button" onClick={() => setFiles((cur) => cur.filter((x) => x.key !== f.key))} aria-label={`Remove ${f.name}`} className="text-muted hover:text-ink">✕</button>
              </span>
            ))}
          </div>
        )}
        <textarea
          ref={area}
          value={text}
          disabled={disabled}
          onChange={(e) => change(e.target.value, e.target.selectionStart, e.timeStamp)}
          onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files); } }}
          onKeyDown={(e) => {
            if (mention && matches.length) {
              if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % matches.length); return; }
              if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + matches.length) % matches.length); return; }
              if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(matches[active]); return; }
              if (e.key === "Escape") { setMention(null); return; }
            }
            if (e.key === "ArrowUp" && !text && onEditLast) { e.preventDefault(); onEditLast(); return; }
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
          }}
          rows={1}
          maxLength={4000}
          placeholder={placeholder}
          aria-label="Message"
          className="block w-full resize-none bg-transparent px-4 pt-3 pb-1 text-[15px] focus:outline-none"
        />
        <div className="flex items-center gap-1 px-2 pb-2">
          <input ref={fileInput} type="file" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
          <button type="button" disabled={disabled} onClick={() => fileInput.current?.click()} className="rounded-lg px-2 py-1 text-lg text-muted hover:bg-paper hover:text-ink" title="Attach files (up to 4 MB each)" aria-label="Attach files">📎</button>
          <span className="relative">
            <button type="button" disabled={disabled} onClick={() => setEmoji((o) => !o)} className="rounded-lg px-2 py-1 text-lg text-muted hover:bg-paper" aria-label="Insert emoji">😊</button>
            {emoji && (
              <div className="absolute bottom-10 left-0 z-20 grid w-64 grid-cols-8 gap-0.5 rounded-xl bg-white p-2 shadow-lg ring-1 ring-line">
                {EMOJI.map((e) => <button key={e} type="button" onClick={() => { insert(e); setEmoji(false); }} className="rounded p-1 text-lg hover:bg-paper">{e}</button>)}
              </div>
            )}
          </span>
          <button type="button" disabled={disabled} onClick={() => insert("@")} className="rounded-lg px-2 py-1 font-semibold text-muted hover:bg-paper hover:text-ink" title="Mention someone" aria-label="Mention someone">@</button>
          {!compact && <span className="ml-2 hidden text-[12px] text-muted 2xl:inline"><b>**bold**</b> · <i>_italic_</i> · <code>`code`</code> · Shift + Enter for a new line</span>}
          <button
            type="button"
            onClick={send}
            disabled={disabled || sending || uploading || (!text.trim() && !files.some((f) => f.file))}
            className="ml-auto rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
            aria-label="Send message"
          >
            {sending ? "Sending…" : "Send"}
          </button>
        </div>
      </div>
      {error && <p role="alert" className="mt-1.5 text-sm text-red-700">{error}</p>}
    </div>
  );
}
