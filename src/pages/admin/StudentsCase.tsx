import { useState, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { Lock } from "lucide-react";
import Link from "@/components/Link";
import {
  addStudentCase, addStudentFile, addStudentLine, answerStudentCase, closeStudentCase, editStudentCase, eraseStudentPerson, giveStudentCase, joinStudentCase, leaveStudentCase, removeStudentFile, reopenStudentCase,
} from "@/actions";
import { useView } from "@/lib/api";
import { dayIST } from "@/lib/legal";
import { states } from "@/lib/places";
import { callTypes, callers, collegeKey, isPrivate, privateTypes, studentPaused, studentTypes, type Caller, type StudentCase, type StudentType } from "@/lib/students";
import { agreeLine, answerKinds, stepOf, steps, wingOpen, wingStatus } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field } from "./deskParts";
import { ActForm, Pill, useNow } from "./legalParts";
import { STUDENTS, StudentsHead, stateNames } from "./studentsParts";
import { AnswerCards, DiaryCard, FilesCard, ForgetCard, GiveCard, Line, NEVER, NextDateCard, PeopleCard, PlaceFields, Steps, WingNotOn, box, check, placeOf, textLink, wide } from "./wingParts";
import { Badge, Card, btn, cx, fmtDate, secondary } from "./ui";

type Data = ViewData<"admin.studentcase">;
type Names = { district: string; name: string }[];

const Tel = ({ n, children }: { n: string; children?: ReactNode }) => <a href={`tel:${n.replaceAll("-", "")}`} className="font-bold underline">{children ?? n}</a>;
const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{children}</a>;

/** The official help comes first. The wing never replaces the police, the college or a doctor. */
function OfficialHelp({ type }: { type?: StudentType }) {
  return (
    <div className="space-y-2 rounded-md bg-red-50 px-4 py-3 text-sm text-red-900">
      <p><b>In danger now:</b> police and ambulance <Tel n="112" />. If somebody may harm themselves, stay on the phone and ask a person near them to stay with them.</p>
      {(!type || type === "ragging") && <p><b>Ragging:</b> the national anti-ragging helpline <Tel n="1800-180-5522" />, day and night, or <Out href="https://www.antiragging.in">antiragging.in</Out>. The head of the college must <Out href="https://iitg.ac.in/acad/admission/fresher/UGC-regulations-2009.pdf">report it to the police within 24 hours</Out> when it is a crime.</p>}
      {(!type || type === "harassment") && <p><b>Harassment:</b> women&rsquo;s helpline <Tel n="181" />. For sexual harassment, the student can also give a written complaint to the college&rsquo;s Internal Committee, <Out href="https://womensforum.iitm.ac.in/assets/images/ICC-FINAL.pdf">within 3 months</Out>. The student decides. Never push.</p>}
      {(!type || type === "stress") && <p><b>Stress:</b> Tele MANAS gives free help for the mind day and night, also in Telugu: <Tel n="14416" />.</p>}
      <p>The wing never replaces the police, the college or a doctor.</p>
    </div>
  );
}

const CollegeField = ({ c, colleges, needed, onChange }: { c?: string; colleges: Names; needed: boolean; onChange?: (v: string) => void }) => (
  <>
    <Field label={needed ? "College" : "College, if the student wants to say it"}><input name="college" required={needed} minLength={3} maxLength={120} list="student-colleges" defaultValue={c} onChange={onChange && ((e) => onChange(e.target.value))} autoComplete="off" className={wide} /></Field>
    <datalist id="student-colleges">{colleges.map((x) => <option key={`${x.district}${x.name}`} value={x.name}>{x.district}</option>)}</datalist>
  </>
);

const Words = ({ c, type }: { c?: Pick<StudentCase, "title" | "summary">; type: StudentType }) => (
  <>
    {!isPrivate({ type }) && <Field label="The problem, in a few words" hint="Without names, because it shows in lists"><input name="title" required minLength={3} maxLength={120} defaultValue={c?.title} placeholder={type === "fees" ? "Fee money not paid for the second year" : type === "bus" ? "No bus after 5 in the evening" : ""} className={wide} /></Field>}
    <Field label="Short details" hint={`${NEVER} For a student below 18, do not write the student's name.`}><textarea name="summary" rows={3} maxLength={2000} defaultValue={c?.summary} className={wide} /></Field>
  </>
);

