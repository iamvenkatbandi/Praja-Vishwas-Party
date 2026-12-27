import { useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router";
import Link from "@/components/Link";
import { addProCase, addProFile, addProLine, answerProCase, backProCase, closeProCase, dropProExpert, editProCase, eraseProPerson, giveProCase, removeProFile, reopenProCase, setProExpert } from "@/actions";
import { useView } from "@/lib/api";
import { dayIST } from "@/lib/legal";
import { states } from "@/lib/places";
import { expertJobs, proCallers, proPaused, proTypes, type ProCaller, type ProCase, type ProType } from "@/lib/professionals";
import { passWings } from "@/lib/wing-pass";
import { answerKinds, stepOf, steps, wingOpen, wingStatus } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, Pill, useNow } from "./legalParts";
import { PROS, ProHead, ProNotOn } from "./professionalsParts";
import { AgreeBox, AnswerCards, Cancel, DiaryCard, FilesCard, ForgetCard, GiveCard, Line, NEVER, NextDateCard, Options, PeopleCard, PlaceFields, Steps, box, check, placeOf, textLink, wide } from "./wingParts";
import { OtherWingCard } from "./wingPassParts";
import { Badge, Card, btn, cx, fmtDate, secondary } from "./ui";

type Data = ViewData<"admin.procase">;
const Tel = ({ n }: { n: string }) => <a href={`tel:${n.replaceAll(" ", "")}`} className="font-bold underline">{n}</a>;

/** What cannot wait for an expert, and what an expert of the wing does not do. */
function FirstHelp({ type }: { type: ProType }) {
  const text: Partial<Record<ProType, ReactNode>> = {
    health: <><b>An emergency does not wait for us:</b> ambulance <Tel n="108" /> or <Tel n="112" />. The doctor of the wing explains and says where to go, and gives no medicine by phone.</>,
    law: <>Free legal aid from the government is on <Tel n="15100" />. A party member&rsquo;s own police or court case goes to the Legal Wing.</>,
    building: <><b>If a wall or roof may fall,</b> everybody leaves the house first. In danger call <Tel n="112" />.</>,
    farm: <>The free Kisan Call Centre also answers in Telugu: <Tel n="1800 180 1551" />.</>,
    computer: <><b>Money lost to a cheat online:</b> call <Tel n="1930" /> and the bank at once. Never ask for a password or an OTP.</>,
    loan: <>We explain papers and go along to the bank. We never carry money, and never promise a loan.</>,
    tax: <>We explain and help to fill in. We never hide tax, and never ask for a password or an OTP.</>,
  };
  if (!text[type]) return null;
  return <p className={cx("rounded-md px-4 py-3 text-sm", ["health", "building", "computer"].includes(type) ? "bg-red-50 text-red-900" : "bg-gold-50")}>{text[type]}</p>;
}

const titles: Partial<Record<ProType, string>> = { health: "Where to go for a knee operation", law: "Land paper is not clear", study: "Which course after 12th class", building: "House wall is cracking", tax: "First tax return of a small shop", loan: "Papers for a house loan", farm: "Leaves of the chilli crop turn yellow", computer: "Cannot open the pension page" };
const Words = ({ c, type }: { c?: Pick<ProCase, "title" | "summary">; type: ProType }) => (
  <>
    <Field label="The question, in a few words" hint="Without names, because it shows in lists"><input name="title" required minLength={3} maxLength={120} defaultValue={c?.title} placeholder={titles[type]} className={wide} /></Field>
    <Field label="What the expert must know" hint={`${NEVER} For anybody below 18, do not write their name.${type === "health" ? " Write only what the doctor needs for the answer, and no test results." : ""}`}><textarea name="summary" rows={3} maxLength={2000} defaultValue={c?.summary} className={wide} /></Field>
  </>
);

