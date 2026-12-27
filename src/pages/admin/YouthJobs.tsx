import { useState } from "react";
import { ExternalLink } from "lucide-react";
import Link from "@/components/Link";
import { askedJobAgent, checkJobAgent, checkYouthJob, deleteJobAgent, deleteJobFair, deleteYouthJob, endJobFair, gotYouthJob, saveJobAgent, saveJobFair, saveYouthJob, undoYouthJob, unwarnJobAgent, warnJobAgent } from "@/actions";
import { useView } from "@/lib/api";
import { states } from "@/lib/places";
import { agentAdvice, agentLists, jobChecks, jobKinds, jobMessage } from "@/lib/youth";
import type { ViewData } from "@server/views";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, DayPill, Pill } from "./legalParts";
import { CopyText } from "./reportParts";
import { Add, Cancel, Options, PlaceFields, WingNotOn, box, check, textLink, wide } from "./wingParts";
import { YOUTH, YouthHead } from "./youthParts";
import { Card, btn, cx, fmtDate, secondary } from "./ui";

/* Checked job news, job fairs, and the agents people ask about. */

const row = "mt-2 flex flex-wrap items-center gap-4";
const inline = "flex flex-wrap items-center gap-2";
const panel = "mt-4 rounded-lg border border-line p-4";
const GOV_LIST = "https://www.emigrate.gov.in";
const GovList = () => <a href={GOV_LIST} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-teal-700 underline"><ExternalLink className="size-3.5" /> emigrate.gov.in</a>;

/** The same words in Telugu and English, each with a copy button. */
function ReadyMessage({ m, note }: { m: { te: string; en: string }; note: string }) {
  return (
    <>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {([["te", "Telugu"], ["en", "English"]] as const).map(([k, label]) => (
          <div key={k} className="rounded-lg border border-line p-3">
            <p className="text-[13px] text-muted">{label}</p>
            <p lang={k} className="my-2 whitespace-pre-line break-words">{m[k]}</p>
            <CopyText text={m[k]} />
          </div>
        ))}
      </div>
      <p className="mt-2 text-[13px] text-muted">{note}</p>
    </>
  );
}

/* ---------- jobs ---------- */

type Jobs = ViewData<"admin.youthjobs">;
type Job = Jobs["jobs"][number];
type Fair = Jobs["fairs"][number];

