import { useState } from "react";
import { AlertTriangle, CalendarClock, CircleAlert, FolderOpen, Plus } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import SocialPassed from "./SocialPassed";
import { deleteLegalFiling, saveLegalFiling, tickLegalFiling } from "@/actions";
import { useView } from "@/lib/api";
import { clocks, dayIST, daysTo, isEmergency, isOpen, legalStatus, legalTypes, type LegalType } from "@/lib/legal";
import type { ViewData } from "@server/views";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, ClockRow, DayPill, LEGAL, LegalTabs, Pill, useNow } from "./legalParts";
import { Badge, Card, PageHead, StatCard, btn, cx, fmtDate, input, primary, secondary } from "./ui";

type Desk = ViewData<"admin.legaldesk">;
type Row = Desk["cases"][number];
type Filing = Desk["filings"][number];

const caseHref = (id: string) => `${LEGAL}/cases/${id}`;
const placeOf = (c: Row) => [c.place, c.district].filter(Boolean).join(" · ");

function Head({ title, sub, canAdd }: { title: string; sub: string; canAdd: boolean }) {
  return (
    <>
      <AdminTitle title={title === "Legal Wing" ? title : `${title} | Legal Wing`} />
      <PageHead title={title} sub={sub} actions={canAdd && <Link href={`${LEGAL}/calls/new`} className={cx(btn, primary)}><Plus className="size-4" /> New help call</Link>} />
      <LegalTabs />
    </>
  );
}

function NotOn() {
  return <Card title="Not switched on yet"><p className="text-sm text-ink">Cases need their own private tables. Run <code>supabase/migrations/006_pvp_legal.sql</code> once in the Supabase SQL editor, then open this page again. The team map works already.</p></Card>;
}

function CaseRow({ c, today }: { c: Row; today: string }) {
  return (
    <li>
      <Link href={caseHref(c.id)} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
        <span className="w-20 text-sm text-muted">{c.caseNo}</span>
        <span className="min-w-52 flex-1 font-semibold text-ink">
          {c.title}
          <span className="block text-[13px] font-normal text-muted">{[legalTypes[c.type], placeOf(c), c.lawyer].filter(Boolean).join(" · ")}</span>
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {isOpen(c) && c.nextDate && <span className="text-right text-[13px] text-muted">{c.nextWhat && <span className="block max-w-52 truncate">{c.nextWhat}</span>}<DayPill day={c.nextDate} today={today} /></span>}
        <Badge value={legalStatus[c.status].badge} label={legalStatus[c.status].label} />
      </Link>
    </li>
  );
}

function Emergency({ c, now }: { c: Row; now: number }) {
  return (
    <section className="rounded-lg border-2 border-red-300 bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3.5">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{c.caseNo} · {c.title}</p>
          <p className="text-[13px] text-muted">{placeOf(c)} · {c.lawyer ? `Lawyer: ${c.lawyer}` : "No lawyer yet"} · Call came {fmtDate(c.callAt)}</p>
          {c.waits && <p className="text-[13px] font-semibold text-red-800">{c.waits.text}</p>}
        </div>
        <CallLink mobile={c.lawyerMobile} className={cx(btn, primary)}>Call lawyer</CallLink>
        <Link href={caseHref(c.id)} className={cx(btn, secondary)}>Open case</Link>
      </div>
      <div className="p-5"><ClockRow list={clocks(c)} now={now} from={c.callAt} /></div>
    </section>
  );
}

