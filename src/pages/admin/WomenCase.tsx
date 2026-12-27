import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { EyeOff, Lock } from "lucide-react";
import Link from "@/components/Link";
import {
  addWomenCase, addWomenFile, addWomenLine, answerWomenCase, closeWomenCase, editWomenCase, eraseWoman, giveWomenCase, joinWomenCase, leaveWomenCase, markCareStep, removeWomenFile, reopenWomenCase, setWomenCall, setWomenSafe, unmarkCareStep,
} from "@/actions";
import { useView } from "@/lib/api";
import { dayIST, localIST } from "@/lib/legal";
import { states } from "@/lib/places";
import { roleLabels } from "@/lib/roles";
import { careOrder, careSteps, isWomenPrivate, safeNow, womenCallTypes, womenCallers, womenPaused, womenPrivateTypes, womenTypes, type CareStep, type WomenCaller, type WomenCase as Case, type WomenType } from "@/lib/women";
import { answerKinds, stepOf, steps, wingOpen, wingStatus } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, Pill, useNow } from "./legalParts";
import { AgreeBox, AnswerCards, Cancel, DiaryCard, FilesCard, ForgetCard, GiveCard, Line, NEVER, NextDateCard, Options, PeopleCard, PlaceFields, Steps, placeOf, textLink, wide } from "./wingParts";
import { OtherWingCard } from "./wingPassParts";
import { OfficialHelp, Tel, WOMEN, WomenHead, WomenNotOn, stateNames } from "./womenParts";
import { Badge, Card, btn, cx, fmtDate, secondary } from "./ui";

type Data = ViewData<"admin.womencase">;

const Words = ({ c, type }: { c?: Pick<Case, "title" | "summary">; type: WomenType }) => (
  <>
    {!isWomenPrivate({ type }) && <Field label="The problem, in a few words" hint="Without names, because it shows in lists"><input name="title" required minLength={3} maxLength={120} defaultValue={c?.title} placeholder={type === "groups" ? "The bank stopped the group's loan" : ""} className={wide} /></Field>}
    <Field label="Short details" hint={`${NEVER} For a girl below 18, do not write her name.`}><textarea name="summary" rows={3} maxLength={2000} defaultValue={c?.summary} className={wide} /></Field>
  </>
);

const CallFields = ({ c }: { c?: Case["care"] }) => (
  <div className="grid gap-3 md:grid-cols-2">
    <Field label="When is it safe to phone her?"><input name="callWhen" maxLength={160} defaultValue={c?.callWhen} placeholder="Only between 11 am and 1 pm" className={wide} /></Field>
    <Field label="What to say if somebody else picks up"><input name="callSay" maxLength={200} defaultValue={c?.callSay} placeholder="Say only your first name. Do not say the party or the wing" className={wide} /></Field>
  </div>
);

const Choices = ({ name, list, value, onChange }: { name: string; list: [string, string][]; value: string; onChange: (v: string) => void }) => (
  <div className="mt-2 flex flex-wrap gap-2">
    {list.map(([k, label]) => (
      <label key={k} className={cx("flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium", value === k ? "border-teal-700 bg-teal-50" : "border-line bg-white")}>
        <input type="radio" name={name} value={k} required checked={value === k} onChange={() => onChange(k)} className="accent-teal-700" />{label}
      </label>
    ))}
  </div>
);