/** Whose name is kept, the line that is read to them, and their name and number. */
function PersonFields() {
  const [who, setWho] = useState<ProCaller | "">("");
  return (
    <>
      <fieldset>
        <legend className="text-sm font-semibold">Whose name do we write? Ask the age first.</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["self", "family"] as const).map((k) => (
            <label key={k} className={cx("flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium", who === k ? "border-teal-700 bg-teal-50" : "border-line bg-white")}>
              <input type="radio" name="who" value={k} required checked={who === k} onChange={() => setWho(k)} className="accent-teal-700" />{proCallers[k]}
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

export function ProfessionalsNew() {
  const d = useView("admin.prodesk");
  const navigate = useNavigate();
  const [type, setType] = useState<ProType | "">("");
  const stop = d.states.filter((x) => x.election).map((x) => states[x.state].en);
  return (
    <div className="pb-8">
      <ProHead title="New question" sub="Write it down while the person is on the phone." actions={<Link href={PROS} className={cx(btn, secondary)}>Back to Today</Link>} />
      {!d.on ? <ProNotOn /> : !d.canAdd ? <Card><p className="text-sm">Only the wing writes down new questions.</p></Card> : (
        <Card className="max-w-4xl">
          <ActForm run={addProCase} button="Save the question" keep onDone={(r) => navigate(r.id ? `${PROS}/questions/${r.id}` : `${PROS}/questions`)} className="space-y-5">
            <Field label="What is it about?" hint="For a question that needs an expert. Pension, ration, roads and water go to the Grievance desk: ask the person to use Report a problem on the website.">
              <select name="type" required value={type} onChange={(e) => setType(e.target.value as ProType)} className={cx(wide, "md:w-1/2")}><Options list={proTypes} /></select>
            </Field>
            {type !== "" && proPaused.includes(type) && stop.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm">Election time is on in {stop.join(" and ")}. No names are taken there for this. Tell the person which office to go to.</p>}
            {type !== "" && (
              <>
                <FirstHelp type={type} />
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

/** Find an expert, ask them, and only then write down that they said yes. */
function ExpertCard({ d, today }: { d: Data; today: string }) {
  const { c, expert: e, need } = d;
  const [pick, setPick] = useState("");
  const chosen = d.experts.find((x) => x.id === pick);
  if (e) {
    return (
      <Card title="The expert">
        <Line label={e.job ? expertJobs[e.job] : "Expert"} name={e.name} mobile={e.mobile} note={e.skill} />
        <p className={cx("mt-3 rounded-md px-3 py-2 text-[13px]", e.talks ? "bg-teal-50" : "bg-gold-50")}>{e.talks ? "The expert agreed: the person may have this number." : "Do not give this number to the person. The expert tells us, and we tell the person."}</p>
        {wingOpen(c) && !c.answer && <ActForm run={dropProExpert} hidden={{ id: c.id }} button="The expert cannot help" tone="link" ask="Look for another expert?" className="mt-3" />}
      </Card>
    );
  }
  if (!wingOpen(c) || c.answer) return null;
  return (
    <Card title={`Find an expert: ${expertJobs[need].toLowerCase()}`}>
      {d.experts.length === 0 ? (
        <p className="text-sm text-muted">No expert with a checked job and degree is in your area yet. {d.field ? <Link href={`${PROS}/experts`} className="font-semibold text-teal-700 underline">Add one</Link> : "Ask the district or state head"}. The state head and the help desk can choose from the whole state.</p>
      ) : (
        <ActForm run={setProExpert} hidden={{ id: c.id }} button="Save the expert" keep>
          <Field label="Expert" hint="The right profession and the nearest first">
            <select name="expert" required value={pick} onChange={(x) => setPick(x.target.value)} className={wide}>
              <option value="" disabled>Choose</option>
              {d.experts.map((x) => <option key={x.id} value={x.id}>{x.name}, {expertJobs[x.job]}, {x.district}{x.busy ? ` (has ${x.busy})` : ""}</option>)}
            </select>
          </Field>
          {chosen && (
            <>
              <p className="text-sm">{chosen.skill} <CallLink mobile={chosen.mobile}>{chosen.mobile}</CallLink></p>
              {chosen.job !== need && <p className="rounded-md bg-gold-50 px-3 py-2 text-[13px]">This question is for: {expertJobs[need].toLowerCase()}.</p>}
              <label className={check}><input type="checkbox" name="asked" required className={box} />I phoned the expert, and they said yes to this question.</label>
              <Field label="May the person get the expert's number?" hint="Ask the expert"><select name="talks" required defaultValue="" className={wide}><Options list={{ no: "No, the expert tells us the answer", yes: "Yes, the person may call the expert" }} /></select></Field>
              <Field label="Answer by"><input name="nextDate" type="date" required min={today} className={wide} /></Field>
            </>
          )}
        </ActForm>
      )}
    </Card>
  );
}

/** One question, from the call to the answer. What is shown depends on the person: see proAccess in src/lib/professionals.ts. */
export function ProfessionalsCase() {
  const { id } = useParams();
  const now = useNow();
  const d = useView("admin.procase", { id });
  const { c, manage } = d;
  const [edit, setEdit] = useState(false);
  const open = wingOpen(c);
  const today = dayIST(now);
  const asker = c.asked && passWings[c.asked.wing].name;
  const call = !open && c.backDay && !c.back && !c.erasedAt;
  return (
    <div className="pb-8">
      <ProHead eyebrow={c.caseNo} title={c.title} sub={[proTypes[c.type], placeOf(c), c.constituency && `${c.constituency} constituency`, states[c.state].en].filter(Boolean).join(" · ")} actions={<><Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} /><Link href={`${PROS}/questions`} className={cx(btn, secondary)}>Back to the list</Link></>} />
      <Steps list={steps.map((label) => ({ label }))} at={stepOf({ status: c.status, answered: !!c.answer })} />
      <div className="mb-6 flex flex-wrap items-center gap-2 empty:hidden">
        {asker ? <Pill tone="teal">Asked by the {asker}, {c.asked!.caseNo}</Pill> : !c.erasedAt && <Pill tone={c.who === "ask" ? "gold" : "grey"}>{proCallers[c.who]}</Pill>}
        {d.waits && <Pill tone={d.waits.late ? "red" : "gold"}>{d.waits.text}</Pill>}
      </div>
      {open && !c.answer && <div className="mb-6 empty:hidden"><FirstHelp type={c.type} /></div>}
      {c.who === "ask" && open && <p className="mb-6 rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Ask the age first.</b> This did not start with a call to this wing. If the person is below 18, speak to a parent. {manage ? "Then choose Correct in Details." : "Then ask your district or state head to correct the record."}</p>}

      <div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card title="Details" actions={manage && open && !edit && <button type="button" onClick={() => setEdit(true)} className={textLink}>Correct</button>}>
            {edit && open ? (
              <ActForm run={editProCase} hidden={{ id: c.id, ...(asker && { who: c.who }) }} button="Save" keep className="space-y-4" onDone={() => setEdit(false)} extra={<Cancel go={() => setEdit(false)} />}>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="What it is about" hint="Another kind needs another expert"><select name="type" required defaultValue={c.type} className={wide}><Options list={proTypes} /></select></Field>
                  {!asker && <Field label="Whose name is written here" hint="Ask the age first"><select name="who" required defaultValue={c.who} className={wide}><Options list={proCallers} /></select></Field>}
                </div>
                <PlaceFields p={c} constituencies={d.constituencies} mandal="known" />
                <Words c={c} type={c.type} />
              </ActForm>
            ) : (
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div className="sm:col-span-2"><dt className="text-muted">What the expert must know</dt><dd className="whitespace-pre-line">{c.summary || "None"}</dd></div>
                <div><dt className="text-muted">Written down by</dt><dd className="font-semibold">{c.createdBy}, {fmtDate(c.createdAt)}</dd></div>
                {c.ticketNo && <div><dt className="text-muted">Ticket of the Grievance desk</dt><dd className="font-semibold">{c.ticketNo}</dd></div>}
                {c.answer && <div className="sm:col-span-2"><dt className="text-muted">Answer: {answerKinds[c.answer.kind]}</dt><dd className="whitespace-pre-line font-semibold">{c.answer.text || "Removed"}</dd></div>}
              </dl>
            )}
          </Card>
          <DiaryCard d={d} run={addProLine} placeholder="Phone the expert again" />
          <FilesCard d={d} path="/api/admin/professionals-files" add={addProFile} remove={removeProFile} placeholder={c.type === "building" ? "Photo of the crack" : "Copy of the paper"} />
        </div>

        <div className="min-w-0 space-y-6">
          {call && (
            <Card title="Call back after a month">
              {c.backDay! > today ? <p className="text-sm">Call the person on {fmtDay(c.backDay!)} and ask if it is really solved.</p> : (
                <ActForm run={backProCase} hidden={{ id: c.id }} button="Save">
                  <p className="text-sm">Call the person and ask if it is really solved.</p>
                  <Field label="What the person said"><select name="solved" required defaultValue="" className={wide}><Options list={{ yes: "It is solved", no: "Not solved: open it again" }} /></select></Field>
                </ActForm>
              )}
            </Card>
          )}
          {c.back && <Card title="Called back"><p className="text-sm">Solved, as the person said on {fmtDate(c.back.at)}. Called by {c.back.by}.</p></Card>}
          <ExpertCard d={d} today={today} />
          <NextDateCard c={c} today={today} />
          {asker ? (
            <Card title="People">
              <Line label={`Colleague who asks, ${asker}`} name={c.name} mobile={c.mobile} note={`The person of ${c.asked!.caseNo} is known only there.`} />
              <Line label="Has the work" name={d.holder && `${d.holder.name}${d.holder.active ? "" : " (login suspended)"}`} mobile={d.holder?.mobile} />
              {c.localName && <Line label="Local leader who helps" name={c.localName} mobile={c.localMobile} />}
            </Card>
          ) : <PeopleCard d={d} who={c.who === "family" ? "Family member" : "Person"} />}
          <GiveCard d={d} run={giveProCase} today={today} hint="For example the mandal leader or the village contact" />
          <AnswerCards d={d} answer={answerProCase} close={closeProCase} reopen={reopenProCase} said="What the expert said" isPrivate={false} told={asker ? `I told my colleague of the ${asker}` : undefined} />
          {!asker && <OtherWingCard from="professionals" c={c} to={d.passTo} list={`${PROS}/questions`} />}
          {!asker && <ForgetCard d={d} run={eraseProPerson} what="name, number, words, diary and files" />}
        </div>
      </div>
    </div>
  );
}
