import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import Link from "@/components/Link";
import {
  addWorkerCase, addWorkerFile, addWorkerLine, answerWorkerCase, closeWorkerCase, editWorkerCase, eraseWorker, giveWorkerCase, joinWorkerCase, leaveWorkerCase, markAccidentStep, removeWorkerFile, reopenWorkerCase, setAccident, setAccidentPapers, unmarkAccidentStep,
} from "@/actions";
import { useView } from "@/lib/api";
import { dayIST } from "@/lib/legal";
import { states } from "@/lib/places";
import {
  accidentPapers, accidentSteps, esiKinds, hurtKinds, paperName, paperStates, workerCallTypes, workerCallers, workerTypes, workersPaused, type Accident, type AccidentPaper, type WorkerCaller, type WorkerCase as Case, type WorkerType,
} from "@/lib/workers";
import { answerKinds, stepOf, steps, wingOpen, wingStatus } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, Pill, useNow } from "./legalParts";
import { AgreeBox, AnswerCards, Cancel, DiaryCard, FilesCard, ForgetCard, GiveCard, Line, NEVER, NextDateCard, Options, PeopleCard, PlaceFields, Steps, box, check, placeOf, textLink, wide } from "./wingParts";
import { OtherWingCard } from "./wingPassParts";
import { OfficialHelp, WORKERS, WorkersHead, WorkersNotOn, stateNames } from "./workersParts";
import { Badge, Card, btn, cx, fmtDate, secondary } from "./ui";

type Data = ViewData<"admin.workerscase">;

const titles: Partial<Record<WorkerType, string>> = { accident: "Fall at a building site", pay: "Six loaders not paid for two months", removal: "Shop worker sent home without pay", papers: "PF not paid in for a year", gig: "Rider's account stopped without a reason", card: "Building worker card came back" };
const Words = ({ c, type }: { c?: Pick<Case, "title" | "summary" | "employer">; type: WorkerType }) => (
  <>
    <Field label="The problem, in a few words" hint="Without names, because it shows in lists"><input name="title" required minLength={3} maxLength={120} defaultValue={c?.title} placeholder={titles[type]} className={wide} /></Field>
    <Field label="Employer, contractor or app, if known" hint="Shown only on the page of this record, never in a list"><input name="employer" maxLength={160} defaultValue={c?.employer} autoComplete="off" className={cx(wide, "md:w-1/2")} /></Field>
    <Field label="Short details" hint={`${type === "pay" ? "Days worked and the amount due. " : ""}${NEVER} For anybody below 18, do not write the name.`}><textarea name="summary" rows={3} maxLength={2000} defaultValue={c?.summary} className={wide} /></Field>
  </>
);

/** Whose name is kept, the line that is read to them, and the name and number. */
function PersonFields() {
  const [who, setWho] = useState<WorkerCaller | "">("");
  return (
    <>
      <fieldset>
        <legend className="text-sm font-semibold">Whose name do we write? Ask the age first.</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["self", "family"] as const).map((k) => (
            <label key={k} className={cx("flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium", who === k ? "border-teal-700 bg-teal-50" : "border-line bg-white")}>
              <input type="radio" name="who" value={k} required checked={who === k} onChange={() => setWho(k)} className="accent-teal-700" />{workerCallers[k]}
            </label>
          ))}
        </div>
        {who === "family" && <p className="mt-2 rounded-md bg-gold-50 px-4 py-3 text-sm">Write only the name and number of the family member who calls, and nothing that names the worker.</p>}
      </fieldset>
      <AgreeBox adult="The person whose name I write is 18 or older." />
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={who === "family" ? "Name of the family member" : "Name"}><input name="name" required maxLength={100} autoComplete="off" className={wide} /></Field>
        <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} autoComplete="off" className={wide} /></Field>
      </div>
    </>
  );
}

const AccidentFields = ({ a, today }: { a?: Accident; today: string }) => (
  <div className="grid gap-3 md:grid-cols-3">
    <Field label="What happened"><select name="hurt" required defaultValue={a?.day ? a.hurt : ""} className={wide}><Options list={hurtKinds} /></select></Field>
    <Field label="Day of the accident, or of the death" hint="The 2 years for the claim count from it"><input name="accidentDay" type="date" required max={today} defaultValue={a?.day} className={wide} /></Field>
    <Field label="Does the worker have ESI?" hint="Then ESI pays, not the employer"><select name="esi" required defaultValue={a?.esi ?? ""} className={wide}><Options list={esiKinds} /></select></Field>
  </div>
);

