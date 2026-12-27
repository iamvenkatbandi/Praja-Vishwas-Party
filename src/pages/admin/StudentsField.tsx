import { useState } from "react";
import { useSearchParams } from "react-router";
import { ExternalLink, Plus } from "lucide-react";
import Link from "@/components/Link";
import { addVoterHelp, checkStudentDate, collegeStandIn, deleteCollege, deleteStudentDate, deleteVoterHelp, saveCollege, saveStudentDate, spokeCollege } from "@/actions";
import { useView } from "@/lib/api";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { collegeRules, dateKinds, isOfficial, readyMessage, teamAllowed, type CollegeRule, type DateKind, type StudentNumbers } from "@/lib/students";
import { monthName } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, DayPill, Pill } from "./legalParts";
import { CopyText, PrintButton } from "./reportParts";
import { ExamTime, STUDENTS, StudentsHead, stateNames } from "./studentsParts";
import { PlaceFields, WingNotOn, box, check, placeOf, textLink, wide } from "./wingParts";
import { Card, StatCard, btn, cx, fmtDate, primary, secondary } from "./ui";

/* Last dates, colleges, new voters and the month in numbers. */

const Cancel = ({ go }: { go: () => void }) => <button type="button" onClick={go} className={cx(btn, secondary)}>Cancel</button>;
const Add = ({ go, children }: { go: () => void; children: string }) => <button type="button" onClick={go} className={cx(btn, primary)}><Plus className="size-4" /> {children}</button>;
const ExamNote = ({ d }: { d: { exams: ViewData<"admin.studentvoters">["exams"] } }) => d.exams.list.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm">Exam time in {stateNames(d.exams.list)}: this work is not shown there now.</p>;

/* ---------- last dates ---------- */

type Dates = ViewData<"admin.studentdates">;
type DateRow = Dates["dates"][number];