/** Who the person is, the line that is read to her, and the name and number. A private record is never about a girl. */
function PersonFields({ closed, onChild }: { closed?: boolean; onChild?: (child: boolean) => void }) {
  const [who, setWho] = useState<WomenCaller | "">("");
  const set = (v: string) => { setWho(v as WomenCaller); onChild?.(v === "parent"); };
  const child = closed && who === "parent";
  return (
    <>
      <fieldset>
        <legend className="text-sm font-semibold">{closed ? "How old is she? Ask first." : "Whose name do we write? Ask the age first."}</legend>
        <Choices name="who" list={closed ? [["self", "18 or older"], ["parent", "Below 18"]] : [["self", womenCallers.self], ["parent", womenCallers.parent]]} value={who} onChange={set} />
        {!closed && who === "parent" && <p className="mt-2 rounded-md bg-gold-50 px-4 py-3 text-sm">Speak to the parent. Write only the parent&rsquo;s name and number, and nothing that names the girl.</p>}
      </fieldset>
      {child ? (
        <div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-900"><p className="font-bold">Stop here. Nothing is written for a girl below 18.</p><p className="mt-1">Call the police on <Tel n="112" /> or the child helpline <Tel n="1098" /> now, while the caller waits. Do not check the story first, and do not go to the family.</p></div>
      ) : (
        <>
          <AgreeBox adult="The person whose name I write is 18 or older." />
          <div className="grid gap-3 md:grid-cols-2">
            <Field label={who === "parent" ? "Parent's name" : "Her name"}><input name="name" required maxLength={100} autoComplete="off" className={wide} /></Field>
            <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} autoComplete="off" className={wide} /></Field>
          </div>
        </>
      )}
    </>
  );
}

export function WomenNew() {
  const d = useView("admin.womendesk");
  const { me: u } = useView("admin.panel");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const safetyOnly = u.role === "women_safety";
  const onlyPrivate = safetyOnly || params.get("type") === "private";
  const [type, setType] = useState<WomenType | "">("");
  const [safe, setSafe] = useState("");
  const [child, setChild] = useState(false);
  const [saved, setSaved] = useState(false);
  const stop = d.states.filter((x) => x.election).map((x) => x.state);
  const closed = type !== "" && isWomenPrivate({ type });
  const noSafety = d.states.every((x) => !x.safety);
  // Women with the same problem share one record.
  const same = type && !closed ? d.cases.filter((c) => !c.closed && c.status !== "closed" && c.type === type).slice(0, 8) : [];
  const again = () => { setSaved(false); setType(""); setSafe(""); setChild(false); };
  return (
    <div className="pb-8">
      <WomenHead title={closed ? "New private record" : "New help call"} sub="Write it down while she is on the phone." actions={<Link href={WOMEN} className={cx(btn, secondary)}>Back to Today</Link>} />
      {!d.on ? <WomenNotOn /> : !d.canAdd ? <Card><p className="text-sm">Only the wing writes down new calls.</p></Card> : saved ? (
        <Card className="max-w-3xl"><p className="text-sm font-semibold">Saved. The Safety in-charge will call her back today.</p><p className="mt-1 text-sm text-muted">The record is closed now, also for you. Phone the Safety in-charge too: the control room cannot ring anyone.</p><button type="button" onClick={again} className={cx(btn, secondary, "mt-4")}>Write down another call</button></Card>
      ) : (
        <Card className="max-w-4xl">
          <Field label="What is it about?" hint={onlyPrivate ? "The record will be closed: only the Safety in-charges of the area, the Wing President and the Founder can open it." : "Pension, ration, roads and water go to the Grievance desk: ask her to use Report a problem on the website."}>
            <select required value={type} onChange={(e) => { setType(e.target.value as WomenType); setSafe(""); setChild(false); }} className={cx(wide, "md:w-1/2")}>
              <option value="" disabled>Choose</option>
              {!onlyPrivate && <optgroup label="Help calls">{womenCallTypes.map((k) => <option key={k} value={k}>{womenTypes[k]}</option>)}</optgroup>}
              <optgroup label="Private help (closed record)">{womenPrivateTypes.map((k) => <option key={k} value={k}>{womenTypes[k]}</option>)}</optgroup>
            </select>
          </Field>
          {type !== "" && womenPaused.includes(type) && stop.length > 0 && <p className="mt-5 rounded-md bg-gold-50 px-4 py-3 text-sm">Election time is on in {stateNames(stop)}. No names are taken there for this problem. Tell her which office to go to.</p>}
          {closed && <div className="mt-5"><OfficialHelp type={type} /></div>}
          {closed && noSafety ? (
            <p className="mt-5 rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Private help is not open yet.</b> No trained Safety in-charge has a login, so no name is written down. Give her the numbers above, and stay on the phone until she has them.</p>
          ) : type !== "" && (
            <ActForm key={closed ? type : "open"} run={addWomenCase} hidden={{ type }} button={closed ? "Save the private record" : "Save the call"} keep onDone={(r) => (r.id ? navigate(`${WOMEN}/problems/${r.id}`) : setSaved(true))} className={cx("mt-5 space-y-5", child && "[&_button]:hidden")}>
              {closed && (
                <fieldset>
                  <legend className="text-sm font-semibold">Is she safe now? Always ask this first.</legend>
                  <Choices name="safe" list={Object.entries(safeNow)} value={safe} onChange={setSafe} />
                  {safe === "no" && <p className="mt-2 rounded-md bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">Stop writing. Call <Tel n="112" /> for her now, and stay with her on the phone. Write the rest later.</p>}
                </fieldset>
              )}
              {same.length > 0 && (
                <div className="rounded-md bg-gold-50 px-4 py-3 text-sm">
                  <p><b>These records are about the same kind of problem.</b> If it is the same group or the same case, add her there and do not start a new record.</p>
                  <ul className="mt-1">{same.map((c) => !c.closed && <li key={c.id}><Link href={`${WOMEN}/problems/${c.id}`} className="font-semibold text-teal-700 underline">{c.caseNo} · {c.title}, {placeOf(c)}</Link></li>)}</ul>
                </div>
              )}
              <PersonFields closed={closed} onChild={closed ? setChild : undefined} />
              {!child && (
                <>
                  {closed && <CallFields />}
                  <PlaceFields constituencies={d.constituencies} mandal="known" />
                  <Words type={type} />
                </>
              )}
            </ActForm>
          )}
        </Card>
      )}
    </div>
  );
}

