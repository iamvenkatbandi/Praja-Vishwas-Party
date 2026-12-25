import type { ReactNode } from "react";
import { Plus, X } from "lucide-react";
import type { Bilingual, LikelyQuestion } from "@/lib/types";
import { btn, cx, input, secondary } from "./ui";

/* Pieces shared by the Research and Script writing pages. */

export type TextLang = "te" | "en";
const names = { te: "Telugu", en: "English" };

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block min-w-0 text-sm font-semibold", className)}>
      {label}
      {hint && <span className="block text-[13px] font-normal text-muted">{hint}</span>}
      <span className="mt-1 block font-normal">{children}</span>
    </label>
  );
}

/** The same text in Telugu and English, side by side. */
export function BothText({ label, value, onChange, rows, max, langs = ["te", "en"], placeholder }: { label: string; value: Bilingual; onChange: (v: Bilingual) => void; rows: number; max: number; langs?: readonly TextLang[]; placeholder?: string }) {
  return (
    <div className={cx("grid gap-3", langs.length > 1 && "md:grid-cols-2")}>
      {langs.map((l) => (
        <label key={l} className="block min-w-0 text-[12px] font-medium text-muted">
          {names[l]}
          <textarea value={value[l]} onChange={(e) => onChange({ ...value, [l]: e.target.value })} rows={rows} maxLength={max} lang={l} placeholder={placeholder} aria-label={`${label} (${names[l]})`} className={cx(input, "mt-0.5 block w-full font-normal leading-relaxed")} />
        </label>
      ))}
    </div>
  );
}

export function Questions({ value, onChange, locked }: { value: LikelyQuestion[]; onChange: (v: LikelyQuestion[]) => void; locked: boolean }) {
  const set = (i: number, part: Partial<LikelyQuestion>) => onChange(value.map((x, j) => (j === i ? { ...x, ...part } : x)));
  return (
    <div className="space-y-3">
      {value.map((x, i) => (
        <div key={i} className="flex gap-2 rounded-lg border border-line bg-surface p-3">
          <div className="min-w-0 flex-1 space-y-2">
            <input value={x.q} onChange={(e) => set(i, { q: e.target.value })} maxLength={400} aria-label={`Question ${i + 1}`} placeholder="Question they may ask" className={cx(input, "block w-full font-medium")} />
            <textarea value={x.a} onChange={(e) => set(i, { a: e.target.value })} maxLength={2000} rows={2} aria-label={`Answer ${i + 1}`} placeholder="Our answer" className={cx(input, "block w-full leading-relaxed")} />
          </div>
          {!locked && <button type="button" aria-label={`Remove question ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))} className="self-start rounded-md p-2 text-muted hover:bg-white hover:text-red-700"><X className="size-4" /></button>}
        </div>
      ))}
      {!locked && value.length < 40 && <button type="button" onClick={() => onChange([...value, { q: "", a: "" }])} className={cx(btn, secondary)}><Plus className="size-4" /> Add a question</button>}
    </div>
  );
}

/** One row of buttons that narrows a list by status. */
export function StatusFilter<S extends string>({ value, onChange, options }: { value: S | ""; onChange: (s: S | "") => void; options: { key: S; label: string; count: number }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
      {[{ key: "" as const, label: "All", count: null }, ...options].map((o) => (
        <button key={o.key} type="button" onClick={() => onChange(o.key)} aria-pressed={value === o.key} className={cx("min-h-8 rounded-md px-3 text-[13px] font-medium", value === o.key ? "bg-teal-800 text-white" : "text-muted hover:bg-teal-50")}>
          {o.label}{o.count !== null && ` (${o.count})`}
        </button>
      ))}
    </div>
  );
}

/** Save buttons that stay in sight, with the message of the last try. */
export function SaveBar({ error, note, children }: { error: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 rounded-t-lg border border-line bg-white px-4 py-3 shadow-[0_-6px_18px_rgba(0,0,0,.08)]">
      {error && <p role="alert" className="mb-3 rounded-md bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">{children}{note && <span role="status" className="text-[13px] text-muted">{note}</span>}</div>
    </div>
  );
}

/** Shown when the stored copy is newer than the one on the screen. */
export function NewerSaved({ onLoad }: { onLoad: () => void }) {
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-md bg-gold-50 px-4 py-3 text-sm">
      <span className="flex-1">Someone else saved a newer version. Loading it replaces what is on your screen, so copy anything you have not saved.</span>
      <button type="button" onClick={onLoad} className={cx(btn, secondary)}>Load the newer version</button>
    </div>
  );
}