export function WorkerNew() {
  const now = useNow();
  const d = useView("admin.workersdesk");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [type, setType] = useState<WorkerType | "">(params.get("type") === "accident" ? "accident" : "");
  const stop = d.states.filter((x) => x.election).map((x) => x.state);
  const accident = type === "accident";
  // Workers of one employer with the same problem share one record. An accident is one record for each worker.
  const same = type && !accident ? d.cases.filter((c) => c.status !== "closed" && c.type === type).slice(0, 8) : [];
  return (
    <div className="pb-8">
      <WorkersHead title={accident ? "New accident" : "New help call"} sub="Write it down while the person is on the phone." actions={<Link href={WORKERS} className={cx(btn, secondary)}>Back to Today</Link>} />
      {!d.on ? <WorkersNotOn /> : !d.canAdd ? <Card><p className="text-sm">Only the wing writes down new calls.</p></Card> : (
        <Card className="max-w-4xl">
          <ActForm run={addWorkerCase} button={accident ? "Save the accident" : "Save the call"} keep onDone={(r) => navigate(r.id ? `${WORKERS}/problems/${r.id}` : WORKERS)} className="space-y-5">
            <Field label="What is it about?" hint="Pay of farm workers goes to the Farmers' Wing. Pension, ration, roads and water go to the Grievance desk.">
              <select name="type" required value={type} onChange={(e) => setType(e.target.value as WorkerType)} className={cx(wide, "md:w-1/2")}>
                <option value="" disabled>Choose</option>
                <option value="accident">{workerTypes.accident}</option>
                <optgroup label="Help calls">{workerCallTypes.map((k) => <option key={k} value={k}>{workerTypes[k]}</option>)}</optgroup>
              </select>
            </Field>
            {type !== "" && workersPaused.includes(type) && stop.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm">Election time is on in {stateNames(stop)}. No names are taken there for worker cards. Tell the person to go to the labour office.</p>}
            {type !== "" && (
              <>
                <OfficialHelp type={type} />
                {accident && (
                  <>
                    <label className={check}><input type="checkbox" name="first" className={box} />108 was called, or is not needed any more, and the family knows.</label>
                    <AccidentFields today={dayIST(now)} />
                  </>
                )}
                {same.length > 0 && (
                  <div className="rounded-md bg-gold-50 px-4 py-3 text-sm">
                    <p><b>These records are about the same kind of problem.</b> If it is the same employer, add the worker there and do not start a new record.</p>
                    <ul className="mt-1">{same.map((c) => <li key={c.id}><Link href={`${WORKERS}/problems/${c.id}`} className="font-semibold text-teal-700 underline">{c.caseNo} · {c.title}, {placeOf(c)}</Link></li>)}</ul>
                  </div>
                )}
                <PersonFields />
                <PlaceFields constituencies={d.constituencies} mandal="known" />
                <Words type={type} />
              </>
            )}
          </ActForm>
        </Card>
      )}
    </div>
  );
}

/** The other workers with the same problem, such as those of one employer. */
function SameProblemCard({ d }: { d: Data }) {
  const { c, manage } = d;
  const [add, setAdd] = useState(false);
  const open = wingOpen(c);
  if (c.erasedAt || (!open && !c.others.length)) return null;
  return (
    <Card title={`Others with the same problem (${c.others.length})`} actions={open && !add && <button type="button" onClick={() => setAdd(true)} className={textLink}>Add one more</button>}>
      {c.others.length > 0 && (
        <ul className="-mt-2 mb-3">
          {c.others.map((o) => (
            <li key={o.id} className="flex flex-wrap items-end gap-x-4 border-b border-line last:border-0">
              <div className="min-w-0 flex-1 [&>div]:border-0"><Line label={o.who === "family" ? "Family member" : "Worker"} name={o.name} mobile={o.mobile} note={`Agreed on ${fmtDate(o.agreedAt)}, written down by ${o.by}`} /></div>
              {manage && <ActForm run={leaveWorkerCase} hidden={{ id: c.id, other: o.id }} button="Remove" tone="link" ask={`Remove ${o.name} and the number for good?`} className="pb-3" />}
            </li>
          ))}
        </ul>
      )}
      {add && open ? (
        <ActForm run={joinWorkerCase} hidden={{ id: c.id }} button="Add to this record" keep onDone={() => setAdd(false)} className="space-y-4" extra={<Cancel go={() => setAdd(false)} />}><PersonFields /></ActForm>
      ) : c.others.length === 0 && <p className="text-sm text-muted">When another worker of the same employer calls about this, add them here. One answer then serves all of them.</p>}
    </Card>
  );
}

/* ---------- accidents ---------- */

const marked = (m: { at: string; by: string }) => `${fmtDate(m.at)}, ${m.by}`;

/** The five times of the wing's chart, each marked by the person who did it. */
function AccidentCard({ d, today }: { d: Data; today: string }) {
  const { c, accident } = d;
  const [mode, setMode] = useState<"" | "papers" | "details">("");
  const a = c.accident;
  if (!a || !accident) return null;
  const close = () => setMode("");
  const may = d.full && wingOpen(c);
  const { days, missing } = accident;
  const s = a.steps;
  const rows = [
    { k: "first", help: "Call 108. Tell the family. Keep the place as it is until the police saw it.", done: s.first, due: "" },
    { k: "visit", help: "One person goes to the family or the hospital, and stays the one they call.", done: s.visit, due: days.visit },
    { k: "papers", help: "The family keeps every original. We only look.", done: undefined, due: days.papers },
    { k: "claim", help: a.esi === "yes" ? "Through ESI, because the worker has it." : "To the labour office. A lawyer reads it first.", done: s.claim, due: days.claim },
  ] as const;
  const mark = (step: string, button: string, extra: Record<string, string> = {}, ask?: string) => <ActForm run={markAccidentStep} hidden={{ id: c.id, step, ...extra }} button={button} tone={extra.no ? "link" : "secondary"} ask={ask} className="flex items-center" />;
  return (
    <Card title="After the accident" actions={may && mode !== "details" && <button type="button" onClick={() => setMode("details")} className={textLink}>{a.day ? "Correct" : "Write what happened"}</button>}>
      {mode === "details" ? (
        <ActForm run={setAccident} hidden={{ id: c.id }} button="Save" keep onDone={close} className="mb-4 space-y-3 border-b border-line pb-4" extra={<Cancel go={close} />}><AccidentFields a={a} today={today} /></ActForm>
      ) : (
        <dl className="mb-4 grid gap-4 border-b border-line pb-4 text-sm sm:grid-cols-3">
          <div><dt className="text-muted">What happened</dt><dd className="font-semibold">{a.day ? `${hurtKinds[a.hurt]}, ${fmtDay(a.day)}` : "Day not written yet"}</dd></div>
          <div><dt className="text-muted">ESI</dt><dd className="font-semibold">{esiKinds[a.esi]}</dd></div>
          <div><dt className="text-muted">Last day for a claim, by the law</dt><dd className="font-semibold">{days.last ? fmtDay(days.last) : "Write the day first"}</dd></div>
        </dl>
      )}
      <ol className="-mb-3 divide-y divide-line">
        {rows.map(({ k, help, done, due }, i) => {
          const papers = k === "papers";
          const ok = papers ? !missing.length : !!done;
          return (
            <li key={k} className="py-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-52 flex-1">
                  <p className="text-sm font-semibold">{i + 1}. {accidentSteps[k]}: {{ first: "help and the family", visit: "meet the family", papers: "collect the papers", claim: "send the claim" }[k]}</p>
                  <p className="text-[13px] text-muted">{done ? `${done.no ? "The family does not want a claim" : "Done"}, ${marked(done)}` : papers && !ok ? `Missing: ${missing.map(paperName).join(", ")}` : help}</p>
                </div>
                {ok ? <Pill tone={done?.no ? "grey" : "teal"}>{done?.no ? "Their wish" : papers ? "All there" : "Done"}</Pill> : due && wingOpen(c) && <span className={cx("text-[13px]", due < today ? "font-semibold text-red-800" : "text-muted")}>by {fmtDay(due)}</span>}
                {may && done && <ActForm run={unmarkAccidentStep} hidden={{ id: c.id, step: k }} button="Take back" tone="link" ask="Was this marked by mistake?" className="flex items-center" />}
                {may && !done && !papers && (k !== "claim" || (s.visit && a.day)) && mark(k, k === "claim" ? "Claim was sent" : "Mark as done")}
                {may && k === "claim" && !done && s.visit && a.day && mark("claim", "They do not want one", { no: "yes" }, "Did the family say that they do not want to send a claim?")}
                {may && papers && mode !== "papers" && <button type="button" onClick={() => setMode("papers")} className={ok ? textLink : cx(btn, secondary)}>{ok ? "Change" : "Mark the papers"}</button>}
              </div>
              {papers && mode === "papers" && (
                <ActForm run={setAccidentPapers} hidden={{ id: c.id }} button="Save" keep onDone={close} className="mt-3 space-y-3 rounded-lg border border-line p-4" extra={<Cancel go={close} />}>
                  <div className="grid gap-3 sm:grid-cols-2">{(Object.keys(accidentPapers) as AccidentPaper[]).map((x) => <Field key={x} label={accidentPapers[x]}><select name={x} defaultValue={a.papers[x] ?? "no"} className={wide}>{Object.entries(paperStates).map(([y, v]) => <option key={y} value={y}>{v}</option>)}</select></Field>)}</div>
                </ActForm>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** One problem, from the call to the answer. What is shown depends on the person: see workersAccess in src/lib/workers.ts. */
export function WorkerCase() {
  const { id } = useParams();
  const now = useNow();
  const d = useView("admin.workerscase", { id });
  const { c, manage, accident } = d;
  const [edit, setEdit] = useState(false);
  const open = wingOpen(c);
  const today = dayIST(now);
  const all = 1 + c.others.length;
  const wait = accident && !c.accident?.steps.claim;
  return (
    <div className="pb-8">
      <WorkersHead eyebrow={c.caseNo} title={c.title} sub={[workerTypes[c.type], placeOf(c), c.constituency && `${c.constituency} constituency`, states[c.state].en].filter(Boolean).join(" · ")} actions={<><Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} /><Link href={`${WORKERS}/${accident ? "accidents" : "calls"}`} className={cx(btn, secondary)}>Back to the list</Link></>} />
      <Steps list={accident ? [...Object.values(accidentSteps), "Until it is settled"].map((label) => ({ label })) : steps.map((label) => ({ label }))} at={accident ? (open ? accident.at : 5) : stepOf({ status: c.status, answered: !!c.answer })} />
      <div className="mb-6 flex flex-wrap items-center gap-2 empty:hidden">
        {all > 1 && <Pill tone="teal">{all} workers</Pill>}
        {!c.erasedAt && <Pill tone={c.who === "ask" ? "gold" : "grey"}>{workerCallers[c.who]}</Pill>}
        {d.waits && <Pill tone={d.waits.late ? "red" : "gold"}>{d.waits.text}</Pill>}
      </div>
      {open && !c.answer && <div className="mb-6"><OfficialHelp type={c.type} /></div>}
      {c.who === "ask" && open && <p className="mb-6 rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Ask the age first.</b> This came from the Grievance desk or another wing. If the person is below 18, speak to a parent. {manage ? "Then choose Correct in Details." : "Then ask your district or state head to correct the record."}</p>}

      <div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          <AccidentCard d={d} today={today} />
          <Card title="Details" actions={manage && open && !edit && <button type="button" onClick={() => setEdit(true)} className={textLink}>Correct</button>}>
            {edit && open ? (
              <ActForm run={editWorkerCase} hidden={{ id: c.id }} button="Save" keep className="space-y-4" onDone={() => setEdit(false)} extra={<Cancel go={() => setEdit(false)} />}>
                <Field label="Whose name is written here"><select name="who" required defaultValue={c.who} className={wide}>{Object.entries(workerCallers).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <PlaceFields p={c} constituencies={d.constituencies} mandal="known" />
                <Words c={c} type={c.type} />
              </ActForm>
            ) : (
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div className="sm:col-span-2"><dt className="text-muted">Short details</dt><dd className="whitespace-pre-line">{c.summary || "None"}</dd></div>
                {c.employer && <div><dt className="text-muted">Employer, contractor or app</dt><dd className="font-semibold">{c.employer}</dd></div>}
                <div><dt className="text-muted">Written down by</dt><dd className="font-semibold">{c.createdBy}, {fmtDate(c.createdAt)}</dd></div>
                {c.ticketNo && <div><dt className="text-muted">Ticket of the Grievance desk</dt><dd className="font-semibold">{c.ticketNo}</dd></div>}
                {c.answer && <div className="sm:col-span-2"><dt className="text-muted">Answer: {answerKinds[c.answer.kind]}</dt><dd className="whitespace-pre-line font-semibold">{c.answer.text || "Removed"}</dd></div>}
              </dl>
            )}
          </Card>
          {!accident && <SameProblemCard d={d} />}
          <DiaryCard d={d} run={addWorkerLine} placeholder={accident ? "Call the family" : "Go to the labour office with them"} />
          <FilesCard d={d} path="/api/admin/workers-files" add={addWorkerFile} remove={removeWorkerFile} placeholder={accident ? "Hospital paper" : "Pay slip"} />
        </div>

        <div className="min-w-0 space-y-6">
          <NextDateCard c={c} today={today} />
          <PeopleCard d={d} who={c.who === "family" ? "Family member" : "Worker"} />
          <GiveCard d={d} run={giveWorkerCase} today={today} hint={accident ? "One named person who stays with the family until it is settled" : "For example the constituency's coordinator or the mandal leader"} />
          {wait && open && c.answer && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm">Before you close: mark on the left that the claim is sent, or that the family does not want one.</p>}
          <AnswerCards d={d} answer={answerWorkerCase} close={closeWorkerCase} reopen={reopenWorkerCase} said={accident ? "What ESI, the labour office or the court decided" : "What the employer, the labour office or the company said"} isPrivate={false} told={all > 1 ? `I told all ${all} of them` : accident ? "I told the family" : undefined} />
          <OtherWingCard from="workers" c={c} to={d.passTo} list={`${WORKERS}/${accident ? "accidents" : "calls"}`} />
          <ForgetCard d={d} run={eraseWorker} what={`${all > 1 ? "names and numbers of all " + all : "name, number"}, words, employer, diary${accident ? ", steps" : ""} and files`} />
        </div>
      </div>
    </div>
  );
}