/** Who the person is, the line that is read to them, and their name and number. */
function PersonFields() {
  const [who, setWho] = useState<Caller | "">("");
  return (
    <>
      <fieldset>
        <legend className="text-sm font-semibold">Whose name do we write? Ask the age first.</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["student", "parent"] as const).map((k) => (
            <label key={k} className={cx("flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium", who === k ? "border-teal-700 bg-teal-50" : "border-line bg-white")}>
              <input type="radio" name="who" value={k} required checked={who === k} onChange={() => setWho(k)} className="accent-teal-700" />{callers[k]}
            </label>
          ))}
        </div>
        {who === "parent" && <p className="mt-2 rounded-md bg-gold-50 px-4 py-3 text-sm">Speak to the parent. Write only the parent&rsquo;s name and number, and nothing that names the student.</p>}
      </fieldset>
      <div className="space-y-3 rounded-lg border border-gold-500 bg-gold-50 p-4">
        <p className="text-sm font-semibold">Read this aloud before you write the name</p>
        <p lang="te" className="text-[15px]">{agreeLine.te}</p>
        <p className="text-sm text-muted">{agreeLine.en}</p>
        <label className={check}><input type="checkbox" name="agreed" required className={box} />The person agreed.</label>
        <label className={check}><input type="checkbox" name="adult" required className={box} />The person whose name I write is 18 or older.</label>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={who === "parent" ? "Parent's name" : "Name"}><input name="name" required maxLength={100} autoComplete="off" className={wide} /></Field>
        <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} autoComplete="off" className={wide} /></Field>
      </div>
    </>
  );
}

