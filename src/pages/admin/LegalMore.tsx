import { useState, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { Check, Copy, IndianRupee, Plus, Printer } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { addLegalStarters, approveLegalPaper, decideLegalCost, deleteLegalPaper, saveLawyerCard, saveLegalPaper } from "@/actions";
import { NotFoundError, useView } from "@/lib/api";
import { costStatus, dayIST, daysTo, paperKinds, rupees, type CostStatus, type PaperKind } from "@/lib/legal";
import { states } from "@/lib/places";
import type { ViewData } from "@server/views";
import { Field, StatusFilter, type TextLang } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, LEGAL, LegalTabs, Pill } from "./legalParts";
import { Badge, Card, PageHead, StatCard, btn, cx, fmtDate, input, primary, secondary } from "./ui";

/* The Legal Wing's second set of tabs: Costs, Ready papers, Lawyers and Weekly report. */

const wide = cx(input, "w-full");

function Head({ title, sub, actions }: { title: string; sub: string; actions?: ReactNode }) {
  return (
    <>
      <AdminTitle title={`${title} | Legal Wing`} />
      <PageHead title={title} sub={sub} actions={actions} />
      <div className="print:hidden"><LegalTabs /></div>
    </>
  );
}

const NotOn = ({ file }: { file: string }) => (
  <Card title="Not switched on yet"><p className="text-sm">Run <code>supabase/migrations/{file}</code> once in the Supabase SQL editor, then open this page again.</p></Card>
);

function CopyText({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={cx(btn, secondary)} onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); })}>
      {done ? <Check className="size-4" /> : <Copy className="size-4" />} {done ? "Copied" : "Copy"}
    </button>
  );
}
const PrintButton = () => <button type="button" onClick={() => window.print()} className={cx(btn, secondary)}><Printer className="size-4" /> Print</button>;

/* ---------- lawyers ---------- */

type Lawyer = ViewData<"admin.legallawyers">["lawyers"][number];
const areaName = (a: string) => (a === "AP" || a === "TG" ? states[a].en : a || "No area set");

function LawyerDetails({ l }: { l: Extract<Lawyer, { canEdit: boolean }> }) {
  const [edit, setEdit] = useState(false);
  const last = l.training[0];
  const old = !last || daysTo(dayIST(), last.day) > 92;
  return (
    <div className="mt-3 border-t border-line pt-3">
      {edit ? (
        <ActForm run={saveLawyerCard} hidden={{ id: l.id, do: "details" }} button="Save" keep onDone={() => setEdit(false)} extra={<button type="button" onClick={() => setEdit(false)} className={cx(btn, secondary)}>Cancel</button>}>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Bar Council enrolment number"><input name="barNo" maxLength={40} defaultValue={l.barNo} className={wide} /></Field>
            <Field label="Which Bar Council"><input name="barCouncil" maxLength={80} defaultValue={l.barCouncil} placeholder="Andhra Pradesh" className={wide} /></Field>
          </div>
          <Field label="Police stations covered" hint="One on each line. Write the name as the helpline writes it in a call."><textarea name="stations" rows={3} maxLength={4000} defaultValue={l.stations.join("\n")} className={wide} /></Field>
        </ActForm>
      ) : (
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[13px] text-muted">Bar Council enrolment</dt>
            <dd className="font-semibold">{l.barNo ? [l.barNo, l.barCouncil].filter(Boolean).join(", ") : "Not written yet"}</dd>
            {l.checkedAt && <dd className="text-[13px] text-muted">Checked by {l.checkedBy}, {fmtDay(dayIST(l.checkedAt))}</dd>}
          </div>
          <div>
            <dt className="text-[13px] text-muted">Last training</dt>
            <dd className="font-semibold">{last ? `${last.what}, ${fmtDay(last.day)}` : "None yet"}</dd>
            {old && <dd className="text-[13px] font-medium text-gold-600">Training is due: the wing trains every 3 months</dd>}
          </div>
        </dl>
      )}
      {l.canEdit && !edit && (
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => setEdit(true)} className="text-[13px] font-semibold text-teal-700 underline">Change details</button>
          {!l.checkedAt && l.barNo && l.barCouncil && <ActForm run={saveLawyerCard} hidden={{ id: l.id, do: "check", barNo: l.barNo, barCouncil: l.barCouncil }} button="Mark enrolment as checked" tone="link" ask={`Did you check ${l.barNo} with the Bar Council, and is it ${l.name}?`} className="flex flex-wrap items-center gap-2" />}
        </div>
      )}
      {(l.canEdit || l.training.length > 0) && !edit && (
        <details className="mt-3">
          <summary className="cursor-pointer text-[13px] font-semibold text-teal-700">Training ({l.training.length})</summary>
          <ul className="mt-2 space-y-1.5">
            {l.training.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 text-sm">
                <span>{fmtDay(t.day)}: {t.what}</span>
                {l.canEdit && <ActForm run={saveLawyerCard} hidden={{ id: l.id, do: "untrain", training: t.id }} button="Remove" tone="link" ask="Remove this training?" className="flex items-center gap-2" />}
              </li>
            ))}
          </ul>
          {l.canEdit && (
            <ActForm run={saveLawyerCard} hidden={{ id: l.id, do: "training" }} button="Add training" tone="secondary" className="mt-3 space-y-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
                <Field label="Training"><input name="what" required maxLength={160} placeholder="Bail in the first 24 hours" className={wide} /></Field>
                <Field label="Day"><input name="day" type="date" required max={dayIST()} className={wide} /></Field>
              </div>
            </ActForm>
          )}
        </details>
      )}
    </div>
  );
}

