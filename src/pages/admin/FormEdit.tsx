import { useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { ArrowDown, ArrowUp, Eye, FileDown, Keyboard, Plus, Power, Printer, Save, Send, Trash2, X } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import type { AppSubmission, FormField, FormFieldType, LetterheadDetails } from "@/lib/types";
import { saveAppForm, setAppFormStatus, deleteAppForm } from "@/actions";
import { renderApplication, renderBlankForm } from "./docs/application";
import { canvasesToPdf } from "./docs/pdf";
import { A4 } from "./docs/letterhead";
import { download, fileSafe } from "./docs/canvas";
import { Badge, Card, PageHead, btn, cx, fmtDate, input, primary, secondary, table } from "./ui";
import { CopyLink, formLink, statusLabel, statusTone } from "./formParts";

export const typeLabels: Record<FormFieldType, string> = {
  text: "Short answer",
  textarea: "Long answer (paragraph)",
  phone: "Mobile number",
  email: "Email",
  number: "Number",
  date: "Date",
  url: "Web link",
  select: "Drop-down (pick one)",
  radio: "Choices (pick one)",
  checkboxes: "Tick boxes (pick any)",
};
const choice = (t: FormFieldType) => t === "select" || t === "radio" || t === "checkboxes";

type Draft = FormField & { optionsText: string };
const uid = () => Math.random().toString(36).slice(2, 10);
const toDraft = (f: FormField): Draft => ({ ...f, optionsText: (f.options || []).join("\n") });
const starter: FormField[] = [
  { id: uid(), label: "Full name", type: "text", required: true },
  { id: uid(), label: "Mobile number", type: "phone", required: true },
  { id: uid(), label: "District", type: "text", required: true },
  { id: uid(), label: "Why do you want this role? What have you done before?", type: "textarea", required: true },
];

/** Puts every application into one PDF, one after another, each starting on a new page. */
export async function pdfOfAll(list: AppSubmission[], details: LetterheadDetails, name: string) {
  const pages: HTMLCanvasElement[] = [];
  for (const s of list) pages.push(...(await renderApplication(s, details, 1)));
  download(await canvasesToPdf(pages, A4.mmW, A4.mmH, name), `${fileSafe(name)}.pdf`);
}

export default function FormEdit() {
  const { id = "new" } = useParams();
  // A fresh editor for each form, so its questions never carry over to another one.
  return <Editor key={id} id={id} />;
}

function Editor({ id }: { id: string }) {
  const [sp] = useSearchParams();
  const { form, submissions, canManage, letterhead } = useView("admin.form", { id });
  const [fields, setFields] = useState<Draft[]>(() => (form ? form.fields : starter).map(toDraft));
  const [busy, setBusy] = useState("");
  const set = (i: number, patch: Partial<Draft>) => setFields((fs) => fs.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const move = (i: number, d: number) =>
    setFields((fs) => {
      const j = i + d;
      if (j < 0 || j >= fs.length) return fs;
      const next = [...fs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const json = JSON.stringify(
    fields.map(({ optionsText, ...f }) => ({ ...f, options: choice(f.type) ? optionsText.split("\n").map((x) => x.trim()).filter(Boolean) : undefined })),
  );
  const title = form?.title || "New application form";

  async function downloadAll() {
    setBusy("all");
    try {
      await pdfOfAll([...submissions].reverse(), letterhead, `${title} applications`);
    } finally {
      setBusy("");
    }
  }
  async function downloadOne(s: AppSubmission) {
    setBusy(s.id);
    try {
      await pdfOfAll([s], letterhead, `${s.refNo} ${s.formTitle}`);
    } finally {
      setBusy("");
    }
  }
  async function paperForm() {
    if (!form) return;
    setBusy("paper");
    try {
      const pages = await renderBlankForm(form, letterhead, 1);
      download(await canvasesToPdf(pages, A4.mmW, A4.mmH, form.title), `${fileSafe(form.title)} application form.pdf`);
    } finally {
      setBusy("");
    }
  }
  const nameOf = (s: AppSubmission) => {
    const a = s.answers.find((x) => /name|పేరు/i.test(x.label) && typeof x.value === "string" && x.value) || s.answers.find((x) => typeof x.value === "string" && x.value);
    return (a?.value as string) || s.refNo;
  };

  return (
    <div className="pb-8">
      <AdminTitle title={title} />
      <PageHead
        eyebrow="Application forms"
        title={title}
        sub={form ? `Made by ${form.createdBy} · ${form.fields.length} questions · ${submissions.length} applications` : "Write the title and the questions, save, then publish to get the link."}
        actions={<Link href="/admin/forms" className={cx(btn, secondary)}>All forms</Link>}
      />
      {sp.get("saved") && <p className="mb-4 rounded-md bg-teal-50 text-teal-800 px-4 py-3 text-sm font-semibold">Saved.{form?.status === "published" ? " The live form shows the change now." : ""}</p>}
      {sp.get("error") && <p className="mb-4 rounded-md bg-red-50 text-red-800 px-4 py-3 text-sm font-semibold">Please give the form a title, and give every choice question at least one choice.</p>}

      <div className="grid xl:grid-cols-[1fr_380px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          {canManage ? (
            <form action={saveAppForm} className="space-y-6">
              {form && <input type="hidden" name="id" value={form.id} />}
              <input type="hidden" name="fields" value={json} />
              <Card title="About this form">
                <div className="space-y-4">
                  <label className="block text-sm font-semibold">Title (the role or purpose)
                    <input name="title" required maxLength={160} defaultValue={form?.title} placeholder="For example: District Coordinator, Guntur" className={`${input} w-full mt-1 font-normal`} />
                  </label>
                  <label className="block text-sm font-semibold">Description shown above the form
                    <textarea name="description" rows={4} maxLength={3000} defaultValue={form?.description} placeholder="What the role is, who should apply, and by when." className={`${input} w-full mt-1 font-normal`} />
                  </label>
                </div>
              </Card>
              <Card title={`Questions (${fields.length})`}>
                <ol className="space-y-4">
                  {fields.map((f, i) => (
                    <li key={f.id} className="rounded-lg border border-line bg-surface/60 p-4">
                      <div className="flex flex-wrap items-start gap-3">
                        <span className="mt-2 grid size-7 shrink-0 place-items-center rounded-full bg-teal-800 text-xs font-semibold text-white">{i + 1}</span>
                        <div className="flex-1 min-w-[220px] space-y-3">
                          <input value={f.label} onChange={(e) => set(i, { label: e.target.value })} maxLength={200} placeholder="Question" aria-label={`Question ${i + 1}`} className={`${input} w-full font-semibold`} />
                          <div className="flex flex-wrap items-center gap-3">
                            <select value={f.type} onChange={(e) => set(i, { type: e.target.value as FormFieldType })} aria-label="Answer type" className={input}>
                              {Object.entries(typeLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                            <label className="inline-flex items-center gap-2 text-sm">
                              <input type="checkbox" checked={f.required} onChange={(e) => set(i, { required: e.target.checked })} className="size-4 accent-teal-700" />
                              Must answer
                            </label>
                          </div>
                          <input value={f.help || ""} onChange={(e) => set(i, { help: e.target.value })} maxLength={300} placeholder="Help line under the question (optional)" className={`${input} w-full`} />
                          {choice(f.type) && (
                            <label className="block text-[13px] font-semibold text-muted">Choices, one per line
                              <textarea value={f.optionsText} onChange={(e) => set(i, { optionsText: e.target.value })} rows={4} className={`${input} w-full mt-1 font-normal text-ink`} placeholder={"Andhra Pradesh\nTelangana"} />
                            </label>
                          )}
                        </div>
                        <div className="flex gap-1">
                          <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className={cx(btn, secondary, "min-h-8 px-2 py-1")}><ArrowUp className="size-4" /></button>
                          <button type="button" onClick={() => move(i, 1)} disabled={i === fields.length - 1} aria-label="Move down" className={cx(btn, secondary, "min-h-8 px-2 py-1")}><ArrowDown className="size-4" /></button>
                          <button type="button" onClick={() => setFields((fs) => fs.filter((_, j) => j !== i))} aria-label="Remove question" className={cx(btn, "min-h-8 px-2 py-1 border border-red-200 bg-red-50 text-red-700 hover:bg-red-100")}><X className="size-4" /></button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setFields((fs) => [...fs, { id: uid(), label: "", type: "text", required: false, optionsText: "" }])} className={cx(btn, secondary)}><Plus className="size-4" />Add question</button>
                  <button type="button" onClick={() => setFields((fs) => [...fs, { id: uid(), label: "", type: "radio", required: false, optionsText: "" }])} className={cx(btn, secondary)}><Plus className="size-4" />Add choice question</button>
                </div>
                <p className="mt-3 text-[13px] text-muted">Every form also ends with a consent box that applicants must tick. Changing questions never changes applications already received.</p>
              </Card>
              <button className={cx(btn, primary)}><Save className="size-4" />{form ? "Save changes" : "Save form"}</button>
            </form>
          ) : (
            form && (
              <Card title="Questions">
                <ol className="list-decimal pl-5 space-y-1 text-sm">{form.fields.map((f) => <li key={f.id}>{f.label} <span className="text-muted">· {typeLabels[f.type]}{f.required ? " · must answer" : ""}</span></li>)}</ol>
              </Card>
            )
          )}

          {form && (
            <div id="applications" className="scroll-mt-24">
              <Card
                title={`Applications (${submissions.length})`}
                actions={submissions.length > 0 && (
                  <button type="button" onClick={downloadAll} disabled={!!busy} className={cx(btn, secondary, "min-h-8 py-1 text-xs")}><FileDown className="size-4" />{busy === "all" ? "Making PDF…" : "All as one PDF"}</button>
                )}
              >
                {submissions.length ? (
                  <div className={table.wrap}>
                    <table className={table.table}>
                      <thead className={table.head}>
                        <tr>{["No.", "Applicant", "Received", "Status", "PDF"].map((h) => <th key={h} className={table.th}>{h}</th>)}</tr>
                      </thead>
                      <tbody className={table.body}>
                        {submissions.map((s) => (
                          <tr key={s.id} className={table.row}>
                            <td className={table.td}><Link href={`/admin/forms/${form.id}/applications/${s.id}`} className="font-semibold text-teal-800 hover:underline">{s.refNo}</Link></td>
                            <td className={table.td}>{nameOf(s)}{s.source === "paper" && <span className="ml-2 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">paper</span>}</td>
                            <td className={`${table.td} text-muted`}>{fmtDate(s.createdAt)}</td>
                            <td className={table.td}><Badge value={s.status === "new" ? "new" : s.status === "rejected" ? "rejected" : s.status === "selected" ? "verified" : "pending"} label={s.status} /></td>
                            <td className={table.td}>
                              <button type="button" onClick={() => downloadOne(s)} disabled={!!busy} className={cx(btn, primary, "min-h-8 py-1 text-xs")}><FileDown className="size-4" />{busy === s.id ? "Making…" : "PDF"}</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-muted">No applications yet.{form.status === "draft" ? " Publish the form and share its link." : ""}</p>
                )}
              </Card>
            </div>
          )}
        </div>

        {form && (
          <div className="space-y-6 xl:sticky xl:top-24">
            <Card title="Publishing" actions={<Badge value={statusTone[form.status]} label={statusLabel[form.status]} />}>
              <div className="space-y-4 text-sm">
                {form.status === "published" ? (
                  <>
                    <p>This form is live. Share this link with the people you want to apply:</p>
                    <CopyLink url={formLink(form.slug)} />
                  </>
                ) : form.status === "closed" ? (
                  <p>This form is off. Its link now tells visitors the form is closed. Applications already received stay below.</p>
                ) : (
                  <p>This form is a draft. Nobody outside the team can see it yet. Publishing creates its link.</p>
                )}
                {canManage && (
                  <div className="flex flex-wrap gap-2">
                    {form.status !== "published" ? (
                      <form action={setAppFormStatus}>
                        <input type="hidden" name="id" value={form.id} />
                        <button name="status" value="published" disabled={!form.fields.length} className={cx(btn, primary)}><Send className="size-4" />{form.status === "closed" ? "Publish again" : "Publish"}</button>
                      </form>
                    ) : (
                      <form action={setAppFormStatus}>
                        <input type="hidden" name="id" value={form.id} />
                        <button name="status" value="closed" className={cx(btn, "border border-gold-500/40 bg-gold-50 text-ink hover:bg-gold-100")}><Power className="size-4" />Turn off</button>
                      </form>
                    )}
                    <a href={`/apply/${form.slug}`} target="_blank" rel="noreferrer" className={cx(btn, secondary)}><Eye className="size-4" />Preview</a>
                  </div>
                )}
                <div className="border-t border-line pt-4 space-y-2">
                  <p className="font-semibold">Paper applications</p>
                  <p className="text-muted">Print the empty form for people who want to apply on paper. When a filled form comes back, type it in so it joins the list above.</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={paperForm} disabled={!!busy || !form.fields.length} className={cx(btn, secondary)}><Printer className="size-4" />{busy === "paper" ? "Making PDF…" : "Paper form (PDF)"}</button>
                    {form.status !== "draft" && <a href={`/apply/${form.slug}?paper=1`} target="_blank" rel="noreferrer" className={cx(btn, secondary)}><Keyboard className="size-4" />Type in a paper form</a>}
                  </div>
                </div>
                {form.publishedAt && <p className="text-[13px] text-muted">First published {fmtDate(form.publishedAt)}{form.closedAt && form.status === "closed" ? ` · turned off ${fmtDate(form.closedAt)}` : ""}</p>}
              </div>
            </Card>
            {canManage && submissions.length === 0 && (
              <Card title="Delete">
                <p className="text-sm text-muted mb-3">Only a form with no applications can be deleted. Otherwise turn it off.</p>
                <form action={deleteAppForm}>
                  <input type="hidden" name="id" value={form.id} />
                  <button className={cx(btn, "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100")}><Trash2 className="size-4" />Delete this form</button>
                </form>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
