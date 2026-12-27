import { useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router";
import { Lock } from "lucide-react";
import Link from "@/components/Link";
import { addYouthCase, addYouthFile, addYouthLine, answerYouthCase, closeYouthCase, editYouthCase, eraseYouthPerson, giveYouthCase, removeYouthFile, reopenYouthCase } from "@/actions";
import { useView } from "@/lib/api";
import { dayIST } from "@/lib/legal";
import { states } from "@/lib/places";
import { goesToWorkers, isYouthPrivate, youthCallTypes, youthCallers, youthPaused, youthPrivateTypes, youthTypes, type YouthCaller, type YouthCase as Problem, type YouthType } from "@/lib/youth";
import { answerKinds, stepOf, steps, wingOpen, wingStatus } from "@/lib/wing-work";
import { Field } from "./deskParts";
import { ActForm, Pill, useNow } from "./legalParts";
import { AgreeBox, AnswerCards, DiaryCard, FilesCard, ForgetCard, GiveCard, NEVER, NextDateCard, PeopleCard, PlaceFields, Steps, WingNotOn, placeOf, textLink, wide } from "./wingParts";
import { OtherWingCard } from "./wingPassParts";
import { YOUTH, YouthHead } from "./youthParts";
import { Badge, Card, btn, cx, fmtDate, secondary } from "./ui";

const Tel = ({ n }: { n: string }) => <a href={`tel:${n.replaceAll(" ", "")}`} className="font-bold underline">{n}</a>;
const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{children}</a>;

/** The official help for each kind of problem. The wing never replaces the police, a doctor or an office. */
function OfficialHelp({ type, office }: { type: YouthType; office: boolean }) {
  const text: Partial<Record<YouthType, ReactNode>> = {
    drugs: <><p><b>In danger now:</b> police and ambulance <Tel n="112" />.</p><p><b>To stop:</b> the national de-addiction helpline <Tel n="14446" /> is free. For the mind, Tele MANAS <Tel n="14416" />, day and night, also in Telugu.</p><p>The state numbers <Tel n="1972" /> (Andhra Pradesh) and <Tel n="1908" /> (Telangana) belong to the anti-drug police. Tell the person that before they call. Never write who sells or gives drugs.</p></>,
    betting: <><p><b>In danger now:</b> police and ambulance <Tel n="112" />. If somebody may harm themselves, stay on the phone and ask a person near them to stay with them.</p><p><b>Worry and debt:</b> Tele MANAS <Tel n="14416" />, day and night, also in Telugu.</p><p><b>Money lost to a cheat online:</b> call <Tel n="1930" /> at once, or <Out href="https://cybercrime.gov.in">cybercrime.gov.in</Out>.</p></>,
    agent: <><p><b>Money sent online to a cheat:</b> call <Tel n="1930" /> at once. The first hours matter most.</p><p><b>Job abroad:</b> the Foreign Ministry&rsquo;s helpline for workers is <Tel n="1800 11 3090" />, day and night. From abroad: <Tel n="+91 11 2688 5021" />. Complaints: <Out href="https://www.emigrate.gov.in">emigrate.gov.in</Out>.</p><p>Keep the receipts, messages and a photo of the visa.{office && <> Write the agent down in <Link href={`${YOUTH}/agents`} className="font-semibold underline">Job agents</Link> too.</>}</p></>,
    wages: <><p>Monthly pay is due by the 7th of the next month. When a job ends, all pay is due <Out href="https://www.livelaw.in/articles/two-working-days-code-wages-employee-final-settlement-552780">within 2 working days</Out>.</p><p>A claim to the Labour Department can be made <Out href="https://righttoinformation.wiki/code-on-wages-recover-unpaid-minimum-wages">within 3 years</Out>. Keep the offer letter, pay slips, attendance and messages.</p></>,
    blood: <><p><b>An accident or bleeding now:</b> ambulance <Tel n="108" /> or <Tel n="112" />.</p><p>Look for stock in the blood banks first: <Out href="https://eraktkosh.mohfw.gov.in">e-RaktKosh</Out>. {office && <>Then phone donors from <Link href={`${YOUTH}/blood-and-relief`} className="font-semibold underline">Blood and relief</Link>.</>} Blood is given free: nobody pays a donor.</p></>,
  };
  if (!text[type]) return null;
  return <div className={cx("space-y-2 rounded-md px-4 py-3 text-sm", type === "wages" ? "bg-gold-50" : "bg-red-50 text-red-900")}>{text[type]}</div>;
}

const titles: Partial<Record<YouthType, string>> = { wages: "Two months' pay not given by a shop", agent: "Paid money for a job abroad, no visa", blood: "O+ blood needed at the district hospital", gig: "Rider's accident insurance refused", loan: "Loan for a mobile repair shop", course: "Free electrician course" };
const Words = ({ c, type }: { c?: Pick<Problem, "title" | "summary">; type: YouthType }) => (
  <>
    {!isYouthPrivate({ type }) && <Field label="The problem, in a few words" hint={`Without names, because it shows in lists${type === "blood" ? ". Write the blood group and the hospital" : ""}`}><input name="title" required minLength={3} maxLength={120} defaultValue={c?.title} placeholder={titles[type]} className={wide} /></Field>}
    <Field label="Short details" hint={`${NEVER} For anybody below 18, do not write their name.`}><textarea name="summary" rows={3} maxLength={2000} defaultValue={c?.summary} className={wide} /></Field>
  </>
);

/** Whose name is kept, the line that is read to them, and their name and number. */
function PersonFields() {
  const [who, setWho] = useState<YouthCaller | "">("");
  return (
    <>
      <fieldset>
        <legend className="text-sm font-semibold">Whose name do we write? Ask the age first.</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["self", "family"] as const).map((k) => (
            <label key={k} className={cx("flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium", who === k ? "border-teal-700 bg-teal-50" : "border-line bg-white")}>
              <input type="radio" name="who" value={k} required checked={who === k} onChange={() => setWho(k)} className="accent-teal-700" />{youthCallers[k]}
            </label>
          ))}
        </div>
        {who === "family" && <p className="mt-2 rounded-md bg-gold-50 px-4 py-3 text-sm">Write only the name and number of the family member who calls, and nothing that names the other person.</p>}
      </fieldset>
      <AgreeBox adult="The person whose name I write is 18 or older." />
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={who === "family" ? "Name of the family member" : "Name"}><input name="name" required maxLength={100} autoComplete="off" className={wide} /></Field>
        <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} autoComplete="off" className={wide} /></Field>
      </div>
    </>
  );
}

