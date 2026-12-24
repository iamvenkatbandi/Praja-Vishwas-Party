import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { ArrowDown, ArrowUp, FileDown, FilePlus2, Plus, Save, UserPlus, X } from "lucide-react";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import type { Letter, LetterTable, LetterheadDetails } from "@/lib/types";
import { saveLetter, deleteLetter, saveLetterhead } from "@/actions";
import { A4, renderLetter, type LetterText } from "./docs/letterhead";
import { canvasesToPdf } from "./docs/pdf";
import { download, fileSafe, fmtLongDate } from "./docs/canvas";
import { Card, PageHead, btn, cx, fmtDate, input, primary, secondary, table } from "./ui";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // YYYY-MM-DD

async function downloadLetter(l: LetterText, details: LetterheadDetails, name: string) {
  const pages = await renderLetter(l, details, 1);
  download(await canvasesToPdf(pages, A4.mmW, A4.mmH, name), `${fileSafe(name)}.pdf`);
}

/** Letterheads: write a letter on the party letterhead, see it as it will print, save it and download the PDF. Every saved letter is kept. */
export default function Letters() {
  const [sp, setSp] = useSearchParams();
  const id = sp.get("id") || "";
  const newKind = sp.get("new") === "appointment" ? "appointment" : "letter";
  const { letters, letterhead, canManage, signName } = useView("admin.letters");
  const current = letters.find((l) => l.id === id) || null;
  const [busy, setBusy] = useState("");

  async function pdfOf(l: Letter) {
    setBusy(l.id);
    try {
      await downloadLetter(l, letterhead, docName(l.refNo, l));
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="pb-8">
      <AdminTitle title="Letterheads" />
      <PageHead
        eyebrow="Documents"
        title="Letterheads"
        sub="Write a letter or an appointment order on the party letterhead. The preview shows it exactly as the PDF will print. Every letter you save gets a reference number and is kept below."
        actions={
          <>
            <button type="button" onClick={() => setSp({})} className={`${btn} ${secondary}`}><FilePlus2 className="h-4 w-4" /> New letter</button>
            <button type="button" onClick={() => setSp({ new: "appointment" })} className={`${btn} ${secondary}`}><UserPlus className="h-4 w-4" /> New appointment order</button>
            <button
              type="button"
              disabled={busy === "blank"}
              onClick={async () => {
                setBusy("blank");
                try {
                  await downloadLetter({}, letterhead, "PVP blank letterhead");
                } finally {
                  setBusy("");
                }
              }}
              className={`${btn} ${secondary}`}
            >
              <FileDown className="h-4 w-4" /> {busy === "blank" ? "Preparing…" : "Blank letterhead (PDF)"}
            </button>
          </>
        }
      />

      <Editor key={current?.id || `new-${newKind}`} letter={current} newKind={newKind} details={letterhead} signName={signName} onSaved={(newId) => setSp({ id: newId })} />

      <Card title={`Saved letters (${letters.length})`} className="mt-6" bodyClassName="p-0">
        {letters.length ? (
          <div className="overflow-x-auto">
            <table className={table.table}>
              <thead className={table.head}>
                <tr>
                  <th className={table.th}>Ref no.</th>
                  <th className={table.th}>Date</th>
                  <th className={table.th}>Subject</th>
                  <th className={table.th}>To / people</th>
                  <th className={table.th}>Written by</th>
                  <th className={table.th}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className={table.body}>
                {letters.map((l) => (
                  <tr key={l.id} className={cx(table.row, l.id === id && "bg-teal-50/60")}>
                    <td className={cx(table.td, "whitespace-nowrap font-semibold")}>{l.refNo}</td>
                    <td className={cx(table.td, "whitespace-nowrap")}>{fmtLongDate(l.date)}</td>
                    <td className={table.td}>
                      {l.kind === "appointment" && <span className="mr-2 rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-semibold text-ink">Appointment</span>}
                      {l.source && <span className="mr-2 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">From Party chart</span>}
                      {l.subject || l.title || <span className="text-muted">No subject</span>}
                    </td>
                    <td className={cx(table.td, "max-w-[220px] truncate text-muted")}>{l.kind === "appointment" ? `${l.table?.rows.filter((r) => r.some((x) => x.trim())).length ?? 0} people` : l.to.split("\n")[0]}</td>
                    <td className={cx(table.td, "whitespace-nowrap text-muted")} title={l.updatedBy ? `Last changed by ${l.updatedBy}, ${fmtDate(l.updatedAt)}` : undefined}>
                      {l.createdBy}<span className="block text-xs">{fmtDate(l.createdAt)}</span>
                    </td>
                    <td className={cx(table.td, "whitespace-nowrap text-right")}>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setSp({ id: l.id })} className={`${btn} ${secondary} min-h-8 py-1 text-xs`}>Open</button>
                        <button type="button" disabled={busy === l.id} onClick={() => pdfOf(l)} className={`${btn} ${primary} min-h-8 py-1 text-xs`}>
                          <FileDown className="h-3.5 w-3.5" /> {busy === l.id ? "…" : "PDF"}
                        </button>
                        {canManage && (
                          <form
                            action={deleteLetter}
                            onSubmit={(e) => {
                              if (!window.confirm(`Delete letter ${l.refNo}? It cannot be brought back.`)) e.preventDefault();
                              else if (l.id === id) setSp({});
                            }}
                          >
                            <input type="hidden" name="id" value={l.id} />
                            <button className={`${btn} min-h-8 border border-red-200 bg-white py-1 text-xs text-red-700 hover:bg-red-50`}>Delete</button>
                          </form>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-5 text-sm text-muted">No letters yet. Write one above and press Save.</p>
        )}
      </Card>

      {canManage && <DetailsForm details={letterhead} />}
    </div>
  );
}

const FIELDS = ["kind", "title", "date", "to", "subject", "body", "after", "closing", "signName", "signTitle"] as const;

const appointmentDefaults = (): Pick<LetterText, "title" | "body" | "after" | "table"> => ({
  title: "APPOINTMENT ORDER",
  body: "Praja Vishwas Party is pleased to appoint the following members to the positions shown against their names, with immediate effect. They will work under the guidance of the party leadership and follow the party's code of conduct.",
  after: "The appointees are requested to take charge at the earliest and report to the undersigned.",
  table: {
    serial: true,
    columns: [
      { label: "Name", width: 3 },
      { label: "Member no.", width: 2 },
      { label: "Position", width: 3 },
      { label: "Committee / Unit", width: 3 },
      { label: "District", width: 2 },
    ],
    rows: [["", "", "", "", ""]],
  },
});

const docName = (refNo: string, v: LetterText) => `${refNo} ${v.subject || v.title || "letter"}`;

function Editor({ letter, newKind, details, signName, onSaved }: { letter: Letter | null; newKind: "letter" | "appointment"; details: LetterheadDetails; signName: string; onSaved: (id: string) => void }) {
  const [v, setV] = useState<LetterText>(() =>
    letter
      ? {
          kind: letter.kind || "letter", title: letter.title, table: letter.table, after: letter.after, refNo: letter.refNo, date: letter.date,
          to: letter.to, subject: letter.subject, body: letter.body, closing: letter.closing, signName: letter.signName, signTitle: letter.signTitle,
        }
      : {
          kind: newKind, date: today(), to: "", subject: "", body: "", closing: "Yours sincerely,", signName, signTitle: "",
          ...(newKind === "appointment" ? appointmentDefaults() : {}),
        },
  );
  const appt = v.kind === "appointment";
  const [state, setState] = useState<{ busy?: boolean; error?: string; saved?: string }>({});
  const preview = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(1);
  const set = (k: keyof LetterText) => (e: { target: { value: string } }) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setState({});
  };
  const setTable = (t: LetterTable) => {
    setV((x) => ({ ...x, table: t }));
    setState({});
  };
  const filled = appt ? !!v.table?.rows.some((r) => r.some((c) => c.trim())) : !!v.body?.trim();
  const changed =
    !letter ||
    FIELDS.some((k) => (v[k] || "") !== ((k === "kind" ? letter.kind || "letter" : letter[k]) || "")) ||
    JSON.stringify(v.table ?? null) !== JSON.stringify(letter.table ?? null);

  // Redraw the preview shortly after typing stops.
  const key = JSON.stringify([v, details]);
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      const canvases = await renderLetter(v, details, 0.4);
      if (!live || !preview.current) return;
      for (const c of canvases) c.className = "block h-auto w-full bg-white shadow-[0_6px_20px_rgba(5,43,45,0.18)]";
      preview.current.replaceChildren(...canvases);
      setPages(canvases.length);
    }, 200);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  async function save(andDownload: boolean) {
    if (letter && !changed) {
      setState({ busy: true });
      try {
        await downloadLetter(v, details, docName(letter.refNo, v));
      } finally {
        setState({});
      }
      return;
    }
    setState({ busy: true });
    const fd = new FormData();
    if (letter) fd.set("id", letter.id);
    for (const k of FIELDS) fd.set(k, v[k] || "");
    if (appt && v.table) fd.set("table", JSON.stringify(v.table));
    try {
      const res = await saveLetter(fd);
      if (!res?.ok) {
        setState({ error: res?.error || "Could not save." });
        return;
      }
      if (andDownload) await downloadLetter({ ...v, refNo: res.refNo }, details, docName(res.refNo, v));
      setState({ saved: res.refNo });
      if (!letter) onSaved(res.id);
    } catch (e) {
      setState({ error: e instanceof Error ? e.message : String(e) });
    }
  }

  const label = "block text-sm font-semibold text-ink";
  const field = `${input} mt-1 w-full font-normal`;
  const what = appt ? "appointment order" : "letter";
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card title={letter ? `${appt ? "Appointment order" : "Letter"} ${letter.refNo}` : appt ? "New appointment order" : "New letter"}>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>
              Reference no.
              <input value={letter?.refNo || "Given when you save"} readOnly className={cx(field, "bg-surface text-muted")} />
            </label>
            <label className={label}>
              Date
              <input type="date" value={v.date} onChange={set("date")} className={field} />
            </label>
          </div>
          {appt && (
            <label className={label}>
              Heading
              <input value={v.title || ""} onChange={set("title")} className={field} />
            </label>
          )}
          <label className={label}>
            To <span className="font-normal text-muted">({appt ? "optional; " : ""}name and address, one per line)</span>
            <textarea rows={appt ? 2 : 4} value={v.to} onChange={set("to")} placeholder={"The District Collector\nGuntur District\nGuntur, Andhra Pradesh"} className={field} />
          </label>
          <label className={label}>
            Subject {appt && <span className="font-normal text-muted">(optional)</span>}
            <input value={v.subject} onChange={set("subject")} placeholder={appt ? "For example: Appointment of district office bearers, Guntur" : "What the letter is about"} className={field} />
          </label>
          <label className={label}>
            {appt ? "Text above the table" : "Letter"}{" "}
            {!appt && <span className="font-normal text-muted">(start with &ldquo;Respected Sir/Madam,&rdquo; or similar; leave an empty line between paragraphs; Telugu works too)</span>}
            <textarea rows={appt ? 4 : 14} value={v.body} onChange={set("body")} className={field} />
          </label>
          {appt && v.table && <TableEditor table={v.table} onChange={setTable} />}
          {appt && (
            <label className={label}>
              Text below the table
              <textarea rows={3} value={v.after || ""} onChange={set("after")} className={field} />
            </label>
          )}
          <label className={label}>
            Closing
            <input value={v.closing} onChange={set("closing")} className={field} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>
              Signed by
              <input value={v.signName} onChange={set("signName")} className={field} />
            </label>
            <label className={label}>
              Designation
              <input value={v.signTitle} onChange={set("signTitle")} placeholder="For example: State Coordinator, Andhra Pradesh" className={field} />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <button type="button" disabled={state.busy || !filled} onClick={() => save(true)} className={`${btn} ${primary}`}>
              <FileDown className="h-4 w-4" /> {state.busy ? "Saving…" : letter ? (changed ? "Save changes and download PDF" : "Download PDF") : "Save and download PDF"}
            </button>
            <button type="button" disabled={state.busy || !filled || !changed} onClick={() => save(false)} className={`${btn} ${secondary}`}>
              <Save className="h-4 w-4" /> {letter ? "Save changes" : "Save"}
            </button>
            {state.saved && <span className="text-sm font-semibold text-teal-800">Saved as {state.saved}.</span>}
            {state.error && <span className="text-sm font-semibold text-red-700">{state.error}</span>}
          </div>
          <p className="text-[13px] text-muted">Saving keeps the {what} in the list below, so anyone with access can download it again later. The reference number is given on the first save.</p>
        </div>
      </Card>
      <Card title="Preview" actions={<span className="text-xs text-muted">A4 · {pages} page{pages > 1 ? "s" : ""}</span>} bodyClassName="bg-surface">
        <div ref={preview} className="mx-auto max-w-[620px] space-y-4" aria-label="Preview" />
      </Card>
    </div>
  );
}

const widths = [
  [1, "Narrow"],
  [2, "Normal"],
  [3, "Wide"],
  [4, "Extra wide"],
] as const;

/** Edit the appointment table: name, width, add and remove columns; add, move and remove rows. */
function TableEditor({ table, onChange }: { table: LetterTable; onChange: (t: LetterTable) => void }) {
  const t = table;
  const cols = t.columns;
  const upd = (patch: Partial<LetterTable>) => onChange({ ...t, ...patch });
  const setCol = (i: number, c: Partial<LetterTable["columns"][number]>) => upd({ columns: cols.map((x, j) => (j === i ? { ...x, ...c } : x)) });
  const setCell = (r: number, ci: number, val: string) => upd({ rows: t.rows.map((row, j) => (j === r ? row.map((x, k) => (k === ci ? val : x)) : row)) });
  const moveRow = (r: number, d: -1 | 1) => {
    const rows = [...t.rows];
    const to = r + d;
    if (to < 0 || to >= rows.length) return;
    [rows[r], rows[to]] = [rows[to], rows[r]];
    upd({ rows });
  };
  const small = `${btn} ${secondary} min-h-8 px-2 py-1 text-xs`;
  const cell = "min-h-9 w-full rounded border border-line bg-white px-2 py-1.5 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20";
  return (
    <div className="rounded-lg border border-line">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-3 py-2">
        <p className="text-sm font-semibold text-ink">People and positions</p>
        <label className="flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={t.serial} onChange={(e) => upd({ serial: e.target.checked })} /> Number the rows (S.No.)
        </label>
      </div>
      <div className="overflow-x-auto p-3">
        <table className="w-full border-separate border-spacing-1 text-sm">
          <thead>
            <tr>
              {cols.map((c, i) => (
                <th key={i} className="min-w-[150px] align-top font-normal">
                  <input value={c.label} onChange={(e) => setCol(i, { label: e.target.value })} aria-label={`Column ${i + 1} name`} className={cx(cell, "font-semibold")} />
                  <div className="mt-1 flex gap-1">
                    <select value={c.width} onChange={(e) => setCol(i, { width: Number(e.target.value) })} aria-label={`Column ${i + 1} width`} className={cx(cell, "min-h-8 py-1 text-xs")}>
                      {widths.map(([w, l]) => <option key={w} value={w}>{l}</option>)}
                    </select>
                    <button
                      type="button"
                      disabled={cols.length <= 1}
                      onClick={() => upd({ columns: cols.filter((_, j) => j !== i), rows: t.rows.map((r) => r.filter((_, j) => j !== i)) })}
                      className={small}
                      title="Remove column"
                      aria-label={`Remove column ${c.label}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </th>
              ))}
              <th className="w-[92px]" />
            </tr>
          </thead>
          <tbody>
            {t.rows.map((row, r) => (
              <tr key={r}>
                {cols.map((_, ci) => (
                  <td key={ci}>
                    <input value={row[ci] ?? ""} onChange={(e) => setCell(r, ci, e.target.value)} aria-label={`Row ${r + 1}, ${cols[ci].label}`} className={cell} />
                  </td>
                ))}
                <td className="whitespace-nowrap">
                  <div className="flex gap-1">
                    <button type="button" onClick={() => moveRow(r, -1)} disabled={r === 0} className={small} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => moveRow(r, 1)} disabled={r === t.rows.length - 1} className={small} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => upd({ rows: t.rows.filter((_, j) => j !== r) })} disabled={t.rows.length <= 1} className={small} aria-label="Remove row"><X className="h-3.5 w-3.5" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-line px-3 py-2">
        <button type="button" onClick={() => upd({ rows: [...t.rows, cols.map(() => "")] })} className={small}><Plus className="h-3.5 w-3.5" /> Add row</button>
        <button
          type="button"
          disabled={cols.length >= 8}
          onClick={() => upd({ columns: [...cols, { label: "New column", width: 2 }], rows: t.rows.map((r) => [...r, ""]) })}
          className={small}
        >
          <Plus className="h-3.5 w-3.5" /> Add column
        </button>
      </div>
    </div>
  );
}

function DetailsForm({ details }: { details: LetterheadDetails }) {
  const [saved, setSaved] = useState(false);
  return (
    <Card title="Letterhead foot" className="mt-6">
      <form
        key={JSON.stringify(details)}
        action={async (fd) => {
          await saveLetterhead(fd);
          setSaved(true);
        }}
        className="space-y-4"
      >
        <p className="text-[13px] text-muted">These lines print at the foot of every letter. Leave a box empty to leave it out. Only the Founder can change them.</p>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block text-sm font-semibold md:col-span-2">Office address<input name="address" defaultValue={details.address} placeholder="Not announced yet" className={`${input} mt-1 w-full font-normal`} /></label>
          <label className="block text-sm font-semibold">Phone<input name="phone" defaultValue={details.phone} className={`${input} mt-1 w-full font-normal`} /></label>
          <label className="block text-sm font-semibold">Email<input name="email" type="email" defaultValue={details.email} className={`${input} mt-1 w-full font-normal`} /></label>
          <label className="block text-sm font-semibold md:col-span-2">Website<input name="website" defaultValue={details.website} placeholder="praja-vishwas-party.vercel.app" className={`${input} mt-1 w-full font-normal`} /></label>
        </div>
        <div className="flex items-center gap-3">
          <button className={`${btn} ${primary}`}>Save letterhead foot</button>
          {saved && <span className="text-sm font-semibold text-teal-800">Saved. New downloads use these lines.</span>}
        </div>
      </form>
    </Card>
  );
}
