import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { FileDown } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { setSubmissionStatus, addSubmissionNote } from "@/actions";
import { renderApplication } from "./docs/application";
import { pdfOfAll } from "./FormEdit";
import { Card, PageHead, btn, cx, fmtDate, input, primary, secondary } from "./ui";

const steps = [
  ["new", "New"],
  ["reviewed", "Reviewed"],
  ["shortlisted", "Shortlisted"],
  ["selected", "Selected"],
  ["rejected", "Not selected"],
] as const;

/** One application: the PDF exactly as it downloads, its answers, status and team notes. */
export default function FormSubmission() {
  const { id = "", sid = "" } = useParams();
  const { submission: s, letterhead } = useView("admin.formSubmission", { id: sid });
  const [busy, setBusy] = useState(false);
  const preview = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    renderApplication(s, letterhead, 0.32).then((pages) => {
      if (!live || !preview.current) return;
      preview.current.replaceChildren(...pages.map((c) => Object.assign(c, { className: "w-full h-auto rounded-md border border-line shadow-sm bg-white" })));
    });
    return () => {
      live = false;
    };
  }, [s, letterhead]);

  async function pdf() {
    setBusy(true);
    try {
      await pdfOfAll([s], letterhead, `${s.refNo} ${s.formTitle}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pb-8">
      <AdminTitle title={s.refNo} />
      <PageHead
        eyebrow={s.formTitle}
        title={`Application ${s.refNo}`}
        sub={`Received ${fmtDate(s.createdAt)}`}
        actions={
          <div className="flex gap-2">
            <Link href={`/admin/forms/${id}#applications`} className={cx(btn, secondary)}>All applications</Link>
            <button type="button" onClick={pdf} disabled={busy} className={cx(btn, primary)}><FileDown className="size-4" />{busy ? "Making PDF…" : "Download PDF"}</button>
          </div>
        }
      />
      <div className="grid xl:grid-cols-[1fr_380px] gap-6 items-start">
        <Card title="PDF">
          <div ref={preview} className="mx-auto max-w-[640px] space-y-4">
            <p className="text-muted text-sm">Drawing the PDF…</p>
          </div>
        </Card>
        <div className="space-y-6">
          <Card title="Status">
            <form action={setSubmissionStatus} className="space-y-2">
              <input type="hidden" name="id" value={s.id} />
              {steps.map(([v, label]) => (
                <button key={v} name="status" value={v} className={`w-full text-left ${btn} ${s.status === v ? "bg-teal-700 text-white" : "bg-teal-50 text-ink hover:bg-teal-100"}`}>{label}</button>
              ))}
            </form>
          </Card>
          <Card title="Team notes">
            <form action={addSubmissionNote} className="space-y-2">
              <input type="hidden" name="id" value={s.id} />
              <textarea name="note" rows={3} maxLength={2000} required placeholder="Only the team sees this." className={`${input} w-full`} />
              <button className={cx(btn, primary)}>Add note</button>
            </form>
            {s.notes.length > 0 && (
              <ul className="mt-4 space-y-3 text-sm">
                {s.notes.map((n, i) => (
                  <li key={i} className="border-l-2 border-gold-500 pl-3">
                    <p className="whitespace-pre-line">{n.text}</p>
                    <p className="text-[12px] text-muted mt-1">{n.by} · {fmtDate(n.at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