export function YouthNew() {
  const d = useView("admin.youthdesk");
  const { me: u } = useView("admin.panel");
  const navigate = useNavigate();
  const careOnly = u.role === "youth_care";
  const [type, setType] = useState<YouthType | "">("");
  const [saved, setSaved] = useState<{ no?: string } | null>(null);
  const stop = d.states.filter((x) => x.election).map((x) => states[x.state].en);
  return (
    <div className="pb-8">
      <YouthHead title="New help call" sub="Write it down while the person is on the phone." actions={<Link href={YOUTH} className={cx(btn, secondary)}>Back to Today</Link>} />
      {!d.on ? <WingNotOn /> : !d.canAdd ? <Card><p className="text-sm">Only the wing writes down new calls.</p></Card> : saved ? (
        <Card className="max-w-3xl">{saved.no ? <><p className="text-sm font-semibold">Saved in the Workers&rsquo; Wing as {saved.no}.</p><p className="mt-1 text-sm text-muted">Tell the person this number. The Workers&rsquo; Wing calls back, so phone its help desk too: the control room cannot ring anyone.</p></> : <><p className="text-sm font-semibold">Saved. The private help in-charge will call back today.</p><p className="mt-1 text-sm text-muted">The record is closed now, also for you. Phone the private help in-charge too: the control room cannot ring anyone.</p></>}<button type="button" onClick={() => { setSaved(null); setType(""); }} className={cx(btn, secondary, "mt-4")}>Write down another call</button></Card>
      ) : (
        <Card className="max-w-4xl">
          <ActForm run={addYouthCase} button="Save the call" keep onDone={(r) => (r.id ? navigate(`${YOUTH}/problems/${r.id}`) : setSaved(r))} className="space-y-5">
            <Field label="What is it about?" hint={careOnly ? "The record will be closed: only the private help in-charges and the Wing President can open it." : "Students go to the Students Wing. Other public problems go to the Grievance desk: ask the person to use Report a problem on the website."}>
              <select name="type" required value={type} onChange={(e) => setType(e.target.value as YouthType)} className={cx(wide, "md:w-1/2")}>
                <option value="" disabled>Choose</option>
                {!careOnly && <optgroup label="Help calls">{youthCallTypes.filter((k) => !d.toWorkers || !goesToWorkers(k)).map((k) => <option key={k} value={k}>{youthTypes[k]}</option>)}</optgroup>}
                {!careOnly && d.toWorkers && <optgroup label="Goes to the Workers' Wing">{youthCallTypes.filter(goesToWorkers).map((k) => <option key={k} value={k}>{youthTypes[k]}</option>)}</optgroup>}
                <optgroup label="Private help (closed record)">{youthPrivateTypes.map((k) => <option key={k} value={k}>{youthTypes[k]}</option>)}</optgroup>
              </select>
            </Field>
            {type !== "" && youthPaused.includes(type) && stop.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm">Election time is on in {stop.join(" and ")}. No names are taken there for this. Tell the person which office to go to.</p>}
            {type !== "" && (
              <>
                <OfficialHelp type={type} office={!careOnly} />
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

/** One problem, from the call to the answer. What is shown depends on the person: see youthAccess in src/lib/youth.ts. */
export function YouthCase() {
  const { id } = useParams();
  const now = useNow();
  const d = useView("admin.youthcase", { id });
  const { c, manage } = d;
  const [edit, setEdit] = useState(false);
  const open = wingOpen(c);
  const today = dayIST(now);
  const closed = isYouthPrivate(c);
  return (
    <div className="pb-8">
      <YouthHead eyebrow={c.caseNo} title={c.title} sub={[closed ? "Private help" : youthTypes[c.type], placeOf(c), c.constituency && `${c.constituency} constituency`, states[c.state].en].filter(Boolean).join(" · ")} actions={<><Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} /><Link href={`${YOUTH}/calls`} className={cx(btn, secondary)}>Back to the list</Link></>} />
      <Steps list={steps.map((label) => ({ label }))} at={stepOf({ status: c.status, answered: !!c.answer })} />
      <div className="mb-6 flex flex-wrap items-center gap-2 empty:hidden">
        {!c.erasedAt && <Pill tone={c.who === "ask" ? "gold" : "grey"}>{youthCallers[c.who]}</Pill>}
        {d.waits && <Pill tone={d.waits.late ? "red" : "gold"}>{d.waits.text}</Pill>}
        {closed && <Pill tone="grey"><Lock className="mr-1 size-3.5 self-center" />Closed record</Pill>}
      </div>
      {open && !c.answer && <div className="mb-6 empty:hidden"><OfficialHelp type={c.type} office={d.office} /></div>}
      {c.who === "ask" && open && <p className="mb-6 rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Ask the age first.</b> This came from the Grievance desk. If the person is below 18, speak to a parent. {manage ? "Then choose Correct in Details." : "Then ask your district or state head to correct the record."}</p>}

      <div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card title="Details" actions={manage && open && !edit && <button type="button" onClick={() => setEdit(true)} className={textLink}>Correct</button>}>
            {edit && open ? (
              <ActForm run={editYouthCase} hidden={{ id: c.id }} button="Save" keep className="space-y-4" onDone={() => setEdit(false)} extra={<button type="button" onClick={() => setEdit(false)} className={cx(btn, secondary)}>Cancel</button>}>
                <Field label="Whose name is written here"><select name="who" required defaultValue={c.who} className={wide}>{Object.entries(youthCallers).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <PlaceFields p={c} constituencies={d.constituencies} mandal="known" />
                <Words c={c} type={c.type} />
              </ActForm>
            ) : (
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div className="sm:col-span-2"><dt className="text-muted">Short details</dt><dd className="whitespace-pre-line">{c.summary || "None"}</dd></div>
                <div><dt className="text-muted">Written down by</dt><dd className="font-semibold">{c.createdBy}, {fmtDate(c.createdAt)}</dd></div>
                {c.ticketNo && <div><dt className="text-muted">Ticket of the Grievance desk</dt><dd className="font-semibold">{c.ticketNo}</dd></div>}
                {c.answer && <div className="sm:col-span-2"><dt className="text-muted">Answer: {answerKinds[c.answer.kind]}</dt><dd className="whitespace-pre-line font-semibold">{c.answer.text || "Removed"}</dd></div>}
              </dl>
            )}
          </Card>
          <DiaryCard d={d} run={addYouthLine} placeholder={closed ? "Call the person again" : c.type === "blood" ? "Phone the next donor" : "Go to the office with the person"} />
          <FilesCard d={d} path="/api/admin/youth-files" add={addYouthFile} remove={removeYouthFile} placeholder={closed ? "Letter of the centre" : c.type === "agent" ? "Receipt from the agent" : "Pay slip or offer letter"} />
        </div>

        <div className="min-w-0 space-y-6">
          <NextDateCard c={c} today={today} />
          <PeopleCard d={d} who={c.who === "family" ? "Family member" : "Person"} />
          <GiveCard d={d} run={giveYouthCase} today={today} hint={closed ? "Only somebody the person agrees to. Their name is not sent" : "For example the constituency's jobs and loans in-charge"} />
          <AnswerCards d={d} answer={answerYouthCase} close={closeYouthCase} reopen={reopenYouthCase} said={closed ? "What was done, and what the centre or doctor said" : c.type === "job" ? "Solved means the person got a job. It counts in the monthly report" : "What the employer or the office said"} isPrivate={closed} />
          {!closed && <OtherWingCard from="youth" c={c} to={d.passTo} list={`${YOUTH}/calls`} />}
          <ForgetCard d={d} run={eraseYouthPerson} what="name, number, words, diary and files" />
        </div>
      </div>
    </div>
  );
}