function JobForm({ j, d, done }: { j?: Job; d: Jobs; done: () => void }) {
  const [abroad, setAbroad] = useState(j?.abroad ?? false);
  const [how, setHow] = useState("");
  return (
    <ActForm run={saveYouthJob} hidden={j ? { id: j.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="The job" hint="In English"><input name="title" required minLength={3} maxLength={120} defaultValue={j?.title} placeholder="Electrician, 5 places" className={wide} /></Field>
        <Field label="The same in Telugu" hint="Used in the Telugu message"><input name="titleTe" lang="te" maxLength={120} defaultValue={j?.titleTe} className={wide} /></Field>
        <Field label="Employer"><input name="employer" required minLength={2} maxLength={120} defaultValue={j?.employer} className={wide} /></Field>
        <Field label="Kind"><select name="kind" required defaultValue={j?.kind ?? ""} className={wide}><Options list={jobKinds} /></select></Field>
        <Field label="Pay, as the employer said it"><input name="pay" maxLength={80} defaultValue={j?.pay} placeholder="Rs. 15,000 a month" className={wide} /></Field>
        <Field label="Last day to apply"><input name="lastDay" type="date" required min={d.today} defaultValue={j && j.lastDay >= d.today ? j.lastDay : ""} className={wide} /></Field>
        <Field label="How to apply" hint="The employer's phone, or the official page"><input name="apply" required maxLength={300} defaultValue={j?.apply} className={wide} /></Field>
        <Field label="Where is the work?"><select name="abroad" value={abroad ? "yes" : "no"} onChange={(e) => setAbroad(e.target.value === "yes")} className={wide}><option value="no">In India</option><option value="yes">In another country</option></select></Field>
        {abroad && <Field label="Agent who sends people" hint="Only agents from Job agents. The job can be shared only while the agent is on the government list"><select name="agentId" required defaultValue={j?.agentId ?? ""} className={wide}><option value="" disabled>Choose</option>{d.agents.map((a) => <option key={a.id} value={a.id}>{a.name}, {a.district}{a.ok ? "" : " (look up first)"}</option>)}</select></Field>}
      </div>
      <PlaceFields p={j} constituencies={d.constituencies} mandal="none" village="none" />
      <div className="space-y-3 rounded-lg border border-gold-500 bg-gold-50 p-4">
        <p className="text-sm font-semibold">Did somebody check this job?</p>
        <select name="how" aria-label="How it was checked" value={how} onChange={(e) => setHow(e.target.value)} className={cx(wide, "md:w-1/2")}><option value="">Not yet. Keep it, do not share it</option>{Object.entries(jobChecks).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        {how && <label className={check}><input type="checkbox" name="free" required className={box} />The job is real and open, and nobody has to pay for it.</label>}
      </div>
    </ActForm>
  );
}

function JobItem({ j, d }: { j: Job; d: Jobs }) {
  const [mode, setMode] = useState<"" | "edit" | "got">("");
  const close = () => setMode("");
  const got = j.got.reduce((n, g) => n + g.n, 0);
  const over = j.stage === "over";
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{j.title}</p>
          <p className="text-[13px] text-muted">{[j.employer, j.abroad ? "Abroad" : j.constituency || j.district, jobKinds[j.kind], j.pay].filter(Boolean).join(" · ")}</p>
          {j.abroad && <p className="text-[13px] text-muted">Agent: {j.agent ?? "removed from the list"}</p>}
          <p className={cx("text-[13px]", j.stage === "check" ? "font-medium text-gold-600" : "text-muted")}>{j.check ? `${jobChecks[j.check.how]}: ${j.check.by}, ${fmtDate(j.check.at)}${j.stage === "check" ? ". Ask again: jobs close early" : ""}` : "Nobody checked it yet"}</p>
        </div>
        {got > 0 && <Pill tone="teal">{got} got it</Pill>}
        {j.stage === "ready" ? <Pill tone="teal">Can be shared</Pill> : j.stage === "check" ? <Pill tone="gold">Check first</Pill> : j.stage === "agent" ? <Pill tone="red">Look up the agent first</Pill> : <Pill tone="grey">Over</Pill>}
        {!over && <DayPill day={j.lastDay} today={d.today} />}
      </div>
      {mode === "edit" ? <div className={panel}><JobForm j={j} d={d} done={close} /></div> : mode === "got" ? (
        <div className={panel}>
          <ActForm run={gotYouthJob} hidden={{ id: j.id }} button="Save" keep onDone={close} extra={<Cancel go={close} />}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="How many got this job" hint="Only a number. Leave out a person who has their own help call"><input name="n" type="number" inputMode="numeric" required min={1} max={5000} className={wide} /></Field>
              <Field label="Day"><input name="day" type="date" required max={d.today} defaultValue={d.today} className={wide} /></Field>
            </div>
          </ActForm>
          {j.got.length > 0 && <ul className="mt-4 space-y-1 text-[13px]">{j.got.map((g) => <li key={g.id} className="flex flex-wrap items-center gap-3"><span>{fmtDay(g.day)}: <b>{g.n}</b>, written by {g.by}</span><ActForm run={undoYouthJob} hidden={{ id: j.id, got: g.id }} button="Delete" tone="link" className={inline} /></li>)}</ul>}
        </div>
      ) : (
        <div className={row}>
          {j.stage === "ready" && <details className="order-last w-full text-sm"><summary className={cx("cursor-pointer", textLink)}>Ready message</summary><ReadyMessage m={jobMessage(j, j.abroad)} note="Copy it and send it by hand. The control room sends nothing." /></details>}
          {j.canEdit && (
            <>
              {j.stage === "check" && j.check && <ActForm run={checkYouthJob} hidden={{ id: j.id }} button="I asked: still open and free" tone="secondary" className={inline} />}
              <button type="button" onClick={() => setMode("got")} className={textLink}>Somebody got it</button>
              <button type="button" onClick={() => setMode("edit")} className={textLink}>{over ? "Open it again" : j.check ? "Change" : "Change or check"}</button>
              <ActForm run={deleteYouthJob} hidden={{ id: j.id }} button="Delete" tone="link" ask={`Delete this job${got ? "? Its numbers also leave the monthly report." : " for good?"}`} className={inline} />
            </>
          )}
        </div>
      )}
    </li>
  );
}

function FairForm({ f, d, done }: { f?: Fair; d: Jobs; done: () => void }) {
  return (
    <ActForm run={saveJobFair} hidden={f ? { id: f.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Date"><input name="day" type="date" required defaultValue={f?.day} className={wide} /></Field>
        <Field label="Place"><input name="spot" maxLength={120} defaultValue={f?.spot} placeholder="Town hall" className={wide} /></Field>
        <Field label="Employers who said yes"><input name="employers" type="number" inputMode="numeric" min={0} max={999} defaultValue={f?.employers} className={wide} /></Field>
      </div>
      <PlaceFields p={f} constituencies={d.constituencies} mandal="none" village="none" />
    </ActForm>
  );
}

function FairItem({ f, d }: { f: Fair; d: Jobs }) {
  const [mode, setMode] = useState<"" | "end" | "edit">("");
  const [held, setHeld] = useState("yes");
  const close = () => setMode("");
  const number = (name: string, label: string, value?: number, needed = false) => <Field label={label}><input name={name} type="number" inputMode="numeric" required={needed} min={needed ? 1 : 0} max={99999} defaultValue={value} className={wide} /></Field>;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{f.constituency || f.district}</p>
          <p className="text-[13px] text-muted">{[fmtDay(f.day), f.spot, f.constituency && f.district, f.employers !== undefined && `${f.employers} employer${f.employers === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}</p>
          {f.status === "held" && <p className="text-[13px]">{f.came} came{f.women !== undefined && `, ${f.women} of them women`}. <b>{f.got ?? 0} got a job.</b></p>}
        </div>
        {f.status === "held" ? <Pill tone="teal">Held</Pill> : f.status === "missed" ? <Pill tone="grey">Not held</Pill> : f.day < d.today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={f.day} today={d.today} />}
      </div>
      {mode === "" ? d.canEdit && (
        <div className={row}>
          {f.day <= d.today && <button type="button" onClick={() => { setHeld(f.status === "missed" ? "no" : "yes"); setMode("end"); }} className={cx(btn, secondary)}>{f.status === "planned" ? "Write what happened" : "Correct what happened"}</button>}
          <button type="button" onClick={() => setMode("edit")} className={textLink}>Change the date or place</button>
          <ActForm run={deleteJobFair} hidden={{ id: f.id }} button="Delete" tone="link" ask="Delete this job fair for good?" className={inline} />
        </div>
      ) : (
        <div className={panel}>
          {mode === "edit" ? <FairForm f={f} d={d} done={close} /> : (
            <ActForm run={endJobFair} hidden={{ id: f.id }} button="Save" keep onDone={close} extra={<Cancel go={close} />}>
              <div className="grid gap-3 sm:grid-cols-4">
                <Field label="Was it held?"><select name="held" value={held} onChange={(e) => setHeld(e.target.value)} className={wide}><option value="yes">Yes</option><option value="no">No</option></select></Field>
                {held === "yes" && <>{number("came", "How many came", f.came, true)}{number("women", "How many were women", f.women)}{number("got", "How many got a job", f.got)}</>}
              </div>
            </ActForm>
          )}
        </div>
      )}
    </li>
  );
}

type JobShow = "ready" | "check" | "over";
const jobShow: Record<JobShow, string> = { ready: "Can be shared", check: "To check", over: "Over" };

export function YouthJobs() {
  const d = useView("admin.youthjobs");
  const [adding, setAdding] = useState<"" | "job" | "fair">("");
  const [show, setShow] = useState<JobShow | "">("");
  const fits = (j: Job, k: JobShow | "") => (k ? (j.stage === "agent" ? "check" : j.stage) === k : j.stage !== "over");
  const list = d.jobs.filter((j) => fits(j, show));
  const close = () => setAdding("");
  return (
    <div className="pb-8">
      <YouthHead title="Jobs" sub="Only a job that somebody checked can be shared. Nobody pays, and we never promise a job." actions={d.canEdit && !adding && <><button type="button" onClick={() => setAdding("fair")} className={cx(btn, secondary)}>Add a job fair</button><Add go={() => setAdding("job")}>Add a job</Add></>} />
      {!d.on ? <WingNotOn /> : (
        <div className="space-y-6">
          {adding === "job" && <Card title="New job"><JobForm d={d} done={close} /></Card>}
          {adding === "fair" && <Card title="New job fair"><FairForm d={d} done={close} /></Card>}
          <Card title={`Job news (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(jobShow) as JobShow[]).map((k) => ({ key: k, label: jobShow[k], count: d.jobs.filter((j) => fits(j, k)).length }))} />}>
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((j) => <JobItem key={j.id} j={j} d={d} />)}</ul> : <p className="text-sm text-muted">{d.jobs.length ? "No jobs here." : "No jobs yet. Add the first one, then call the employer to check it."}</p>}
          </Card>
          <Card title={`Job fairs (${d.fairs.length})`}>
            {d.fairs.length ? <ul className="-my-4 divide-y divide-line">{d.fairs.map((f) => <FairItem key={f.id} f={f} d={d} />)}</ul> : <p className="text-sm text-muted">No job fairs yet. The plan is one in each district every 3 months.</p>}
          </Card>
          <p className="text-[13px] text-muted">A lawyer should confirm that sharing job news does not make the party a placement agency.</p>
        </div>
      )}
    </div>
  );
}

