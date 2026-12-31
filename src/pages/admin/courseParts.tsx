import { useState } from "react";
import { Award, Plus, Trash2 } from "lucide-react";
import type { Bi, CourseStatus, Question } from "@/lib/courses";
import { btn, cx, input, secondary } from "./ui";

export const statusTone: Record<CourseStatus, string> = { draft: "closed", soon: "pending", open: "verified", closed: "closed" };

/** One text in English and in Telugu, side by side. */
export function Both({ label, value, onChange, long, max }: { label: string; value: Bi; onChange: (v: Bi) => void; long?: boolean; max: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {(["en", "te"] as const).map((k) => {
        const p = { value: value[k], maxLength: max, lang: k, className: cx(input, "w-full"), onChange: (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value }) };
        return (
          <label key={k} className="block text-sm">
            <span className="mb-1 block font-medium">{label} <span className="font-normal text-muted">({k === "en" ? "English" : "Telugu"})</span></span>
            {long ? <textarea rows={3} {...p} /> : <input {...p} />}
          </label>
        );
      })}
    </div>
  );
}

/** The questions of a lesson or of the final test. The dot marks the right answer. */
export function QuestionList({ list, onChange, max }: { list: Question[]; onChange: (l: Question[]) => void; max: number }) {
  const set = (i: number, q: Question) => onChange(list.map((x, j) => (j === i ? q : x)));
  const empty = (): Bi => ({ en: "", te: "" });
  return (
    <div className="space-y-4">
      {list.map((q, i) => (
        <fieldset key={q.id} className="rounded-lg border border-line bg-surface p-4">
          <legend className="sr-only">Question {i + 1}</legend>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold">Question {i + 1}</p>
            <button type="button" onClick={() => onChange(list.filter((_, j) => j !== i))} aria-label={`Delete question ${i + 1}`} className="rounded-md p-2 text-muted hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" aria-hidden /></button>
          </div>
          <Both label="Question" value={q.q} max={400} onChange={(v) => set(i, { ...q, q: v })} />
          <div className="mt-3 space-y-2">
            {q.options.map((o, k) => (
              <div key={k} className={cx("flex items-center gap-3 rounded-md px-2 py-1.5", q.answer === k && "bg-green-50")}>
                <input type="radio" name={`right-${q.id}`} checked={q.answer === k} onChange={() => set(i, { ...q, answer: k })} aria-label={`Answer ${k + 1} is right`} className="size-4 shrink-0 accent-teal-700" />
                <div className="grid flex-1 gap-2 sm:grid-cols-2">
                  {(["en", "te"] as const).map((l) => (
                    <input key={l} lang={l} value={o[l]} maxLength={240} aria-label={`Answer ${k + 1} in ${l === "en" ? "English" : "Telugu"}`} placeholder={`Answer ${k + 1}`} className={cx(input, "w-full")} onChange={(e) => set(i, { ...q, options: q.options.map((x, j) => (j === k ? { ...x, [l]: e.target.value } : x)) })} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      {list.length < max && (
        <button type="button" onClick={() => onChange([...list, { id: crypto.randomUUID(), q: empty(), options: [empty(), empty(), empty()], answer: 0 }])} className={cx(btn, secondary)}><Plus className="size-4" aria-hidden />Add a question</button>
      )}
    </div>
  );
}

/** Downloads the certificate with sample words, so that everybody can see what members will get. */
export function CertificateSample() {
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const { downloadCertificate } = await import("./docs/certificate");
    await downloadCertificate({ no: "CERT-2027-00000", name: "Ravi Kumar", memberNo: "PVP-AP-000000", title: { en: "Introduction to Politics", te: "రాజకీయాలకు పరిచయం" }, lessons: 10, issuedAt: new Date().toISOString(), sample: true }, "pdf").catch(() => {});
    setBusy(false);
  };
  return <button type="button" disabled={busy} onClick={() => void save()} className={cx(btn, secondary)}><Award className="size-4" aria-hidden />Sample certificate</button>;
}