export function StudentsNew() {
  const d = useView("admin.studentsdesk");
  const { me: u } = useView("admin.panel");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const careOnly = u.role === "students_care";
  const onlyPrivate = careOnly || params.get("type") === "private";
  const [type, setType] = useState<StudentType | "">("");
  const [college, setCollege] = useState("");
  const [saved, setSaved] = useState(false);
  const stop = d.states.filter((x) => x.election).map((x) => x.state);
  // Students of one college with the same problem share one record.
  const same = type && !isPrivate({ type }) && college.trim().length > 2
    ? d.cases.filter((c) => !c.closed && wingOpen(c) && c.type === type && c.college && collegeKey({ ...c, name: c.college }) === collegeKey({ ...c, name: college })) : [];
  return (
    <div className="pb-8">
      <StudentsHead title={type && isPrivate({ type }) ? "New private record" : "New help call"} sub="Write it down while the person is on the phone." actions={<Link href={STUDENTS} className={cx(btn, secondary)}>Back to Today</Link>} />
      {!d.on ? <WingNotOn /> : !d.canAdd ? <Card><p className="text-sm">Only the wing writes down new calls.</p></Card> : saved ? (
        <Card className="max-w-3xl"><p className="text-sm font-semibold">Saved. The safety and care in-charge will call back today.</p><p className="mt-1 text-sm text-muted">The record is closed now, also for you. Phone the safety and care in-charge too: the control room cannot ring anyone.</p><button type="button" onClick={() => { setSaved(false); setType(""); }} className={cx(btn, secondary, "mt-4")}>Write down another call</button></Card>
      ) : (
        <Card className="max-w-4xl">
          <ActForm run={addStudentCase} button="Save the call" keep onDone={(r) => (r.id ? navigate(`${STUDENTS}/problems/${r.id}`) : setSaved(true))} className="space-y-5">
            <Field label="What is it about?" hint={onlyPrivate ? "The record will be closed: only the safety and care in-charges and the Wing President can open it." : "Other public problems go to the Grievance desk: ask the person to use Report a problem on the website."}>
              <select name="type" required value={type} onChange={(e) => setType(e.target.value as StudentType)} className={cx(wide, "md:w-1/2")}>
                <option value="" disabled>Choose</option>
                {!onlyPrivate && <optgroup label="Help calls">{callTypes.map((k) => <option key={k} value={k}>{studentTypes[k]}</option>)}</optgroup>}
                <optgroup label="Private help (closed record)">{privateTypes.map((k) => <option key={k} value={k}>{studentTypes[k]}</option>)}</optgroup>
              </select>
            </Field>
            {type !== "" && studentPaused.includes(type) && stop.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm">Election time is on in {stateNames(stop)}. No names are taken there for this problem. Tell the person which office to go to.</p>}
            {type !== "" && (
              <>
                {isPrivate({ type }) && <OfficialHelp type={type} />}
                <CollegeField colleges={d.colleges} needed={!isPrivate({ type })} onChange={setCollege} />
                {same.length > 0 && (
                  <div className="rounded-md bg-gold-50 px-4 py-3 text-sm">
                    <p><b>This college already has the same kind of problem open.</b> If it is the same one, add this student there and do not start a new record.</p>
                    <ul className="mt-1">{same.map((c) => !c.closed && <li key={c.id}><Link href={`${STUDENTS}/problems/${c.id}`} className="font-semibold text-teal-700 underline">{c.caseNo} · {c.title}, {c.district}</Link></li>)}</ul>
                  </div>
                )}
                <PersonFields />
                <PlaceFields constituencies={d.constituencies} mandal="known" village="none" />
                <Words type={type} />
              </>
            )}
          </ActForm>
        </Card>
      )}
    </div>
  );
}

/** The other students of the college with the same problem. */
function SameProblemCard({ d }: { d: Data }) {
  const { c, manage } = d;
  const [add, setAdd] = useState(false);
  const open = wingOpen(c);
  if (isPrivate(c) || c.erasedAt || (!open && !c.others.length)) return null;
  return (
    <Card title={`Others with the same problem (${c.others.length})`} actions={open && !add && <button type="button" onClick={() => setAdd(true)} className={textLink}>Add one more</button>}>
      {c.others.length > 0 && (
        <ul className="-mt-2 mb-3">
          {c.others.map((o) => (
            <li key={o.id} className="flex flex-wrap items-end gap-x-4 border-b border-line last:border-0">
              <div className="min-w-0 flex-1 [&>div]:border-0"><Line label={o.who === "parent" ? "Parent" : "Student"} name={o.name} mobile={o.mobile} note={`Agreed on ${fmtDate(o.agreedAt)}, written down by ${o.by}`} /></div>
              {manage && <ActForm run={leaveStudentCase} hidden={{ id: c.id, other: o.id }} button="Remove" tone="link" ask={`Remove ${o.name} and the number for good?`} className="pb-3" />}
            </li>
          ))}
        </ul>
      )}
      {add && open ? (
        <ActForm run={joinStudentCase} hidden={{ id: c.id }} button="Add to this record" keep onDone={() => setAdd(false)} className="space-y-4" extra={<button type="button" onClick={() => setAdd(false)} className={cx(btn, secondary)}>Cancel</button>}><PersonFields /></ActForm>
      ) : c.others.length === 0 && <p className="text-sm text-muted">When another student of the same college calls about this, add them here. One answer then serves all of them.</p>}
    </Card>
  );
}

/** One problem, from the call to the answer. What is shown depends on the person: see studentAccess in src/lib/students.ts. */
export function StudentsCase() {
  const { id } = useParams();
  const now = useNow();
  const d = useView("admin.studentcase", { id });
  const { c, manage } = d;
  const [edit, setEdit] = useState(false);
  const open = wingOpen(c);
  const today = dayIST(now);
  const closed = isPrivate(c);
  const all = 1 + c.others.length;
  return (
    <div className="pb-8">
      <StudentsHead eyebrow={c.caseNo} title={c.title} sub={[closed ? "Private help" : studentTypes[c.type], c.college, placeOf(c), c.constituency && `${c.constituency} constituency`, states[c.state].en].filter(Boolean).join(" · ")} actions={<><Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} /><Link href={`${STUDENTS}/${closed ? "private" : "calls"}`} className={cx(btn, secondary)}>Back to the list</Link></>} />
      <Steps list={steps.map((label) => ({ label }))} at={stepOf({ status: c.status, answered: !!c.answer })} />
      <div className="mb-6 flex flex-wrap items-center gap-2 empty:hidden">
        {all > 1 && <Pill tone="teal">{all} students</Pill>}
        {!c.erasedAt && <Pill tone={c.who === "ask" ? "gold" : "grey"}>{callers[c.who]}</Pill>}
        {d.waits && <Pill tone={d.waits.late ? "red" : "gold"}>{d.waits.text}</Pill>}
        {closed && <Pill tone="grey"><Lock className="mr-1 size-3.5 self-center" />Closed record</Pill>}
      </div>
      {closed && open && <div className="mb-6"><OfficialHelp type={c.type} /></div>}
      {c.who === "ask" && open && <p className="mb-6 rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Ask the age first.</b> This came from the Grievance desk. If the student is below 18, speak to a parent. {manage ? "Then choose Correct in Details." : "Then ask your district or state head to correct the record."} If the student wrote it alone, a head removes the details on this page.</p>}

      <div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card title="Details" actions={manage && open && !edit && <button type="button" onClick={() => setEdit(true)} className={textLink}>Correct</button>}>
            {edit && open ? (
              <ActForm run={editStudentCase} hidden={{ id: c.id }} button="Save" keep className="space-y-4" onDone={() => setEdit(false)} extra={<button type="button" onClick={() => setEdit(false)} className={cx(btn, secondary)}>Cancel</button>}>
                <Field label="Whose name is written here"><select name="who" required defaultValue={c.who} className={wide}>{Object.entries(callers).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <CollegeField c={c.college} colleges={d.colleges} needed={!closed} />
                <PlaceFields p={c} constituencies={d.constituencies} mandal="known" village="none" />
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
          <SameProblemCard d={d} />
          <DiaryCard d={d} run={addStudentLine} placeholder={closed ? "Call the student again" : "Go to the office with the student"} />
          <FilesCard d={d} path="/api/admin/students-files" add={addStudentFile} remove={removeStudentFile} placeholder={closed ? "Copy of the complaint" : "Letter to the college"} />
        </div>

        <div className="min-w-0 space-y-6">
          <NextDateCard c={c} today={today} />
          <PeopleCard d={d} who={c.who === "parent" ? "Parent" : "Student"} />
          <GiveCard d={d} run={giveStudentCase} today={today} hint={closed ? "Only somebody the student agrees to. The name of the student is not sent" : "For example the constituency's fees and hostels in-charge"} />
          <AnswerCards d={d} answer={answerStudentCase} close={closeStudentCase} reopen={reopenStudentCase} said={closed ? "What was done, and what the college, police or doctor said" : "What the office or the college said"} isPrivate={closed} told={all > 1 ? `I told all ${all} of them` : "I told the person"} />
          <ForgetCard d={d} run={eraseStudentPerson} what={`${all > 1 ? "names and numbers of all " + all : "name, number"}, college, words, diary and files`} />
        </div>
      </div>
    </div>
  );
}