/* ---------- job agents ---------- */

type Agents = ViewData<"admin.youthagents">;
type Agent = Agents["agents"][number];

function AgentForm({ a, done }: { a?: Agent; done: () => void }) {
  const { me: u } = useView("admin.panel");
  const [state, setState] = useState<string>(u.scopeState ?? a?.state ?? "");
  const [abroad, setAbroad] = useState(a?.abroad ?? true);
  return (
    <ActForm run={saveJobAgent} hidden={a ? { id: a.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Name of the agent or office"><input name="name" required minLength={3} maxLength={120} defaultValue={a?.name} autoComplete="off" className={wide} /></Field>
        <Field label="Jobs where?"><select name="abroad" value={abroad ? "yes" : "no"} onChange={(e) => setAbroad(e.target.value === "yes")} className={wide}><option value="yes">In other countries</option><option value="no">Only in India</option></select></Field>
        {!u.scopeState && <Field label="State"><select name="state" required value={state} onChange={(e) => setState(e.target.value)} className={wide}><option value="" disabled>Choose</option>{(["AP", "TG"] as const).map((k) => <option key={k} value={k}>{states[k].en}</option>)}</select></Field>}
        <Field label="District of the office"><select name="district" required disabled={!state} defaultValue={a?.district ?? u.scopeDistrict ?? ""} key={state} className={wide}><option value="" disabled>Choose</option>{state && states[state as "AP" | "TG"].districts.map((x) => <option key={x}>{x}</option>)}</select></Field>
        {abroad && <Field label="Registration number, if the agent showed one"><input name="regNo" maxLength={60} defaultValue={a?.regNo} autoComplete="off" className={wide} /></Field>}
      </div>
    </ActForm>
  );
}

function AgentItem({ a, d }: { a: Agent; d: Agents }) {
  const [mode, setMode] = useState<"" | "check" | "warn" | "edit">("");
  const [listed, setListed] = useState("");
  const close = () => setMode("");
  const hidden = { id: a.id };
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{a.name}</p>
          <p className="text-[13px] text-muted">{[a.district, states[a.state].en, a.abroad ? "Jobs abroad" : "Jobs in India", a.regNo && `Registration ${a.regNo}`].filter(Boolean).join(" · ")}</p>
          <p className="text-[13px] text-muted">{a.asked === 1 ? "1 person asked" : `${a.asked} people asked`}{a.askedLast && `, last on ${fmtDay(a.askedLast)}`}{a.abroad && a.checkedAt && `. List looked up by ${a.checkedBy}, ${fmtDate(a.checkedAt)}`}</p>
        </div>
        {a.abroad ? <Pill tone={a.listed === "no" ? "red" : a.listed === "yes" && !a.toCheck ? "teal" : "gold"}>{a.listed === "yes" && a.toCheck ? "Look up again" : agentLists[a.listed]}</Pill> : <Pill tone="grey">No government list for jobs in India</Pill>}
        {a.warnings.length > 0 && <Pill tone="red">{a.warnings.length === 1 ? "Warning" : `${a.warnings.length} warnings`}</Pill>}
      </div>
      {a.warnings.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {a.warnings.map((w) => <li key={w.id} className="flex flex-wrap items-center gap-x-3 border-l-2 border-red-200 pl-3 text-sm"><span>{w.text} <span className="text-[13px] text-muted">({w.by}, {fmtDate(w.at)})</span></span>{d.canRemove && <ActForm run={unwarnJobAgent} hidden={{ ...hidden, warning: w.id }} button="Remove" tone="link" ask="Remove this warning?" className={inline} />}</li>)}
        </ul>
      )}
      {mode === "" ? (
        <div className={row}>
          <ActForm run={askedJobAgent} hidden={hidden} button="Somebody asked" tone="secondary" className={inline} />
          {d.canCheck && (
            <>
              {a.abroad && <button type="button" onClick={() => { setListed(""); setMode("check"); }} className={a.toCheck ? cx(btn, secondary) : textLink}>Look up on the list</button>}
              <button type="button" onClick={() => setMode("warn")} className={textLink}>Add a warning</button>
              <button type="button" onClick={() => setMode("edit")} className={textLink}>Change</button>
            </>
          )}
          {d.canRemove && <ActForm run={deleteJobAgent} hidden={hidden} button="Delete" tone="link" ask={`Delete ${a.name} and its warnings for good?`} className={inline} />}
        </div>
      ) : (
        <div className={panel}>
          {mode === "edit" ? <AgentForm a={a} done={close} /> : mode === "warn" ? (
            <ActForm run={warnJobAgent} hidden={hidden} button="Save the warning" keep onDone={close} extra={<Cancel go={close} />}>
              <Field label="What happened" hint="Only facts: what was asked, how much, and when. Not the names of the people who were cheated"><textarea name="text" required minLength={5} maxLength={500} rows={2} className={wide} /></Field>
            </ActForm>
          ) : (
            <ActForm run={checkJobAgent} hidden={hidden} button="Save" keep onDone={close} extra={<Cancel go={close} />}>
              <p className="text-sm">Open <GovList />, choose &ldquo;List of active RA&rdquo;, and look for the name and the number.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="What the list says"><select name="listed" required value={listed} onChange={(e) => setListed(e.target.value)} className={wide}><Options list={{ yes: agentLists.yes, no: agentLists.no }} /></select></Field>
                {listed === "yes" && <Field label="Registration number from the list"><input name="regNo" required maxLength={60} defaultValue={a.regNo} className={wide} /></Field>}
              </div>
            </ActForm>
          )}
        </div>
      )}
    </li>
  );
}

