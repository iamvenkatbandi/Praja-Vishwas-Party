import { useState } from "react";
import { CalendarClock, IndianRupee, LifeBuoy, Lock, PhoneCall } from "lucide-react";
import Link from "@/components/Link";
import { setStudentElection, setStudentExams } from "@/actions";
import { useView } from "@/lib/api";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { callTypes, dateKinds, studentTypes, type StudentType } from "@/lib/students";
import { monthName, wingOpen } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { StatusFilter } from "./deskParts";
import { ActForm, DayPill, Pill, useNow } from "./legalParts";
import { NewStudentCall, STUDENTS, StudentRowItem, StudentsHead, stateNames, type StudentRow } from "./studentsParts";
import { ClosedNote, WingNotOn, listLink, placeOf } from "./wingParts";
import { PassedNote } from "./wingPassParts";
import { Card, StatCard, cx, input } from "./ui";

type Desk = ViewData<"admin.studentsdesk">;
const share = (n: number, of: number) => (of ? `${n} of ${of}` : "None yet");

function ActionRow({ c, today }: { c: StudentRow; today: string }) {
  return (
    <li>
      <Link href={`${STUDENTS}/problems/${c.id}`} className={listLink}>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{c.caseNo} · {c.closed ? "Private record" : c.title}</span>
          {!c.closed && <span className="block text-[13px] text-muted">{[c.college, placeOf(c), c.people > 1 && `${c.people} students`, c.holder].filter(Boolean).join(" · ")}</span>}
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.waits ? <Pill tone={c.waits.late ? "red" : "gold"}>{c.waits.late ? "Late" : c.closed ? "Today" : "Waiting"}</Pill> : c.nextDate && <DayPill day={c.nextDate} today={today} />}
      </Link>
    </li>
  );
}

function FiveNumbers({ n, month }: { n: NonNullable<Desk["five"]>; month: string }) {
  const list = [
    [share(n.answered, n.answeredOf), "Problems answered in 7 days"], [n.fees, "Students helped with late fee money"], [n.voters, "Students helped with the voter form"],
    [n.colleges, "Colleges with an active team"], [share(n.women, n.people), "Women in the college teams"],
  ];
  return (
    <Card title={`The wing's 5 numbers, ${monthName(month)}`}>
      <dl className="grid gap-4 sm:grid-cols-3 xl:grid-cols-5">
        {list.map(([v, k]) => <div key={k} className="flex flex-col"><dt className="order-2 text-[13px] text-muted">{k}</dt><dd className="font-display text-xl font-semibold tabular-nums">{v}</dd></div>)}
      </dl>
    </Card>
  );
}