/** The other women with the same problem, such as the members of one savings group. */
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
              <div className="min-w-0 flex-1 [&>div]:border-0"><Line label={o.who === "parent" ? "Parent" : "Woman"} name={o.name} mobile={o.mobile} note={`Agreed on ${fmtDate(o.agreedAt)}, written down by ${o.by}`} /></div>
              {manage && <ActForm run={leaveWomenCase} hidden={{ id: c.id, other: o.id }} button="Remove" tone="link" ask={`Remove ${o.name} and the number for good?`} className="pb-3" />}
            </li>
          ))}
        </ul>
      )}
      {add && open ? (
        <ActForm run={joinWomenCase} hidden={{ id: c.id }} button="Add to this record" keep onDone={() => setAdd(false)} className="space-y-4" extra={<Cancel go={() => setAdd(false)} />}><PersonFields /></ActForm>
      ) : c.others.length === 0 && <p className="text-sm text-muted">When another woman of the same group calls about this, add her here. One answer then serves all of them.</p>}
    </Card>
  );
}

/* ---------- private help ---------- */

const stepHelp: Record<CareStep, string> = {
  listen: "One trained woman, in private. Do not push, and do not ask why she stayed.",
  guide: "Tell her about 181 and the One Stop Centre, and what each can do.",
  go: "To the police, a hospital or the One Stop Centre. Only if she wants.",
  back: "2 days after the first talk.",
  again: "1 month after the first talk.",
};