export function LegalLawyers() {
  const d = useView("admin.legallawyers");
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"unchecked" | "">("");
  const words = q.trim().toLowerCase();
  const found = d.lawyers.filter((l) => (!show || !l.checked) && `${l.name} ${areaName(l.area)} ${l.state && areaName(l.state)} ${l.stations.join(" ")}`.toLowerCase().includes(words));
  return (
    <div className="pb-8">
      <Head title="Lawyers" sub={d.one ? "Your own details. Tell your legal head if something is wrong." : d.helpline ? "Who to phone for which police station." : "Check every lawyer with the Bar Council before giving a case."} />
      {!d.on ? <NotOn file="007_pvp_legal_more.sql" /> : (
        <Card title={d.one ? "My details" : `Lawyers and legal heads (${found.length})`} actions={!d.one && <StatusFilter value={show} onChange={setShow} options={[{ key: "unchecked", label: "Not checked yet", count: d.lawyers.filter((l) => !l.checked).length }]} />}>
          {!d.one && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search lawyers" placeholder="Search by name, district or police station" className={cx(input, "mb-2 w-full sm:w-96")} />}
          {found.length ? (
            <ul className="divide-y divide-line">
              {found.map((l) => (
                <li key={l.id} className="py-4">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <div className="min-w-52 flex-1">
                      <p className="font-semibold">{l.name}{l.head && <span className="font-normal text-muted"> · Legal head</span>}</p>
                      <p className="text-[13px] text-muted">{areaName(l.area)}{l.stations.length > 0 && ` · ${l.stations.join(", ")}`}</p>
                    </div>
                    <span className="text-[13px] text-muted">{l.open} open case{l.open === 1 ? "" : "s"}</span>
                    <Pill tone={l.checked ? "teal" : "gold"}>{l.checked ? "Checked" : "Not checked yet"}</Pill>
                    <CallLink mobile={l.mobile}>{l.mobile}</CallLink>
                  </div>
                  {"canEdit" in l && <LawyerDetails l={l} />}
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">{d.lawyers.length ? "Nobody found. Try another word." : "No lawyer has a login yet. The founder adds them in Team and roles, with the role Lawyer."}</p>}
        </Card>
      )}
    </div>
  );
}

/* ---------- ready papers ---------- */

type Paper = ViewData<"admin.legalpapers">["papers"][number];
const langs = { te: "Telugu", en: "English" } as const;

export function LegalPapers() {
  const d = useView("admin.legalpapers");
  const [kind, setKind] = useState<PaperKind | "">("");
  const [q, setQ] = useState("");
  const found = d.papers.filter((p) => (!kind || p.kind === kind) && `${p.title.en} ${p.title.te}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="pb-8">
      <Head title="Ready papers" sub="Standard letters, replies and guides in Telugu and English. Lawyers see a paper only after a senior lawyer has read it." actions={d.canEdit && <Link href={`${LEGAL}/papers/new`} className={cx(btn, primary)}><Plus className="size-4" /> New paper</Link>} />
      {!d.on ? <NotOn file="007_pvp_legal_more.sql" /> : (
        <div className="space-y-6">
          {d.starters > 0 && (
            <Card title={`${d.starters} first draft${d.starters === 1 ? "" : "s"} to start with`}>
              <p className="mb-3 text-sm">Letters for meeting permission, police complaints, notices and fake videos, and guides for an arrest, proof and speeches. They are drafts written by Claude, so a senior lawyer must read each one before use.</p>
              <ActForm run={addLegalStarters} button="Add the drafts" tone="secondary" />
            </Card>
          )}
          <Card title={`Papers (${found.length})`} actions={<StatusFilter value={kind} onChange={setKind} options={(Object.keys(paperKinds) as PaperKind[]).map((k) => ({ key: k, label: `${paperKinds[k]}`, count: d.papers.filter((p) => p.kind === k).length }))} />}>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search papers" placeholder="Search by name" className={cx(input, "mb-2 w-full sm:w-96")} />
            {found.length ? (
              <ul className="divide-y divide-line">
                {found.map((p) => (
                  <li key={p.id}>
                    <Link href={`${LEGAL}/papers/${p.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
                      <span className="min-w-52 flex-1 font-semibold">{p.title.en}<span lang="te" className="block text-[13px] font-normal text-muted">{p.title.te}</span></span>
                      <span className="text-[13px] text-muted">{paperKinds[p.kind]}</span>
                      {d.canEdit && <Badge value={p.approvedAt ? "verified" : "pending"} label={p.approvedAt ? "Ready to use" : "A lawyer must read it"} />}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">{d.papers.length ? "Nothing found." : "No papers are ready yet."}</p>}
          </Card>
        </div>
      )}
    </div>
  );
}

function PaperForm({ p, onDone, onCancel }: { p?: Paper; onDone: (r: { id?: string }) => void; onCancel: () => void }) {
  return (
    <ActForm run={saveLegalPaper} hidden={p ? { id: p.id, seen: p.updatedAt } : {}} button="Save as a draft" keep onDone={onDone} className="space-y-4" extra={<button type="button" onClick={onCancel} className={cx(btn, secondary)}>Cancel</button>}>
      <Field label="Kind"><select name="kind" required defaultValue={p?.kind ?? ""} className={cx(input, "w-full sm:w-60")}><option value="" disabled>Choose</option>{Object.entries(paperKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      <div className="grid gap-4 lg:grid-cols-2">
        {(["te", "en"] as const).map((l) => (
          <div key={l} className="space-y-3">
            <Field label={`Name in ${langs[l]}`}><input name={l === "te" ? "titleTe" : "titleEn"} lang={l} required={l === "en"} maxLength={160} defaultValue={p?.title[l]} className={wide} /></Field>
            <Field label={`Text in ${langs[l]}`} hint="Put what must be filled in inside [square brackets]"><textarea name={l === "te" ? "bodyTe" : "bodyEn"} lang={l} rows={22} maxLength={12000} defaultValue={p?.body[l]} className={cx(wide, "leading-relaxed")} /></Field>
          </div>
        ))}
      </div>
    </ActForm>
  );
}

/** One paper: read, copy or print it, and for the wing's heads change it and let it be used. */
export function LegalPaperPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const d = useView("admin.legalpapers");
  const p = d.papers.find((x) => x.id === id);
  const [picked, setPicked] = useState<TextLang | null>(null);
  const [edit, setEdit] = useState(false);
  const list = () => navigate(`${LEGAL}/papers`);
  const back = <Link href={`${LEGAL}/papers`} className={cx(btn, secondary)}>All papers</Link>;
  if (id === "new" && d.canEdit) return (
    <div className="pb-8">
      <Head title="New paper" sub="It is saved as a draft. Lawyers see it after a senior lawyer has read it." actions={back} />
      <Card><PaperForm onDone={(r) => navigate(`${LEGAL}/papers/${r.id}`)} onCancel={list} /></Card>
    </div>
  );
  if (!p) throw new NotFoundError();
  const lang: TextLang = picked ?? (p.body.te ? "te" : "en");
  const title = p.title[lang] || p.title.en;
  return (
    <div className="pb-8">
      <div className="print:hidden"><Head title={p.title.en} sub={paperKinds[p.kind]} actions={<>{d.canEdit && <Badge value={p.approvedAt ? "verified" : "pending"} label={p.approvedAt ? "Ready to use" : "A lawyer must read it"} />}{back}</>} /></div>
      {edit ? <Card title="Change the paper"><PaperForm p={p} onDone={() => setEdit(false)} onCancel={() => setEdit(false)} /></Card> : (
        <div className="grid items-start gap-6 xl:grid-cols-[1.7fr_1fr] print:block">
          <Card className="print:border-0" title={<span className="print:hidden" lang={lang}>{title}</span>} actions={
            <div className="flex flex-wrap gap-2 print:hidden">
              {(["te", "en"] as const).filter((l) => p.body[l]).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setPicked(l)} className={cx("min-h-10 rounded-md px-3 text-sm font-medium", lang === l ? "bg-teal-800 text-white" : "text-muted hover:bg-teal-50")}>{langs[l]}</button>)}
              <CopyText text={p.body[lang]} />
              {p.approvedAt && <PrintButton />}
            </div>
          }>
            {!p.approvedAt && <p className="mb-4 rounded-md bg-gold-50 px-4 py-3 text-sm font-semibold">Draft. Do not use it until a senior lawyer has read it.</p>}
            {p.kind === "guide" && <p lang={lang} className="mb-4 hidden font-display text-2xl font-semibold print:block">{title}</p>}
            <div lang={lang} className="max-w-3xl whitespace-pre-wrap text-[15px] leading-relaxed">{p.body[lang]}</div>
          </Card>
          <div className="space-y-6 print:hidden">
            {!d.canEdit && <Card title="How to use it"><p className="text-sm">Copy the text, fill in every [bracket], and take out the notes to the lawyer before you send it.</p></Card>}
            {d.canEdit && (
              <Card title={p.approvedAt ? "Ready to use" : "Let lawyers use it"}>
                {p.approvedAt ? (
                  <>
                    <p className="mb-3 text-sm">Read by {p.checkedBy}. Approved by {p.approvedBy}, {fmtDate(p.approvedAt)}.</p>
                    <ActForm run={approveLegalPaper} hidden={{ id: p.id, on: "no" }} button="Take it back" tone="secondary" ask="Lawyers will no longer see this paper. Take it back?" />
                  </>
                ) : (
                  <ActForm run={approveLegalPaper} hidden={{ id: p.id, on: "yes", seen: p.updatedAt }} button="Ready to use">
                    <Field label="Senior lawyer who read it" hint="They must read both languages"><input name="checkedBy" required maxLength={100} className={wide} /></Field>
                  </ActForm>
                )}
                {p.sources.length > 0 && (
                  <div className="mt-4 border-t border-line pt-3 text-sm">
                    <p className="font-semibold">Where the draft comes from</p>
                    <ul className="mt-1 space-y-1">{p.sources.map((s) => <li key={s}><a href={s} target="_blank" rel="noopener noreferrer" className="break-all text-teal-700 underline">{new URL(s).hostname}</a></li>)}</ul>
                  </div>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-line pt-3">
                  <button type="button" onClick={() => setEdit(true)} className="text-[13px] font-semibold text-teal-700 underline">Change the text</button>
                  <ActForm run={deleteLegalPaper} hidden={{ id: p.id }} button="Delete" tone="link" ask={`Delete "${p.title.en}" for good?`} onDone={list} className="flex items-center gap-2" />
                </div>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- costs ---------- */

type Cost = ViewData<"admin.legalcosts">["costs"][number];

function CostRow({ x, founder }: { x: Cost; founder: boolean }) {
  const hidden = { id: x.caseId, cost: x.id };
  const mayDecide = !x.mine || founder;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="w-20 text-sm text-muted">{x.canOpen ? <Link href={`${LEGAL}/cases/${x.caseId}`} className="text-teal-700 underline">{x.caseNo}</Link> : x.caseNo}</span>
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{x.what}</p>
          <p className="text-[13px] text-muted">Asked by {x.by}, {fmtDate(x.at)}</p>
          {x.decidedBy && <p className="text-[13px] text-muted">{x.status === "refused" ? "Not approved" : "Approved"} by {x.decidedBy}, {fmtDate(x.decidedAt)}{x.why && `: ${x.why}`}</p>}
          {x.paidBy && <p className="text-[13px] text-muted">Marked as paid by {x.paidBy}, {fmtDate(x.paidAt)}{x.ref && ` · ${x.ref}`}</p>}
        </div>
        <span className="font-display text-lg font-semibold tabular-nums">{rupees(x.amount)}</span>
        <Badge value={costStatus[x.status].badge} label={costStatus[x.status].label} />
      </div>
      {x.status === "asked" && !mayDecide && <p className="mt-2 text-[13px] text-muted">You asked for this, so another person must decide.</p>}
      {(x.status === "asked" || x.status === "approved") && mayDecide && (
        <div className="mt-3 flex flex-wrap items-start gap-4">
          {x.status === "asked" && <ActForm run={decideLegalCost} hidden={{ ...hidden, to: "approved" }} button="Approve" className="space-y-2" />}
          {x.status === "approved" && (
            <ActForm run={decideLegalCost} hidden={{ ...hidden, to: "paid" }} button="Mark as paid" className="flex flex-wrap items-center gap-2">
              <input name="ref" maxLength={80} aria-label="Bill or payment number" placeholder="Bill or payment number" className={input} />
            </ActForm>
          )}
          <details>
            <summary className="cursor-pointer py-2.5 text-[13px] font-semibold text-teal-700">Do not approve</summary>
            <ActForm run={decideLegalCost} hidden={{ ...hidden, to: "refused" }} button="Save" tone="danger" className="flex flex-wrap items-center gap-2">
              <input name="why" required maxLength={300} aria-label="Why" placeholder="Why" className={input} />
            </ActForm>
          </details>
        </div>
      )}
    </li>
  );
}

export function LegalCosts() {
  const d = useView("admin.legalcosts");
  const [show, setShow] = useState<CostStatus | "">("asked");
  const keys = Object.keys(costStatus) as CostStatus[];
  const of = (s: CostStatus) => d.costs.filter((x) => x.status === s);
  const sum = (s: CostStatus) => rupees(of(s).reduce((n, x) => n + x.amount, 0));
  const found = show ? of(show) : d.costs;
  return (
    <div className="pb-8">
      <Head title="Costs" sub="What each case costs, by case number only. This page only keeps the record: no money passes through it." />
      {!d.on ? <NotOn file="006_pvp_legal.sql" /> : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Waiting for approval" value={sum("asked")} hint={`${of("asked").length} to decide`} icon={<IndianRupee className="size-4" />} tone={of("asked").length ? "dark" : "default"} />
            <StatCard label="Approved, not paid" value={sum("approved")} />
            <StatCard label="Paid so far" value={sum("paid")} />
          </div>
          <Card title={`Costs (${found.length})`} actions={<StatusFilter value={show} onChange={setShow} options={keys.map((k) => ({ key: k, label: costStatus[k].label, count: of(k).length }))} />}>
            {found.length ? <ul className="divide-y divide-line">{found.map((x) => <CostRow key={x.id} x={x} founder={d.founder} />)}</ul> : <p className="text-sm text-muted">{show === "asked" ? "Nothing is waiting for approval." : "No costs here."}</p>}
          </Card>
        </div>
      )}
    </div>
  );
}

/* ---------- weekly report ---------- */

const stepNames = { calledBack: "Lawyer called back in 30 minutes", reached: "Reached in 2 hours", court: "Before the magistrate in 24 hours" };

export function LegalReport() {
  const [params, setParams] = useSearchParams();
  const d = useView("admin.legalreport", { week: params.get("week") ?? undefined });
  const go = (week?: string) => setParams(week ? { week } : {});
  const week = `${fmtDay(d.from)} to ${fmtDay(d.to)}`;
  const area = areaName(d.area);
  const t = d.total;
  const lines: [string, string | number][] = [
    ["New help calls", t.calls],
    ["Cases closed", t.closed],
    ["Not taken", t.refused],
    [d.current ? "Open cases now" : "Open at the end of the week", t.open],
    ...(d.current ? [["Late now", t.late], ["Dates in the next 7 days", d.dates ?? 0]] as [string, number][] : []),
  ];
  const speed = d.speed.map((s) => [stepNames[s.key], s.all ? `${s.onTime} of ${s.all} in time` : "No case"] as const);
  const money = [["Asked", d.costs.asked], ["Approved", d.costs.approved], ["Paid", d.costs.paid]] as const;
  const text = [
    `Legal Wing weekly report, ${area}`, week, "",
    ...lines.map(([k, v]) => `${k}: ${v}`), "",
    "Emergencies", ...speed.map(([k, v]) => `${k}: ${v}`), "",
    "Costs", ...money.map(([k, v]) => `${k}: ${rupees(v)}`), "",
    `Lawyers: ${d.lawyers.all}. Not checked yet: ${d.lawyers.unchecked}. Trained this week: ${d.lawyers.trained}.`,
  ].join("\n");
  const th = "px-3 py-2 text-right first:text-left";
  return (
    <div className="pb-8">
      <Head title="Weekly report" sub={`${area} · ${week}${d.current ? " (this week so far)" : ""}`} actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={() => go(d.previous)} className={cx(btn, secondary)}>Week before</button>
          {d.next && <button type="button" onClick={() => go(d.next)} className={cx(btn, secondary)}>Week after</button>}
          {d.on && <><CopyText text={text} /><PrintButton /></>}
        </div>
      } />
      {!d.on ? <NotOn file="006_pvp_legal.sql" /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{lines.map(([k, v]) => <StatCard key={k} label={k} value={v} />)}</div>
          <div className="grid items-start gap-6 xl:grid-cols-3">
            <Card title="Emergencies"><Pairs list={speed} /></Card>
            <Card title="Costs this week"><Pairs list={money.map(([k, v]) => [k, rupees(v)] as const)} /></Card>
            <Card title="Lawyers"><Pairs list={[["With a login", d.lawyers.all], ["Not checked yet", d.lawyers.unchecked], ["Trained this week", d.lawyers.trained]]} /></Card>
          </div>
          <Card title={d.byDistrict ? "By district" : "By zone"}>
            {d.areas.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-line text-[13px] text-muted"><tr>{[d.byDistrict ? "District" : "Zone", "New calls", "Closed", "Open", ...(d.current ? ["Late"] : [])].map((h) => <th key={h} className={cx(th, "font-medium")}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-line tabular-nums">
                    {d.areas.map((a) => <tr key={a.name}><td className={cx(th, "font-semibold")}>{areaName(a.name)}</td><td className={th}>{a.calls}</td><td className={th}>{a.closed}</td><td className={th}>{a.open}</td>{d.current && <td className={cx(th, a.late > 0 && "font-semibold text-red-800")}>{a.late}</td>}</tr>)}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-sm text-muted">No cases in this week.</p>}
          </Card>
          <p className="text-[13px] text-muted">Only numbers, so it can be shared with the party&rsquo;s leaders. It is made from the cases by itself.</p>
        </div>
      )}
    </div>
  );
}

const Pairs = ({ list }: { list: (readonly [string, string | number])[] }) => (
  <dl className="divide-y divide-line text-sm">{list.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold tabular-nums">{v}</dd></div>)}</dl>
);