function DateForm({ x, d, done }: { x?: DateRow; d: Dates; done: () => void }) {
  const { me: u } = useView("admin.panel");
  return (
    <ActForm run={saveStudentDate} hidden={x ? { id: x.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="What the date is for" hint="In English"><input name="title" required minLength={3} maxLength={160} defaultValue={x?.title} placeholder="Post-matric scholarship, new applications" className={wide} /></Field>
        <Field label="The same in Telugu" hint="Used in the Telugu message"><input name="titleTe" lang="te" maxLength={160} defaultValue={x?.titleTe} className={wide} /></Field>
        <Field label="Kind"><select name="kind" required defaultValue={x?.kind ?? ""} className={wide}><option value="" disabled>Choose</option>{Object.entries(dateKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        {!u.scopeState && <Field label="State"><select name="state" required defaultValue={x?.state ?? ""} className={wide}><option value="" disabled>Choose</option><option value="AP">{states.AP.en}</option><option value="TG">{states.TG.en}</option>{d.both && <option value="both">Both states</option>}</select></Field>}
        <Field label="Last date"><input name="lastDay" type="date" required min={d.today} defaultValue={x?.lastDay} className={wide} /></Field>
        <Field label="Official page" hint="Of the government, board or university. Not a news site"><input name="link" type="url" required maxLength={500} pattern="https://.*" defaultValue={x?.link} placeholder="https://" className={wide} /></Field>
      </div>
      <label className={check}><input type="checkbox" name="looked" required className={box} />I looked at the official page today, and this date is there.</label>
    </ActForm>
  );
}

function DateItem({ x, d }: { x: DateRow; d: Dates }) {
  const [edit, setEdit] = useState(false);
  const over = x.lastDay < d.today;
  const m = readyMessage(x);
  if (edit) return <li className="py-4"><DateForm x={x} d={d} done={() => setEdit(false)} /></li>;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{x.title}</p>
          <p className="text-[13px] text-muted">{dateKinds[x.kind]} · {x.state === "both" ? "Both states" : states[x.state].en} · Last date {fmtDay(x.lastDay)}</p>
          <p className={cx("text-[13px]", x.recheck ? "font-medium text-gold-600" : "text-muted")}>Looked up by {x.checkedBy}, {fmtDate(x.checkedAt)}{x.recheck && ". Look it up again: last dates often move"}</p>
        </div>
        {!isOfficial(x.link) && <Pill tone="gold">Is this page official?</Pill>}
        {over ? <Pill tone="grey">Over</Pill> : <DayPill day={x.lastDay} today={d.today} />}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        <a href={x.link} target="_blank" rel="noopener noreferrer" className={cx(textLink, "inline-flex items-center gap-1")}><ExternalLink className="size-3.5" /> Official page</a>
        {!over && (
          <details className="group order-last w-full text-sm">
            <summary className={cx("cursor-pointer", textLink)}>Ready message</summary>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {([["te", "Telugu"], ["en", "English"]] as const).map(([k, label]) => (
                <div key={k} className="rounded-lg border border-line p-3">
                  <p className="text-[13px] text-muted">{label}</p>
                  <p lang={k} className="my-2 whitespace-pre-line break-words">{m[k]}</p>
                  <CopyText text={m[k]} />
                </div>
              ))}
            </div>
            <p className="mt-2 text-[13px] text-muted">Copy it and send it by hand. The control room sends nothing.</p>
          </details>
        )}
        {x.canEdit && (
          <>
            {!over && <ActForm run={checkStudentDate} hidden={{ id: x.id }} button="I looked: still the same" tone="link" className="flex flex-wrap items-center gap-2" />}
            <button type="button" onClick={() => setEdit(true)} className={textLink}>Change</button>
            <ActForm run={deleteStudentDate} hidden={{ id: x.id }} button="Delete" tone="link" ask="Delete this date for good?" className="flex flex-wrap items-center gap-2" />
          </>
        )}
      </div>
    </li>
  );
}

export function StudentsDates() {
  const d = useView("admin.studentdates");
  const [adding, setAdding] = useState(false);
  const [show, setShow] = useState<DateKind | "over" | "">("");
  const over = (x: DateRow) => x.lastDay < d.today;
  const fits = (x: DateRow, k: typeof show) => (k === "over" ? over(x) : !over(x) && (!k || x.kind === k));
  const list = d.dates.filter((x) => fits(x, show));
  return (
    <div className="pb-8">
      <StudentsHead title="Dates" sub="Last dates for scholarships, fees, exams and admissions, each with a ready message and its official page." actions={d.canEdit && !adding && <Add go={() => setAdding(true)}>Add a date</Add>} />
      {!d.on ? <WingNotOn /> : (
        <div className="space-y-6">
          {adding && <Card title="New last date"><DateForm d={d} done={() => setAdding(false)} /></Card>}
          <Card title={`Last dates (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={[...(Object.keys(dateKinds) as DateKind[]).map((k) => ({ key: k, label: dateKinds[k], count: d.dates.filter((x) => fits(x, k)).length })), { key: "over" as const, label: "Over", count: d.dates.filter(over).length }]} />}>
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((x) => <DateItem key={x.id} x={x} d={d} />)}</ul> : <p className="text-sm text-muted">{d.dates.length ? "No dates here." : d.canEdit ? "No dates yet. Add the first one from an official page." : "No dates yet. The State Students Head adds them."}</p>}
          </Card>
        </div>
      )}
    </div>
  );
}

/* ---------- colleges ---------- */

type Colleges = ViewData<"admin.studentcolleges">;
type CollegeRow = Colleges["colleges"][number];

const YearField = ({ label, name, value, needed }: { label: string; name: string; value?: number; needed: boolean }) => {
  const from = +dayIST().slice(0, 4);
  return <Field label={label}><select name={name} required={needed} defaultValue={value && value >= from ? value : ""} className={wide}><option value="">Choose</option>{Array.from({ length: 8 }, (_, i) => <option key={i}>{from + i}</option>)}</select></Field>;
};

function CollegeForm({ c, d, done }: { c?: Partial<CollegeRow>; d: Colleges; done: () => void }) {
  const [rule, setRule] = useState<CollegeRule>(c?.rule ?? "ask");
  const [leader, setLeader] = useState(c?.leader ?? "");
  const [standIn, setStandIn] = useState(c?.standIn ?? "");
  return (
    <ActForm run={saveCollege} hidden={c?.id ? { id: c.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <Field label="Name of the college"><input name="name" required minLength={3} maxLength={120} defaultValue={c?.name} className={wide} /></Field>
      <PlaceFields p={c} constituencies={d.constituencies} mandal="known" village="none" />
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="The college's own rule on student groups" hint="Ask this before a team is added"><select name="rule" required value={rule} onChange={(e) => setRule(e.target.value as CollegeRule)} className={wide}>{Object.entries(collegeRules).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="What the rule says" hint="For example no flags, or who gives permission"><input name="ruleNote" maxLength={300} defaultValue={c?.ruleNote} className={wide} /></Field>
      </div>
      {teamAllowed(rule) ? (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="College Student Leader" hint="Leave empty if there is no team yet"><input name="leader" maxLength={100} value={leader} onChange={(e) => setLeader(e.target.value)} autoComplete="off" className={wide} /></Field>
            <Field label="Leader's mobile"><input name="mobile" type="tel" required={!!leader} maxLength={20} defaultValue={c?.mobile} autoComplete="off" className={wide} /></Field>
            <YearField label="Year the leader passes out" name="passOut" value={c?.passOut} needed={!!leader} />
            <Field label="Stand-in, from a junior year"><input name="standIn" maxLength={100} value={standIn} onChange={(e) => setStandIn(e.target.value)} autoComplete="off" className={wide} /></Field>
            <Field label="Stand-in's mobile"><input name="standInMobile" type="tel" required={!!standIn} maxLength={20} defaultValue={c?.standInMobile} autoComplete="off" className={wide} /></Field>
            <YearField label="Year the stand-in passes out" name="standInPassOut" value={c?.standInPassOut} needed={!!standIn} />
            <Field label="People in the team" hint="With the leader"><input name="people" type="number" inputMode="numeric" required={!!leader} min={1} max={999} defaultValue={c?.people} className={wide} /></Field>
            <Field label="How many are women"><input name="women" type="number" inputMode="numeric" min={0} max={999} defaultValue={c?.women} className={wide} /></Field>
          </div>
          {(leader || standIn) && <label className={check}><input type="checkbox" name="agreed" required className={box} />They are 18 or older and agree that we keep their names and numbers.</label>}
        </>
      ) : <p className="rounded-md bg-gold-50 px-4 py-3 text-sm">{rule === "no" ? "No team is added here. Students of this college can still call the helpline." : "First ask the college's rule. Then the team can be added."}{c?.leader && <b> Saving now removes the team that is written here.</b>}</p>}
    </ActForm>
  );
}

function CollegeItem({ c, d }: { c: CollegeRow; d: Colleges }) {
  const [edit, setEdit] = useState(false);
  if (edit) return <li className="py-4"><CollegeForm c={c} d={d} done={() => setEdit(false)} /></li>;
  const last = c.days[0];
  const ago = last ? -daysTo(last, d.today) : 0;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{c.name}</p>
          <p className="text-[13px] text-muted">{[placeOf(c), c.constituency && `${c.constituency} constituency`].filter(Boolean).join(" · ")}</p>
          <p className="text-[13px] text-muted">{collegeRules[c.rule]}{c.ruleNote && `: ${c.ruleNote}`}</p>
        </div>
        {c.leaving && <Pill tone="red">Leader passes out in {c.passOut}</Pill>}
        {c.leader ? <Pill tone={c.quiet ? "gold" : "teal"}>{c.quiet ? `Quiet for ${ago} days` : ago < 1 ? "Active today" : `Active ${ago} day${ago === 1 ? "" : "s"} ago`}</Pill> : <Pill tone="grey">No team</Pill>}
      </div>
      {c.leader && (
        <div className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <p className="flex flex-wrap items-center gap-x-3"><span><span className="text-muted">Leader:</span> <b>{c.leader}</b>, until {c.passOut}</span><CallLink mobile={c.mobile}>{c.mobile}</CallLink></p>
          <p className="flex flex-wrap items-center gap-x-3">{c.standIn ? <><span><span className="text-muted">Stand-in:</span> <b>{c.standIn}</b>, until {c.standInPassOut}</span><CallLink mobile={c.standInMobile}>{c.standInMobile}</CallLink></> : <span className="font-medium text-gold-600">No stand-in yet. Choose one from a junior year.</span>}</p>
          <p className="text-[13px] text-muted">{c.people} in the team{c.women !== undefined && `, ${c.women} of them women`}</p>
        </div>
      )}
      {c.leaving && <p className="mt-2 text-[13px]">Thank the leader, and tell them about the Youth Wing: it is for people of 18 to 35 who are not studying.</p>}
      <div className="mt-2 flex flex-wrap items-center gap-4">
        {c.leader && <ActForm run={spokeCollege} hidden={{ id: c.id }} button="Spoke today" tone="secondary" className="flex flex-wrap items-center gap-2" />}
        {c.standIn && <ActForm run={collegeStandIn} hidden={{ id: c.id }} button="Stand-in takes over" tone={c.leaving ? "secondary" : "link"} ask={`Make ${c.standIn} the leader? The name and number of ${c.leader} are removed.`} className="flex flex-wrap items-center gap-2" />}
        <button type="button" onClick={() => setEdit(true)} className={textLink}>Change</button>
        <ActForm run={deleteCollege} hidden={{ id: c.id }} button="Remove" tone="link" ask={`Remove ${c.name} from the list?`} className="flex flex-wrap items-center gap-2" />
      </div>
    </li>
  );
}

type CollegeShow = "team" | "none" | "quiet" | "leaving";
export function StudentsColleges() {
  const d = useView("admin.studentcolleges");
  const [adding, setAdding] = useState<Partial<CollegeRow> | null>(null);
  const [show, setShow] = useState<CollegeShow | "">("");
  const fits = (c: CollegeRow, k: CollegeShow | "") => !k || (k === "team" ? !!c.leader : k === "none" ? !c.leader : k === "quiet" ? c.quiet : c.leaving);
  const count = (k: CollegeShow) => d.colleges.filter((c) => fits(c, k)).length;
  const list = d.colleges.filter((c) => fits(c, show));
  const labels: Record<CollegeShow, string> = { team: "With a team", none: "No team", quiet: "Quiet", leaving: "Passing out" };
  return (
    <div className="pb-8">
      <StudentsHead title="Colleges" sub="Each college's own rule, its team and stand-in, and the year the leader passes out. They have no login: phone them." actions={d.on && !d.exams.all && !adding && <Add go={() => setAdding({})}>Add a college</Add>} />
      {!d.on ? <WingNotOn /> : d.exams.all ? <ExamTime /> : (
        <div className="space-y-6">
          <ExamNote d={d} />
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard label="Colleges with a team" value={count("team")} hint={`of ${d.colleges.length} in this list`} />
            <StatCard label="Quiet for a month" value={count("quiet")} hint="nobody spoke to them for more than 30 days" />
            <StatCard label="Leaders passing out" value={count("leaving")} hint="listed from May" />
            <StatCard label="Without a stand-in" value={d.colleges.filter((c) => c.leader && !c.standIn).length} />
          </div>
          {adding && <Card title="New college"><CollegeForm key={adding.name} c={adding} d={d} done={() => setAdding(null)} /></Card>}
          <Card title={`Colleges (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(labels) as CollegeShow[]).map((k) => ({ key: k, label: labels[k], count: count(k) }))} />}>
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((c) => <CollegeItem key={c.id} c={c} d={d} />)}</ul> : <p className="text-sm text-muted">{d.colleges.length ? "None here." : "No colleges yet. Add the first one, with its own rule on student groups."}</p>}
          </Card>
          {d.fromMap.length > 0 && (
            <Card title={`On the team map, not in this list yet (${d.fromMap.length})`}>
              <ul className="-my-3 divide-y divide-line">
                {d.fromMap.map(({ id, ...t }) => (
                  <li key={id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-52 flex-1"><p className="font-semibold">{t.name}</p><p className="text-[13px] text-muted">{[t.leader, `${t.constituency} constituency`, t.district].filter(Boolean).join(" · ")}</p></div>
                    <button type="button" onClick={() => { setAdding(t); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={cx(btn, secondary)}>Add with its rule</button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- new voters ---------- */

export function StudentsVoters() {
  const d = useView("admin.studentvoters");
  const [adding, setAdding] = useState(false);
  return (
    <div className="pb-8">
      <StudentsHead title="New voters" sub="How many students were helped with the voter form. Only numbers, no names." actions={d.on && !d.exams.all && !adding && <Add go={() => setAdding(true)}>Write a number</Add>} />
      {!d.on ? <WingNotOn /> : d.exams.all ? <ExamTime /> : (
        <div className="space-y-6">
          <ExamNote d={d} />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <StatCard label={`Helped in ${monthName(d.today.slice(0, 7))}`} value={d.month} tone={d.month ? "dark" : "default"} />
            <StatCard label="Helped in all" value={d.total} />
          </div>
          <Card title="Helping with the form">
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              <li>A new voter fills Form 6 on <a href="https://voters.eci.gov.in" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">voters.eci.gov.in</a>. The Election Commission&rsquo;s helpline is <a href="tel:1950" className="font-semibold text-teal-700 underline">1950</a>.</li>
              <li>The student must be 18 on 1 January, 1 April, 1 July or 1 October.</li>
              <li>The student fills the form. Never keep a copy, a photo or a password.</li>
              <li>Never ask who the student votes for, and never give anything for filling the form.</li>
            </ul>
          </Card>
          {adding && (
            <Card title="Students helped on one day">
              <ActForm run={addVoterHelp} button="Save" keep onDone={() => setAdding(false)} className="space-y-4" extra={<Cancel go={() => setAdding(false)} />}>
                <div className="grid gap-3 md:grid-cols-3">
                  <Field label="Day"><input name="day" type="date" required max={d.today} defaultValue={d.today} className={wide} /></Field>
                  <Field label="Students helped"><input name="helped" type="number" inputMode="numeric" required min={1} max={5000} className={wide} /></Field>
                  <Field label="College, if it was at one"><input name="college" maxLength={120} list="voter-colleges" autoComplete="off" className={wide} /></Field>
                  <datalist id="voter-colleges">{d.colleges.map((x) => <option key={`${x.district}${x.name}`} value={x.name}>{x.district}</option>)}</datalist>
                </div>
                <PlaceFields constituencies={d.constituencies} mandal="none" village="none" />
              </ActForm>
            </Card>
          )}
          <div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
            <Card title="Day by day">
              {d.list.length ? (
                <ul className="-my-3 divide-y divide-line">
                  {d.list.map((v) => (
                    <li key={v.id} className="flex flex-wrap items-center gap-3 py-3">
                      <span className="w-14 font-display text-xl font-semibold tabular-nums">{v.helped}</span>
                      <div className="min-w-48 flex-1"><p className="text-sm font-semibold">{v.college || v.constituency || v.district}</p><p className="text-[13px] text-muted">{[fmtDay(v.day), v.college && v.constituency, v.district, v.by].filter(Boolean).join(" · ")}</p></div>
                      <ActForm run={deleteVoterHelp} hidden={{ id: v.id }} button="Delete" tone="link" ask="Delete this number for good?" className="flex flex-wrap items-center gap-2" />
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">No numbers yet.</p>}
            </Card>
            {d.districts.length > 1 && <Card title="By district"><dl className="divide-y divide-line">{d.districts.map((x) => <div key={x.district} className="flex justify-between py-2 text-sm"><dt>{x.district}</dt><dd className="font-semibold tabular-nums">{x.helped}</dd></div>)}</dl></Card>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- monthly report ---------- */

const of = (n: number, all: number) => (all ? `${n} of ${all}` : "None");
const five = (n: StudentNumbers) => [
  ["Problems answered in 7 days", of(n.answered, n.answeredOf)],
  ["Students helped with late fee money", n.fees],
  ["Students helped with the voter form", n.voters],
  ["Colleges with an active team", n.colleges],
  ["Women in the college teams", of(n.women, n.people)],
] as const;

export function StudentsReport() {
  const [params, setParams] = useSearchParams();
  const d = useView("admin.studentsreport", { month: params.get("month") ?? undefined });
  const go = (month: string) => setParams({ month });
  const area = d.area === "AP" || d.area === "TG" ? states[d.area].en : d.area || "Both states";
  const month = monthName(d.month);
  const more = [["New calls", d.total.calls], ["Closed", d.total.closed], ...(d.late === null ? [] : [["Late now", d.late]])] as [string, number][];
  const text = [
    `Students Wing monthly report, ${area}`, `${month}${d.current ? " (so far)" : ""}`, "", ...five(d.total).map(([k, v]) => `${k}: ${v}`), "", ...more.map(([k, v]) => `${k}: ${v}`),
    ...(d.districts.length > 1 ? ["", ...d.districts.map((x) => `${x.district}: ${five(x).map(([, v]) => v).join(" | ")}`)] : []),
  ].join("\n");
  const th = "px-3 py-2 text-right first:text-left";
  return (
    <div className="pb-8">
      <StudentsHead title="Monthly report" sub={`${area} · ${month}${d.current ? " (so far)" : ""}`} actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          {d.previous && <button type="button" onClick={() => go(d.previous!)} className={cx(btn, secondary)}>Month before</button>}
          {d.next && <button type="button" onClick={() => go(d.next!)} className={cx(btn, secondary)}>Month after</button>}
          {d.on && <><CopyText text={text} /><PrintButton /></>}
        </div>
      } />
      {!d.on ? <WingNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">{five(d.total).map(([k, v]) => <StatCard key={k} label={k} value={v} />)}</div>
          <p className="text-sm text-muted">{more.map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>
          <Card title="By district">
            {d.districts.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-line text-[13px] text-muted"><tr>{["District", "Answered in 7 days", "Fee money", "Voter form", "Active colleges", "Women", "New calls"].map((h) => <th key={h} className={cx(th, "font-medium")}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-line tabular-nums">{d.districts.map((x) => <tr key={`${x.state}${x.district}`}><td className={cx(th, "font-semibold")}>{x.district}</td>{five(x).map(([k, v]) => <td key={k} className={th}>{v}</td>)}<td className={th}>{x.calls}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <p className="text-sm text-muted">Nothing was written down in this month.</p>}
          </Card>
          <p className="text-[13px] text-muted">Only numbers, so it can be shared with the party&rsquo;s leaders. It is made from the records by itself. A problem counts once it is answered or its 7 days are over. The number of women is as the teams are today, also for an older month. Private help is not counted here. <Link href={`${STUDENTS}/colleges`} className="font-semibold text-teal-700 underline print:hidden">See the colleges</Link></p>
        </div>
      )}
    </div>
  );
}