/** What needs action now. Coordinators see only the four numbers of their area. */
export function LegalToday() {
  const now = useNow("admin.legaldesk");
  const d = useView("admin.legaldesk");
  const today = dayIST(now);
  const emergencies = d.cases.filter(isEmergency).sort((a, b) => a.callAt.localeCompare(b.callAt));
  const dates = d.cases.filter((c) => isOpen(c) && c.nextDate && c.nextDate >= today && daysTo(c.nextDate, today) <= 7).sort((a, b) => a.nextDate!.localeCompare(b.nextDate!));
  const waiting = d.cases.filter((c) => c.waits && !emergencies.includes(c)).sort((a, b) => Number(b.waits!.late) - Number(a.waits!.late) || a.callAt.localeCompare(b.callAt));
  const papers = d.filings.filter((f) => !f.doneAt && f.due && daysTo(f.due, today) <= 30).sort((a, b) => a.due!.localeCompare(b.due!));
  const n = d.numbers;
  return (
    <div className="pb-8">
      <Head title="Legal Wing" sub="For party leaders and members, on party matters only." canAdd={d.canAdd} />
      {!d.on ? <NotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard label="Emergencies now" value={n.emergencies} icon={<AlertTriangle className="size-4" />} tone={n.emergencies ? "dark" : "default"} />
            <StatCard label="Dates in 7 days" value={n.week} icon={<CalendarClock className="size-4" />} />
            <StatCard label="Late" value={n.late} hint="no next date, or the date passed" icon={<CircleAlert className="size-4" />} />
            <StatCard label="Open cases" value={n.open} icon={<FolderOpen className="size-4" />} />
          </div>
          {d.numbersOnly ? <p className="text-sm text-muted">These are the numbers for your area. Only the Legal Wing can open the cases, because they are private.</p> : (
            <>
              <SocialPassed to="legal" />
              {emergencies.map((c) => <Emergency key={c.id} c={c} now={now} />)}
              <div className="grid items-start gap-6 xl:grid-cols-2">
                <Card title="Next 7 days">
                  {dates.length ? <ul className="divide-y divide-line">{dates.map((c) => (
                    <li key={c.id}>
                      <Link href={caseHref(c.id)} className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 hover:bg-teal-50/40">
                        <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{c.caseNo} · {c.nextWhat || c.title}</span><span className="block text-[13px] text-muted">{[fmtDay(c.nextDate!), placeOf(c), c.lawyer].filter(Boolean).join(" · ")}</span></span>
                        <DayPill day={c.nextDate!} today={today} />
                      </Link>
                    </li>
                  ))}</ul> : <p className="text-sm text-muted">No dates in the next 7 days.</p>}
                </Card>
                <Card title="Needs action">
                  {waiting.length + papers.length + d.costsWaiting + d.pollCalls + d.candidates ? <ul className="divide-y divide-line">
                    {([[d.pollCalls, "polling day call", " not solved yet", "red"], [d.candidates, "candidate", " with papers waiting", "gold"]] as const).filter(([n]) => n > 0).map(([n, what, rest, tone]) => (
                      <li key={what}>
                        <Link href={`${LEGAL}/elections`} className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 hover:bg-teal-50/40">
                          <span className="min-w-0 flex-1 font-semibold text-ink">{n} {what}{n === 1 ? "" : "s"}{rest}</span>
                          <Pill tone={tone}>{tone === "red" ? "Urgent" : "Waiting"}</Pill>
                        </Link>
                      </li>
                    ))}
                    {d.costsWaiting > 0 && (
                      <li>
                        <Link href={`${LEGAL}/costs`} className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 hover:bg-teal-50/40">
                          <span className="min-w-0 flex-1 font-semibold text-ink">{d.costsWaiting} cost{d.costsWaiting === 1 ? "" : "s"} to approve</span>
                          <Pill tone="gold">Waiting</Pill>
                        </Link>
                      </li>
                    )}
                    {waiting.map((c) => (
                      <li key={c.id}>
                        <Link href={caseHref(c.id)} className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 hover:bg-teal-50/40">
                          <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{c.caseNo} · {c.title}</span><span className="block text-[13px] text-muted">{[c.waits!.text, c.lawyer].filter(Boolean).join(" · ")}</span></span>
                          <Pill tone={c.waits!.late ? "red" : "gold"}>{c.waits!.late ? "Late" : "Waiting"}</Pill>
                        </Link>
                      </li>
                    ))}
                    {papers.map((f) => (
                      <li key={f.id}>
                        <Link href={`${LEGAL}/filings`} className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 hover:bg-teal-50/40">
                          <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{f.title}</span><span className="block text-[13px] text-muted">{[f.items.length > 0 && `${f.items.filter((i) => i.done).length} of ${f.items.length} papers ready`, f.owner].filter(Boolean).join(" · ") || "To be filed"}</span></span>
                          <DayPill day={f.due!} today={today} />
                        </Link>
                      </li>
                    ))}
                  </ul> : <p className="text-sm text-muted">Nothing is waiting.</p>}
                </Card>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Calls that no lawyer has accepted yet, and emergencies. */
export function LegalCalls() {
  const now = useNow("admin.legaldesk");
  const d = useView("admin.legaldesk");
  const list = d.cases.filter((c) => c.status === "new" || c.status === "given" || isEmergency(c)).sort((a, b) => Number(isEmergency(b)) - Number(isEmergency(a)) || a.callAt.localeCompare(b.callAt));
  return (
    <div className="pb-8">
      <Head title="Help calls" sub="Calls that still need a lawyer, and emergencies. Oldest first. The control room cannot ring anyone: always phone the lawyer in an emergency." canAdd={d.canAdd} />
      {!d.on ? <NotOn /> : <Card title={`Calls (${list.length})`}>{list.length ? <ul className="divide-y divide-line">{list.map((c) => <CaseRow key={c.id} c={c} today={dayIST(now)} />)}</ul> : <p className="text-sm text-muted">No calls are waiting.</p>}</Card>}
    </div>
  );
}

type Show = "open" | "closed" | "refused";
export function LegalCases() {
  const d = useView("admin.legaldesk");
  const [show, setShow] = useState<Show | "">("open");
  const [type, setType] = useState<LegalType | "">("");
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const kind = (c: Row): Show => (isOpen(c) ? "open" : c.status === "closed" ? "closed" : "refused");
  const found = d.cases.filter((c) => (!show || kind(c) === show) && (!type || c.type === type) && `${c.caseNo} ${c.title} ${placeOf(c)} ${c.lawyer ?? ""}`.toLowerCase().includes(words));
  const names: Record<Show, string> = { open: "Open", closed: "Closed", refused: "Not taken" };
  return (
    <div className="pb-8">
      <Head title="Cases" sub="Every case you may open, newest first. After each hearing the lawyer writes one line and the next date." canAdd={d.canAdd} />
      {!d.on ? <NotOn /> : (
        <Card title={`Cases (${found.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(names) as Show[]).map((k) => ({ key: k, label: names[k], count: d.cases.filter((c) => kind(c) === k).length }))} />}>
          <div className="mb-2 flex flex-wrap gap-2">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search cases" placeholder="Search by number, words, place or lawyer" className={cx(input, "w-full sm:w-96")} />
            <select value={type} onChange={(e) => setType(e.target.value as LegalType | "")} aria-label="Type" className={input}>
              <option value="">All types</option>
              {Object.entries(legalTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          {found.length ? <ul className="divide-y divide-line">{found.map((c) => <CaseRow key={c.id} c={c} today={dayIST()} />)}</ul> : <p className="text-sm text-muted">{d.cases.length ? "Nothing found. Try another word, type or status." : "No cases yet."}</p>}
        </Card>
      )}
    </div>
  );
}

function FilingForm({ f, staff, onDone, onCancel }: { f?: Filing; staff: Desk["staff"]; onDone: () => void; onCancel: () => void }) {
  return (
    <ActForm run={saveLegalFiling} hidden={f ? { id: f.id } : {}} button="Save" onDone={onDone} keep extra={<button type="button" onClick={onCancel} className={cx(btn, secondary)}>Cancel</button>}>
      <div className="grid gap-3 md:grid-cols-[1fr_180px_220px]">
        <Field label="What must be filed"><input name="title" required maxLength={160} defaultValue={f?.title} placeholder="Party registration papers" className={cx(input, "w-full")} /></Field>
        <Field label="Last date"><input name="due" type="date" defaultValue={f?.due} className={cx(input, "w-full")} /></Field>
        <Field label="Who looks after it"><select name="ownerId" defaultValue={f?.ownerId ?? ""} className={cx(input, "w-full")}><option value="">Nobody yet</option>{staff.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
      </div>
      <Field label="Papers needed" hint="One on each line. Each gets a box to tick when it is ready."><textarea name="items" rows={5} maxLength={6000} defaultValue={f?.items.map((i) => i.text).join("\n")} className={cx(input, "w-full")} /></Field>
      <Field label="Note"><textarea name="note" rows={2} maxLength={1000} defaultValue={f?.note} className={cx(input, "w-full")} /></Field>
    </ActForm>
  );
}

function FilingCard({ f, canFile, staff, today }: { f: Filing; canFile: boolean; staff: Desk["staff"]; today: string }) {
  const [edit, setEdit] = useState(false);
  const [error, setError] = useState("");
  const ready = f.items.filter((i) => i.done).length;
  async function tick(item: string, on: boolean) {
    const fd = new FormData();
    fd.set("id", f.id);
    fd.set("item", item);
    fd.set("on", on ? "yes" : "no");
    const r = await tickLegalFiling(fd).catch(() => ({ error: "It could not be saved. Try again." }));
    setError(r && "error" in r ? r.error : "");
  }
  if (edit) return <li className="py-4"><FilingForm f={f} staff={staff} onDone={() => setEdit(false)} onCancel={() => setEdit(false)} /></li>;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold text-ink">{f.title}</p>
          <p className="text-[13px] text-muted">{[f.due && `Last date ${fmtDay(f.due)}`, f.items.length > 0 && `${ready} of ${f.items.length} papers ready`, f.owner].filter(Boolean).join(" · ") || "No date yet"}</p>
        </div>
        {f.doneAt ? <Pill tone="teal">Filed {fmtDay(dayIST(f.doneAt))}</Pill> : f.due && <DayPill day={f.due} today={today} />}
      </div>
      {f.note && <p className="mt-2 whitespace-pre-line text-sm">{f.note}</p>}
      {f.items.length > 0 && (
        <ul className="mt-3 grid gap-1.5 md:grid-cols-2">
          {f.items.map((i) => (
            <li key={i.text}><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={i.done} disabled={!!f.doneAt} onChange={(e) => tick(i.text, e.target.checked)} className="mt-0.5 size-4 accent-teal-700" /><span className={i.done ? "text-muted" : ""}>{i.text}</span></label></li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-800">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <ActForm run={tickLegalFiling} hidden={{ id: f.id, on: f.doneAt ? "no" : "yes" }} button={f.doneAt ? "Not filed yet" : "Mark as filed"} tone="secondary" className="flex flex-wrap items-center gap-2" />
        {canFile && <button type="button" onClick={() => setEdit(true)} className="text-[13px] font-semibold text-teal-700 underline">Change</button>}
        {canFile && <ActForm run={deleteLegalFiling} hidden={{ id: f.id }} button="Delete" tone="link" ask={`Delete "${f.title}" for good?`} className="flex flex-wrap items-center gap-2" />}
      </div>
    </li>
  );
}

/** Notices the party received, each a case with a reply-by date, and the papers the party itself must file. */
export function LegalFilings() {
  const now = useNow();
  const d = useView("admin.legaldesk");
  const [adding, setAdding] = useState(false);
  const today = dayIST(now);
  const notices = d.cases.filter((c) => c.type === "notice" && isOpen(c)).sort((a, b) => (a.nextDate ?? "9").localeCompare(b.nextDate ?? "9"));
  const filings = [...d.filings].sort((a, b) => Number(!!a.doneAt) - Number(!!b.doneAt) || (a.due ?? "9").localeCompare(b.due ?? "9"));
  return (
    <div className="pb-8">
      <Head title="Notices and filings" sub="Reply to every notice in time, and file the party's own papers in time." canAdd={d.canAdd} />
      {!d.on ? <NotOn /> : (
        <div className="space-y-6">
          <Card title={`Open notices (${notices.length})`}>{notices.length ? <ul className="divide-y divide-line">{notices.map((c) => <CaseRow key={c.id} c={c} today={today} />)}</ul> : <p className="text-sm text-muted">No open notices. Write down a new one with New help call, type Notice received.</p>}</Card>
          {(d.canFile || filings.length > 0) && (
            <Card title={`The party's own papers (${filings.length})`} actions={d.canFile && !adding && <button type="button" onClick={() => setAdding(true)} className={cx(btn, primary)}><Plus className="size-4" /> Add a filing</button>}>
              <p className="rounded-md bg-gold-50 px-4 py-3 text-sm">
                A lawyer must confirm every last date. As a guide: registration papers go to the Election Commission <a className="font-semibold text-teal-700 underline" href="https://pib.gov.in/PressReleasePage.aspx?PRID=1790000" target="_blank" rel="noopener noreferrer">within 30 days of forming the party</a>, and election expense reports <a className="font-semibold text-teal-700 underline" href="https://ceodelhi.gov.in/PDFFolders/2026/Filing_of_Election_Expenditure_by_Political_Parties7Apr2026.pdf" target="_blank" rel="noopener noreferrer">75 or 90 days after an election</a>.
              </p>
              {adding && <div className="mt-4 rounded-lg border border-line p-4"><FilingForm staff={d.staff} onDone={() => setAdding(false)} onCancel={() => setAdding(false)} /></div>}
              {filings.length > 0 && <ul className="mt-2 divide-y divide-line">{filings.map((f) => <FilingCard key={f.id} f={f} canFile={d.canFile} staff={d.staff} today={today} />)}</ul>}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