type AgentShow = "danger" | "check";
export function YouthAgents() {
  const d = useView("admin.youthagents");
  const [adding, setAdding] = useState(false);
  const [show, setShow] = useState<AgentShow | "">("");
  const fits = (a: Agent, k: AgentShow | "") => !k || (k === "danger" ? a.danger : a.toCheck);
  const list = d.agents.filter((a) => fits(a, show));
  return (
    <div className="pb-8">
      <YouthHead title="Job agents" sub="Agents that people ask about: is the agent on the government list, and is there a warning?" actions={d.on && !adding && <Add go={() => setAdding(true)}>Add an agent</Add>} />
      {!d.on ? <WingNotOn /> : (
        <div className="space-y-6">
          {adding && <Card title="New agent"><AgentForm done={() => setAdding(false)} /></Card>}
          <Card title="Before somebody pays for a job abroad">
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              <li>Only an agent registered with the Foreign Ministry may send people. The list is on <GovList />.</li>
              <li>A registered agent may take <a href="https://pib.gov.in/PressReleasePage.aspx?PRID=1985025" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">at most Rs. 30,000 + GST</a>, and must give a receipt.</li>
              <li>Never call an agent a cheat in public. Share only the general advice below, or the government list.</li>
            </ul>
            <details className="mt-3 text-sm"><summary className={cx("cursor-pointer", textLink)}>Ready message with general advice</summary><ReadyMessage m={agentAdvice} note="It names no agent. The Telugu words are a draft: ask a native reader before the first use." /></details>
          </Card>
          <Card title={`Agents (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={[{ key: "danger", label: "Stay away", count: d.agents.filter((a) => a.danger).length }, { key: "check", label: "To look up", count: d.agents.filter((a) => a.toCheck).length }]} />}>
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((a) => <AgentItem key={a.id} a={a} d={d} />)}</ul> : <p className="text-sm text-muted">{d.agents.length ? "None here." : "No agents yet. Add one when somebody asks about it."}</p>}
          </Card>
          <p className="text-[13px] text-muted">If somebody already lost money, write a <Link href={`${YOUTH}/new`} className="font-semibold text-teal-700 underline">help call</Link>.</p>
        </div>
      )}
    </div>
  );
}
