import { useEffect, useRef, useState, type ReactNode } from "react";
import { FileDown } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import type { AppSubmission, LetterheadDetails } from "@/lib/types";
import { renderApplication } from "./docs/application";
import { pdfOfAll } from "./docs/applicationPdf";
import { Badge, Card, PageHead, btn, cx, fmtDate, input, primary, secondary, table } from "./ui";

/* The list and the page of received applications, shared by the position forms and the volunteer form. */

const steps = [
  ["new", "New"],
  ["reviewed", "Reviewed"],
  ["shortlisted", "Shortlisted"],
  ["selected", "Selected"],
  ["rejected", "Not selected"],
] as const;

const nameOf = (s: AppSubmission) => {
  const a = s.answers.find((x) => /name|పేరు/i.test(x.label) && typeof x.value === "string" && x.value) || s.answers.find((x) => typeof x.value === "string" && x.value);
  return (a?.value as string) || s.refNo;
};

/** Table of applications with a PDF for each one and one PDF of them all. */
export function SubmissionsCard({ submissions, letterhead, title, hrefOf, empty }: {
  submissions: AppSubmission[];
  letterhead: LetterheadDetails;
  title: string;
  hrefOf: (s: AppSubmission) => string;
  empty: string;
}) {
  const [busy, setBusy] = useState("");
  async function save(key: string, list: AppSubmission[], name: string) {
    setBusy(key);
    try {
      await pdfOfAll(list, letterhead, name);
    } finally {
      setBusy("");
    }
  }
  return (
    <Card
      title={`Applications (${submissions.length})`}
      actions={submissions.length > 0 && (
        <button type="button" onClick={() => save("all", [...submissions].reverse(), `${title} applications`)} disabled={!!busy} className={cx(btn, secondary, "min-h-8 py-1 text-xs")}><FileDown className="size-4" />{busy === "all" ? "Making PDF…" : "All as one PDF"}</button>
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
                  <td className={table.td}><Link href={hrefOf(s)} className="font-semibold text-teal-800 hover:underline">{s.refNo}</Link></td>
                  <td className={table.td}>{nameOf(s)}{s.source === "paper" && <span className="ml-2 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">paper</span>}</td>
                  <td className={`${table.td} text-muted`}>{fmtDate(s.createdAt)}</td>
                  <td className={table.td}><Badge value={s.status === "new" ? "new" : s.status === "rejected" ? "rejected" : s.status === "selected" ? "verified" : "pending"} label={s.status} /></td>
                  <td className={table.td}>
                    <button type="button" onClick={() => save(s.id, [s], `${s.refNo} ${s.formTitle}`)} disabled={!!busy} className={cx(btn, primary, "min-h-8 py-1 text-xs")}><FileDown className="size-4" />{busy === s.id ? "Making…" : "PDF"}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-muted">{empty}</p>
      )}
    </Card>
  );
}

type FormAction = (fd: FormData) => Promise<void>;

/** One application: the PDF exactly as it downloads, its status and team notes. */
export function SubmissionPage({ submission: s, letterhead, allHref, setStatus, addNote, children }: {
  submission: AppSubmission;
  letterhead: LetterheadDetails;
  allHref: string;
  setStatus: FormAction;
  addNote: FormAction;
  /** Extra panels above the status. */
  children?: ReactNode;
}) {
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
            <Link href={allHref} className={cx(btn, secondary)}>All applications</Link>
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
          {children}
          <Card title="Status">
            <form action={setStatus} className="space-y-2">
              <input type="hidden" name="id" value={s.id} />
              {steps.map(([v, label]) => (
                <button key={v} name="status" value={v} className={`w-full text-left ${btn} ${s.status === v ? "bg-teal-700 text-white" : "bg-teal-50 text-ink hover:bg-teal-100"}`}>{label}</button>
              ))}
            </form>
          </Card>
          <Card title="Team notes">
            <form action={addNote} className="space-y-2">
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