/** Exam time and election time of each state. */
function TimesCard({ d }: { d: Desk }) {
  const list = d.states.filter((x) => x.canSet);
  if (!list.length) return null;
  return (
    <Card title="Exam time and election time">
      <p className="text-sm"><b>Exam time</b> hides the party work (Colleges and New voters) and keeps only study help. It is on automatically from February to April.</p>
      <p className="mt-2 text-sm"><b>Election time</b> stops taking names for fee money and scholarships. In the 2024 election the Election Commission told parties to <a href="https://pib.gov.in/PressReleasePage.aspx?PRID=2019444" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">stop registering people for benefits</a>. A lawyer must confirm what else has to stop.</p>
      <ul className="mt-3 divide-y divide-line">
        {list.map((x) => (
          <li key={x.state} className="py-3 text-sm">
            <p className="font-semibold">{states[x.state].en}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className="w-28">Exam time</span><Pill tone={x.exams ? "gold" : "grey"}>{x.exams ? "On" : "Off"}{x.examsSet === "auto" ? ", automatic" : ""}</Pill>
              <ActForm run={setStudentExams} hidden={{ state: x.state, exams: x.exams ? "off" : "on" }} button={x.exams ? "Switch off" : "Switch on"} tone="secondary" className="flex items-center gap-2" />
              {x.examsSet !== "auto" && <ActForm run={setStudentExams} hidden={{ state: x.state, exams: "auto" }} button="Make it automatic again" tone="link" className="flex items-center gap-2" />}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className="w-28">Election time</span><Pill tone={x.election ? "red" : "grey"}>{x.election ? "On" : "Off"}</Pill>
              <ActForm run={setStudentElection} hidden={{ state: x.state, on: x.election ? "no" : "yes" }} button={x.election ? "Switch off" : "Switch on"} tone="secondary" className="flex items-center gap-2" ask={x.election ? "Is the election over? Names will be taken again." : "Stop taking names for fee money and scholarships in this state?"} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** What needs action now. Coordinators see only the numbers of their area. */
export function StudentsToday() {
  const now = useNow("admin.studentsdesk");
  const d = useView("admin.studentsdesk");
  const { me: u } = useView("admin.panel");
  const today = dayIST(now);
  const n = d.numbers;
  const waiting = d.cases.filter((c) => wingOpen(c) && c.waits).sort((a, b) => Number(b.closed) - Number(a.closed) || Number(b.waits!.late) - Number(a.waits!.late) || a.createdAt.localeCompare(b.createdAt));
  const coming = d.cases.filter((c) => wingOpen(c) && !c.waits && c.nextDate && daysTo(c.nextDate, today) <= 7).sort((a, b) => a.nextDate!.localeCompare(b.nextDate!));
  const privateOpen = d.privateNos.filter((p) => p.open).length;
  const careOnly = u.role === "students_care";
  const exams = d.states.filter((x) => x.exams).map((x) => x.state);
  const elections = d.states.filter((x) => x.election).map((x) => x.state);
  const list = d.dates.length + coming.length + d.recheck + d.quiet + d.leaving + Number(!!d.report);
  const line = (href: string, text: string, pill: string, tone: "gold" | "teal" = "gold") => <li><Link href={`${STUDENTS}/${href}`} className={listLink}><span className="min-w-0 flex-1 font-semibold text-ink">{text}</span><Pill tone={tone}>{pill}</Pill></Link></li>;
  return (
    <div className="pb-8">
      <StudentsHead title="Students Wing" sub="For every student, not only members. For a student below 18, only the parent's name and number are kept." actions={d.canAdd && <NewStudentCall closed={careOnly} />} />
      {!d.on ? <WingNotOn /> : (
        <div className="space-y-6">
          {exams.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Exam time in {stateNames(exams)}.</b> Only study help now, no party work.</p>}
          {elections.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Election time is on in {stateNames(elections)}.</b> No names are taken for fee money and scholarships.</p>}
          <div className={cx("grid grid-cols-2 gap-3", !careOnly && "xl:grid-cols-4")}>
            {careOnly ? (
              <>
                <StatCard label="Call back today" value={n.toCall} icon={<PhoneCall className="size-4" />} tone={n.toCall ? "dark" : "default"} />
                <StatCard label="Private records open" value={n.private} icon={<Lock className="size-4" />} />
              </>
            ) : (
              <>
                <StatCard label="Private help open" value={d.numbersOnly ? n.private : n.private + privateOpen} icon={<Lock className="size-4" />} tone={n.private + privateOpen ? "dark" : "default"} />
                <StatCard label="Waiting for an answer" value={n.waiting} hint="help calls" icon={<LifeBuoy className="size-4" />} />
                <StatCard label="Late fee money" value={n.fees} hint="records open" icon={<IndianRupee className="size-4" />} />
                <StatCard label="Last dates this week" value={n.dates} icon={<CalendarClock className="size-4" />} />
              </>
            )}
          </div>
          {d.numbersOnly ? <p className="text-sm text-muted">These are the numbers for your area. Only the Students Wing can open the records, because they are private.</p> : (
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <Card title={`Needs action now${waiting.length ? ` (${waiting.length})` : ""}`}>
                {waiting.length ? <ul className="divide-y divide-line">{waiting.slice(0, 12).map((c) => <ActionRow key={c.id} c={c} today={today} />)}</ul> : <p className="text-sm text-muted">Nothing is waiting.</p>}
                {waiting.length > 12 && <p className="mt-3 text-[13px] text-muted">{waiting.length - 12} more in <Link href={`${STUDENTS}/${careOnly ? "private" : "calls"}`} className="font-semibold text-teal-700 underline">{careOnly ? "Private help" : "Help calls"}</Link>.</p>}
                <ClosedNote n={privateOpen} what="private record" who="the safety and care in-charges and the Wing President" />
              </Card>
              <Card title="Coming up">
                {list ? (
                  <ul className="divide-y divide-line">
                    {d.dates.map((x) => <li key={x.id}><Link href={`${STUDENTS}/dates`} className={listLink}><span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{x.title}</span><span className="block text-[13px] text-muted">Last date · {dateKinds[x.kind]} · {x.state === "both" ? "Both states" : states[x.state].en}</span></span><DayPill day={x.lastDay} today={today} /></Link></li>)}
                    {d.recheck > 0 && line("dates", `${d.recheck} last date${d.recheck === 1 ? "" : "s"} to look up again`, "Check")}
                    {coming.map((c) => <ActionRow key={c.id} c={c} today={today} />)}
                    {d.leaving > 0 && line("colleges", `${d.leaving} college leader${d.leaving === 1 ? " passes" : "s pass"} out`, "Stand-in takes over")}
                    {d.quiet > 0 && line("colleges", `${d.quiet} college leader${d.quiet === 1 ? "" : "s"} quiet for a month`, "Call them")}
                    {d.report && line(`report?month=${d.report}`, `Monthly report for ${monthName(d.report)}`, "Ready to share", "teal")}
                  </ul>
                ) : <p className="text-sm text-muted">Nothing in the next 7 days.</p>}
              </Card>
            </div>
          )}
          {d.five && <FiveNumbers n={d.five} month={d.month} />}
          <TimesCard d={d} />
        </div>
      )}
    </div>
  );
}

type Show = "open" | "late" | "closed";
const showNames: Record<Show, string> = { open: "Open", late: "Late", closed: "Closed" };

function CaseList({ title, sub, closed }: { title: string; sub: string; closed: boolean }) {
  const now = useNow("admin.studentsdesk");
  const d = useView("admin.studentsdesk");
  const [show, setShow] = useState<Show | "">("open");
  const [type, setType] = useState<StudentType | "">("");
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const all = d.cases.filter((c) => c.closed === closed);
  const fits = (c: StudentRow, k: Show | "") => !k || (k === "closed" ? !wingOpen(c) : wingOpen(c) && (k === "open" || !!c.waits?.late));
  const text = (c: StudentRow) => (c.closed ? c.caseNo : `${c.caseNo} ${c.ticketNo ?? ""} ${c.title} ${c.college ?? ""} ${placeOf(c)} ${c.constituency ?? ""} ${c.holder ?? ""}`).toLowerCase();
  const found = all.filter((c) => fits(c, show) && (!type || (!c.closed && c.type === type)) && text(c).includes(words));
  return (
    <div className="pb-8">
      <StudentsHead title={title} sub={sub} actions={d.canAdd && <NewStudentCall closed={closed} />} />
      {!d.on ? <WingNotOn /> : (
        <Card title={`${title} (${found.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(showNames) as Show[]).map((k) => ({ key: k, label: showNames[k], count: all.filter((c) => fits(c, k)).length }))} />}>
          <div className="mb-2 flex flex-wrap gap-2">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Search ${title}`} placeholder={closed ? "Search by number" : "Search by number, words, college or place"} className={cx(input, "w-full sm:w-96")} />
            {!closed && (
              <select value={type} onChange={(e) => setType(e.target.value as StudentType | "")} aria-label="Kind of problem" className={input}>
                <option value="">All problems</option>
                {callTypes.map((k) => <option key={k} value={k}>{studentTypes[k]}</option>)}
              </select>
            )}
          </div>
          {found.length ? <ul className="divide-y divide-line">{found.map((c) => <StudentRowItem key={c.id} c={c} today={dayIST(now)} />)}</ul> : <p className="text-sm text-muted">{all.length ? "Nothing found. Try another word or status." : "No records yet."}</p>}
          {!closed && <PassedNote list={d.passed} words={words} />}
        </Card>
      )}
    </div>
  );
}

export const StudentsCalls = () => <CaseList title="Help calls" sub="Fees, scholarships, hostels, buses, exams and admissions. Every problem gets an answer in 7 days. Students of one college with the same problem share one record." closed={false} />;
export const StudentsPrivate = () => <CaseList title="Private help" sub="Ragging, harassment and stress. Call back the same day. This list shows only the number, and only the safety and care in-charges and the Wing President can open a record." closed />;