/** The five steps of the wing's chart, each marked by the woman who did it. */
function CareCard({ d, now }: { d: Data; now: number }) {
  const { c } = d;
  const [step, setStep] = useState<CareStep | "">("");
  const care = c.care;
  if (!care) return null;
  const open = wingOpen(c);
  const due = { back: d.careDays.back, again: d.careDays.again } as Partial<Record<CareStep, string>>;
  const may = (k: CareStep) => open && !care.steps[k] && (k === "listen" || !!care.steps.listen) && (k !== "again" || !!care.steps.back);
  return (
    <Card title="The steps">
      <ol className="-my-3 divide-y divide-line">
        {careOrder.map((k, i) => {
          const m = care.steps[k];
          return (
            <li key={k} className="py-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-52 flex-1"><p className="text-sm font-semibold">{i + 2}. {careSteps[k]}</p><p className="text-[13px] text-muted">{m ? `${m.no ? "She did not want this" : "Done"}, ${fmtDate(m.at)}, ${m.by}` : stepHelp[k]}</p></div>
                {m ? <Pill tone={m.no ? "grey" : "teal"}>{m.no ? "Her wish" : "Done"}</Pill> : due[k] && open && <span className="text-[13px] text-muted">{fmtDay(due[k]!)}</span>}
                {m && open && <ActForm run={unmarkCareStep} hidden={{ id: c.id, step: k }} button="Take back" tone="link" ask="Was this marked by mistake?" className="flex items-center" />}
                {may(k) && step !== k && <button type="button" onClick={() => setStep(k)} className={cx(btn, secondary)}>Mark as done</button>}
                {may(k) && (k === "go" || k === "back" || k === "again") && step !== k && <ActForm run={markCareStep} hidden={{ id: c.id, step: k, no: "yes" }} button="She does not want this" tone="link" ask={k === "go" ? "Did she say that nobody should go with her?" : "Did she say that she wants no more calls?"} className="flex items-center" />}
              </div>
              {step === k && may(k) && (
                <ActForm run={markCareStep} hidden={{ id: c.id, step: k }} button="Save" keep onDone={() => setStep("")} className="mt-3 space-y-3" extra={<Cancel go={() => setStep("")} />}>
                  <Field label="When"><input name="at" type="datetime-local" required max={localIST(now)} defaultValue={localIST(now)} className={cx(wide, "sm:w-64")} /></Field>
                </ActForm>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function SafeCard({ d }: { d: Data }) {
  const { c } = d;
  const safe = c.care?.safe;
  const [edit, setEdit] = useState(false);
  if (!wingOpen(c)) return null;
  const danger = safe?.now === "no";
  return (
    <Card title="1. Is she safe now?" actions={safe && !edit && <button type="button" onClick={() => setEdit(true)} className={textLink}>Ask again</button>}>
      {danger && <p className="mb-3 rounded-md bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">She is in danger. Call <Tel n="112" /> for her first, then phone her.</p>}
      {safe && <p className="text-sm"><b>{safeNow[safe.now]}</b> <span className="text-muted">· asked {fmtDate(safe.at)}, {safe.by}</span></p>}
      {(!safe || edit) && (
        <ActForm run={setWomenSafe} hidden={{ id: c.id }} button="Save" keep onDone={() => setEdit(false)} className={cx("space-y-3", safe && "mt-3")} extra={safe && <Cancel go={() => setEdit(false)} />}>
          <Field label="What she says now"><select name="safe" required defaultValue="" className={wide}><Options list={safeNow} /></select></Field>
        </ActForm>
      )}
    </Card>
  );
}

function HowToCall({ d }: { d: Data }) {
  const { c } = d;
  const [edit, setEdit] = useState(false);
  const care = c.care;
  if (!care || !wingOpen(c)) return null;
  const known = care.callWhen || care.callSay;
  return (
    <Card title="How to call her" actions={known && !edit && <button type="button" onClick={() => setEdit(true)} className={textLink}>Change</button>}>
      {known && !edit ? (
        <div className="space-y-1 text-sm"><p className="font-semibold">{care.callWhen || "No time given"}</p>{care.callSay && <p className="text-muted">{care.callSay}</p>}</div>
      ) : (
        <ActForm run={setWomenCall} hidden={{ id: c.id }} button="Save" keep onDone={() => setEdit(false)} className="space-y-3" extra={edit && <Cancel go={() => setEdit(false)} />}><CallFields c={care} /></ActForm>
      )}
    </Card>
  );
}

function OpenersCard({ d }: { d: Data }) {
  const seen = d.c.care?.opened ?? [];
  return (
    <Card title="Who can open this">
      <ul className="space-y-2 text-sm">
        {d.openers.map((a) => <li key={a.id}><span className="font-semibold">{a.name}</span><span className="block text-[13px] text-muted">{roleLabels[a.role]}{a.id === d.holder?.id ? ", has this record" : ""}</span></li>)}
      </ul>
      <p className="mt-3 text-[13px] text-muted">Each opening is written down.</p>
      {seen.length > 0 && <details className="mt-1 text-sm"><summary className={cx("cursor-pointer", textLink)}>Opened {seen.length} time{seen.length === 1 ? "" : "s"}</summary><ul className="mt-2 space-y-1 text-[13px]">{seen.map((x) => <li key={x.at + x.by}>{fmtDate(x.at)} · {x.by}</li>)}</ul></details>}
    </Card>
  );
}

/** Leaves the page at once, and nothing of it stays behind the back button. */
const HideButton = () => <button type="button" onClick={() => window.location.replace("https://www.google.com")} className={cx(btn, secondary)}><EyeOff className="size-4" /> Hide this page quickly</button>;

/** One problem, from the call to the answer. What is shown depends on the person: see womenAccess in src/lib/women.ts. */
export function WomenCase() {
  const { id } = useParams();
  const now = useNow();
  const d = useView("admin.womencase", { id });
  const { c, manage } = d;
  const [edit, setEdit] = useState(false);
  const open = wingOpen(c);
  const today = dayIST(now);
  const closed = isWomenPrivate(c);
  const all = 1 + c.others.length;
  const care = c.care;
  const list = closed
    ? [{ label: "Is she safe?", note: care?.safe ? safeNow[care.safe.now] : undefined }, ...careOrder.map((k) => ({ label: careSteps[k], note: care?.steps[k] ? (care.steps[k]!.no ? "Her wish: no" : fmtDay(dayIST(care.steps[k]!.at))) : k === "back" && d.careDays.back ? fmtDay(d.careDays.back) : k === "again" && d.careDays.again ? fmtDay(d.careDays.again) : undefined }))]
    : steps.map((label) => ({ label }));
  return (
    <>
      {closed && <p className="hidden print:block">A private record cannot be printed.</p>}
      <div className={cx("pb-8", closed && "print:hidden")}>
        <WomenHead eyebrow={c.caseNo} title={c.title} sub={[closed ? "Private help" : womenTypes[c.type], placeOf(c), c.constituency && `${c.constituency} constituency`, states[c.state].en].filter(Boolean).join(" · ")} actions={<>{closed && <HideButton />}<Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} /><Link href={`${WOMEN}/${closed ? "private" : "calls"}`} className={cx(btn, secondary)}>Back to the list</Link></>} />
        <Steps list={list} at={closed ? (open ? d.careAt : 6) : stepOf({ status: c.status, answered: !!c.answer })} />
        <div className="mb-6 flex flex-wrap items-center gap-2 empty:hidden">
          {all > 1 && <Pill tone="teal">{all} women</Pill>}
          {!c.erasedAt && <Pill tone={c.who === "ask" ? "gold" : "grey"}>{womenCallers[c.who]}</Pill>}
          {d.waits && <Pill tone={d.waits.late ? "red" : "gold"}>{d.waits.text}</Pill>}
          {closed && <Pill tone="grey"><Lock className="mr-1 size-3.5 self-center" />Closed record</Pill>}
        </div>
        {closed && open && d.noSafety && <p className="mb-6 rounded-md bg-red-50 px-4 py-3 text-sm text-red-900"><b>No Safety in-charge works in this area now.</b> The Wing President or the Founder must add a trained woman today.</p>}
        {closed && open && <div className="mb-6"><OfficialHelp type={c.type} /></div>}
        {c.who === "ask" && open && <p className="mb-6 rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Ask the age first.</b> This came from the Grievance desk or another wing. {closed ? "If she is below 18, call 112 or 1098 now, then remove the details on this page. If she is 18 or older, " : "If it is about a girl below 18, speak to a parent. "}{manage ? "Then choose Correct in Details." : "Then ask your district or state head to correct the record."}</p>}

        <div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
          <div className="min-w-0 space-y-6">
            {closed && <CareCard d={d} now={now} />}
            <Card title="Details" actions={manage && open && !edit && <button type="button" onClick={() => setEdit(true)} className={textLink}>Correct</button>}>
              {edit && open ? (
                <ActForm run={editWomenCase} hidden={{ id: c.id }} button="Save" keep className="space-y-4" onDone={() => setEdit(false)} extra={<Cancel go={() => setEdit(false)} />}>
                  <Field label="Whose name is written here"><select name="who" required defaultValue={c.who} className={wide}>{Object.entries(womenCallers).filter(([k]) => !closed || k !== "parent").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                  <PlaceFields p={c} constituencies={d.constituencies} mandal="known" />
                  <Words c={c} type={c.type} />
                </ActForm>
              ) : (
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  <div className="sm:col-span-2"><dt className="text-muted">Short details</dt><dd className="whitespace-pre-line">{c.summary || "None"}</dd></div>
                  <div><dt className="text-muted">Written down by</dt><dd className="font-semibold">{c.createdBy}, {fmtDate(c.createdAt)}</dd></div>
                  {c.ticketNo && <div><dt className="text-muted">Ticket of the Grievance desk</dt><dd className="font-semibold">{c.ticketNo}</dd></div>}
                  {c.answer && <div className="sm:col-span-2"><dt className="text-muted">{closed ? "What she decided" : "Answer"}: {answerKinds[c.answer.kind]}</dt><dd className="whitespace-pre-line font-semibold">{c.answer.text || "Removed"}</dd></div>}
                </dl>
              )}
            </Card>
            {!closed && <SameProblemCard d={d} />}
            <DiaryCard d={d} run={addWomenLine} placeholder={closed ? "Call her again" : "Go to the bank with her"} />
            {(!closed || d.fileCount > 0) && <FilesCard d={d} path="/api/admin/women-files" add={closed ? undefined : addWomenFile} remove={removeWomenFile} placeholder="Letter from the bank" />}
          </div>

          <div className="min-w-0 space-y-6">
            {closed && <SafeCard d={d} />}
            {closed && <HowToCall d={d} />}
            {(!closed || c.nextDate) && <NextDateCard c={c} today={today} />}
            <PeopleCard d={d} who={c.who === "parent" ? "Parent" : "Woman"} />
            <GiveCard d={d} run={giveWomenCase} today={today} hint={closed ? "Only a trained woman she agrees to. Her name is not sent" : "For example the constituency's coordinator or the mandal leader"} />
            <AnswerCards d={d} answer={answerWomenCase} close={closeWomenCase} reopen={reopenWomenCase} said={closed ? "What she decided, and what was done" : "What the bank, the office or the hospital said"} isPrivate={closed} told={closed ? "She knows that we stop calling, and that she can call us at any time" : all > 1 ? `I told all ${all} of them` : "I told her"} />
            {closed && (
              <>
                <OpenersCard d={d} />
                <Card title="Remember"><p className="text-sm">She decides. Never push her to compromise, never go to the family without her yes, and never write her name in a chat or on social media. Publishing the name of a victim of rape or a similar crime is <a href="https://www.advocatekhoj.com/library/bareacts/bharatiyanyayasanhita/72.php" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">punished with up to two years in jail</a>.</p></Card>
              </>
            )}
            {!closed && <OtherWingCard from="women" c={c} to={d.passTo} list={`${WOMEN}/calls`} />}
            <ForgetCard d={d} run={eraseWoman} what={`${all > 1 ? "names and numbers of all " + all : "name, number"}, words, diary${closed ? ", steps" : ""} and files`} />
          </div>
        </div>
      </div>
    </>
  );
}
