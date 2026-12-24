import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { ArrowDown, ArrowUp, FileDown, FilePlus2, Plus, Save, UserPlus, X } from "lucide-react";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import type { Letter, LetterTable, LetterTe, LetterheadDetails } from "@/lib/types";
import { saveLetter, deleteLetter, saveLetterhead } from "@/actions";
import { A4, renderLetter, type LetterText } from "./docs/letterhead";
import { canvasesToPdf } from "./docs/pdf";
import { download, fileSafe, fmtLongDate } from "./docs/canvas";
import { appointmentText, labelsFor, langNames, type Lang } from "./docs/letter-lang";
import { Card, PageHead, btn, cx, fmtDate, input, primary, secondary, table } from "./ui";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // YYYY-MM-DD

async function downloadLetter(l: LetterText, details: LetterheadDetails, name: string, lang: Lang = "en") {
  const pages = await renderLetter(l, details, 1, [], lang);
  const file = lang === "te" ? `${name} Telugu` : name;
  download(await canvasesToPdf(pages, A4.mmW, A4.mmH, file), `${fileSafe(file)}.pdf`);
}

const langs: Lang[] = ["en", "te"];

/** Letterheads: write a letter on the party letterhead, see it as it will print, save it and download the PDF. Every saved letter is kept. */
export default function Letters() {
  const [sp, setSp] = useSearchParams();
  const id = sp.get("id") || "";
  const newKind = sp.get("new") === "appointment" ? "appointment" : "letter";
  const { letters, letterhead, canManage, signName } = useView("admin.letters");
  const current = letters.find((l) => l.id === id) || null;
  const [busy, setBusy] = useState("");

  async function pdfOf(l: Letter, lang: Lang) {
    setBusy(`${l.id}:${lang}`);
    try {
      await downloadLetter(l, letterhead, docName(l.refNo, l), lang);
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
            {langs.map((lang) => (
              <button
                key={lang}
                type="button"
                disabled={busy === `blank:${lang}`}
                onClick={async () => {
                  setBusy(`blank:${lang}`);
                  try {
                    await downloadLetter({}, letterhead, "PVP blank letterhead", lang);
                  } finally {
                    setBusy("");
                  }
                }}
                className={`${btn} ${secondary}`}
              >
                <FileDown className="h-4 w-4" /> {busy === `blank:${lang}` ? "Preparing…" : `Blank letterhead (${langNames[lang]})`}
              </button>
            ))}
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
                    <td className={cx(table.td, "max-w-[220px] truncate text-muted")}>{l.kind === "appointment" ? `${l.table?.rows.filter((r) => r.some((x) => x.trim())).length ?? 0} ${l.table?.rows.filter((r) => r.some((x) => x.trim())).length === 1 ? "person" : "people"}` : l.to.split("\n")[0]}</td>
                    <td className={cx(table.td, "whitespace-nowrap text-muted")} title={l.updatedBy ? `Last changed by ${l.updatedBy}, ${fmtDate(l.updatedAt)}` : undefined}>
                      {l.createdBy}<span className="block text-xs">{fmtDate(l.createdAt)}</span>
                    </td>
                    <td className={cx(table.td, "text-right")}>
                      <div className="ml-auto flex w-[200px] flex-wrap justify-end gap-1.5">
                        <button type="button" onClick={() => setSp({ id: l.id })} className={`${btn} ${secondary} min-h-8 py-1 text-xs`}>Open</button>
                        {langs.map((lang) => (
                          <button
                            key={lang}
                            type="button"
                            disabled={busy === `${l.id}:${lang}`}
                            onClick={() => pdfOf(l, lang)}
                            title={`Download the PDF in ${langNames[lang]}`}
                            className={`${btn} ${primary} min-h-8 px-3 py-1 text-xs`}
                          >
                            <FileDown className="h-3.5 w-3.5" /> {busy === `${l.id}:${lang}` ? "…" : langNames[lang]}
                          </button>
                        ))}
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
  title: appointmentText.title.en,
  body: appointmentText.body.en,
  after: appointmentText.after.en,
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

/** A Telugu version with its empty parts left out, to compare for unsaved changes. */
const clean = (te?: LetterTe) => Object.fromEntries(Object.entries(te || {}).filter(([, x]) => (Array.isArray(x) ? x.some((y) => y?.trim()) : !!x?.trim())));

const docName = (refNo: string, v: LetterText) => `${refNo} ${v.subject || v.title || "letter"}`;

function Editor({ letter, newKind, details, signName, onSaved }: { letter: Letter | null; newKind: "letter" | "appointment"; details: LetterheadDetails; signName: string; onSaved: (id: string) => void }) {
  const [v, setV] = useState<LetterText>(() =>
    letter
      ? {
          kind: letter.kind || "letter", title: letter.title, table: letter.table, after: letter.after, refNo: letter.refNo, date: letter.date,
          to: letter.to, subject: letter.subject, body: letter.body, closing: letter.closing, signName: letter.signName, signTitle: letter.signTitle,
          te: letter.te,
        }
      : {
          kind: newKind, date: today(), to: "", subject: "", body: "", closing: "Yours sincerely,", signName, signTitle: "",
          ...(newKind === "appointment" ? appointmentDefaults() : {}),
        },
  );
  const appt = v.kind === "appointment";
  /** The language being written and previewed. Date, reference and table cells are shared by both. */
  const [lang, setLang] = useState<Lang>("en");
  const [state, setState] = useState<{ busy?: boolean; error?: string; saved?: string }>({});
  const preview = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(1);
  const set = (k: keyof LetterText) => (e: { target: { value: string } }) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setState({});
  };
  const teKeys = ["title", "to", "subject", "body", "after", "closing", "signName", "signTitle"] as const;
  type TextKey = (typeof teKeys)[number];
  const known = labelsFor("te").known;
  /** Props for a text box: the English field, or its Telugu version with what is used when it is left empty. */
  const text = (k: TextKey, enPlaceholder?: string) =>
    lang === "en"
      ? { value: v[k] || "", onChange: set(k), placeholder: enPlaceholder }
      : {
          value: v.te?.[k] || "",
          onChange: (e: { target: { value: string } }) => {
            setV((x) => ({ ...x, te: { ...x.te, [k]: e.target.value } }));
            setState({});
          },
          placeholder: known(v[k]) || "",
          lang: "te",
        };
  const setTeColumns = (columns: string[]) => {
    setV((x) => ({ ...x, te: { ...x.te, columns } }));
    setState({});
  };
  const untranslated = lang === "te" && !!v.body?.trim() && !v.te?.body?.trim() && known(v.body) === v.body;
  const setTable = (t: LetterTable) => {
    setV((x) => ({ ...x, table: t }));
    setState({});
  };
  const filled = appt ? !!v.table?.rows.some((r) => r.some((c) => c.trim())) : !!v.body?.trim();
  const changed =
    !letter ||
    FIELDS.some((k) => (v[k] || "") !== ((k === "kind" ? letter.kind || "letter" : letter[k]) || "")) ||
    JSON.stringify(v.table ?? null) !== JSON.stringify(letter.table ?? null) ||
    JSON.stringify(clean(v.te)) !== JSON.stringify(clean(letter.te));

  // Redraw the preview shortly after typing stops.
  const key = JSON.stringify([v, details, lang]);
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      const canvases = await renderLetter(v, details, 0.4, [], lang);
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

  async function save(andDownload: Lang | null) {
    if (letter && !changed && andDownload) {
      setState({ busy: true });
      try {
        await downloadLetter(v, details, docName(letter.refNo, v), andDownload);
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
    for (const k of teKeys) fd.set(`te_${k}`, v.te?.[k] || "");
    if (v.te?.columns) fd.set("te_columns", JSON.stringify(v.te.columns));
    try {
      const res = await saveLetter(fd);
      if (!res?.ok) {
        setState({ error: res?.error || "Could not save." });
        return;
      }
      if (andDownload) await downloadLetter({ ...v, refNo: res.refNo }, details, docName(res.refNo, v), andDownload);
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
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-surface px-3 py-2">
            <span className="text-sm font-semibold text-ink">Writing in</span>
            <div role="tablist" aria-label="Language" className="inline-flex rounded-md border border-line bg-white p-0.5">
              {langs.map((l) => (
                <button
                  key={l}
                  type="button"
                  role="tab"
                  aria-selected={lang === l}
                  onClick={() => setLang(l)}
                  className={cx("rounded px-3 py-1 text-sm font-semibold", lang === l ? "bg-teal-800 text-white" : "text-ink hover:bg-teal-50")}
                >
                  {langNames[l]}
                </button>
              ))}
            </div>
            <span className="text-xs text-muted">
              {lang === "en" ? "Switch to తెలుగు to write the Telugu version. Both are kept with the letter." : "Grey text shows what the Telugu PDF uses when a box is left empty."}
            </span>
          </div>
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
              <input {...text("title")} className={field} />
            </label>
          )}
          <label className={label}>
            To <span className="font-normal text-muted">({appt ? "optional; " : ""}name and address, one per line)</span>
            <textarea rows={appt ? 2 : 4} {...text("to", "The District Collector\nGuntur District\nGuntur, Andhra Pradesh")} className={field} />
          </label>
          <label className={label}>
            Subject {appt && <span className="font-normal text-muted">(optional)</span>}
            <input {...text("subject", appt ? "For example: Appointment of district office bearers, Guntur" : "What the letter is about")} className={field} />
          </label>
          <label className={label}>
            {appt ? "Text above the table" : "Letter"}{" "}
            {!appt && <span className="font-normal text-muted">(start with &ldquo;Respected Sir/Madam,&rdquo; or similar; leave an empty line between paragraphs; Telugu works too)</span>}
            <textarea rows={appt ? 4 : 14} {...text("body")} className={field} />
            {untranslated && <span className="mt-1 block text-xs font-normal text-gold-600">The Telugu PDF uses the English letter until you write the Telugu text here.</span>}
          </label>
          {appt && v.table && <TableEditor table={v.table} onChange={setTable} teColumns={v.te?.columns ?? []} showTe={lang === "te"} onTeColumns={setTeColumns} />}
          {appt && (
            <label className={label}>
              Text below the table
              <textarea rows={3} {...text("after")} className={field} />
            </label>
          )}
          <label className={label}>
            Closing
            <input {...text("closing")} className={field} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>
              Signed by
              <input {...text("signName")} className={field} />
            </label>
            <label className={label}>
              Designation
              <input {...text("signTitle", "For example: State Coordinator, Andhra Pradesh")} className={field} />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            {langs.map((l) => (
              <button key={l} type="button" disabled={state.busy || !filled} onClick={() => save(l)} className={`${btn} ${l === lang ? primary : secondary}`}>
                <FileDown className="h-4 w-4" /> {state.busy ? "Saving…" : `${letter && !changed ? "Download" : "Save and download"} PDF (${langNames[l]})`}
              </button>
            ))}
            <button type="button" disabled={state.busy || !filled || !changed} onClick={() => save(null)} className={`${btn} ${secondary}`}>
              <Save className="h-4 w-4" /> {letter ? "Save changes" : "Save"}
            </button>
            {state.saved && <span className="text-sm font-semibold text-teal-800">Saved as {state.saved}.</span>}
            {state.error && <span className="text-sm font-semibold text-red-700">{state.error}</span>}
          </div>
          <p className="text-[13px] text-muted">Saving keeps the {what} in the list below, so anyone with access can download it again later. The reference number is given on the first save.</p>
        </div>
      </Card>
      <Card title={`Preview (${langNames[lang]})`} actions={<span className="text-xs text-muted">A4 · {pages} page{pages > 1 ? "s" : ""}</span>} bodyClassName="bg-surface">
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
function TableEditor({ table, onChange, teColumns, showTe, onTeColumns }: { table: LetterTable; onChange: (t: LetterTable) => void; teColumns: string[]; showTe: boolean; onTeColumns: (c: string[]) => void }) {
  const known = labelsFor("te").known;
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
                  {showTe ? (
                    <input
                      lang="te"
                      value={teColumns[i] || ""}
                      onChange={(e) => onTeColumns(cols.map((_, j) => (j === i ? e.target.value : teColumns[j] || "")))}
                      placeholder={known(c.label)}
                      aria-label={`Column ${i + 1} name in Telugu`}
                      className={cx(cell, "font-semibold")}
                    />
                  ) : (
                    <input value={c.label} onChange={(e) => setCol(i, { label: e.target.value })} aria-label={`Column ${i + 1} name`} className={cx(cell, "font-semibold")} />
                  )}
                  <div className="mt-1 flex gap-1">
                    <select value={c.width} onChange={(e) => setCol(i, { width: Number(e.target.value) })} aria-label={`Column ${i + 1} width`} className={cx(cell, "min-h-8 py-1 text-xs")}>
                      {widths.map(([w, l]) => <option key={w} value={w}>{l}</option>)}
                    </select>
                    <button
                      type="button"
                      disabled={cols.length <= 1}
                      onClick={() => {
                        upd({ columns: cols.filter((_, j) => j !== i), rows: t.rows.map((r) => r.filter((_, j) => j !== i)) });
                        if (teColumns.length) onTeColumns(teColumns.filter((_, j) => j !== i));
                      }}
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
