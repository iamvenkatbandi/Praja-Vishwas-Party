import type { ReactNode } from "react";
import { Lock, Plus } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { can } from "@/lib/roles";
import { states } from "@/lib/places";
import { studentCare, studentField, studentHead, studentTypes } from "@/lib/students";
import { wingStatus, type WingState } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { DayPill, Pill } from "./legalParts";
import { WingTabs, placeOf } from "./wingParts";
import { Badge, Card, PageHead, btn, cx, primary } from "./ui";

/* Pieces shared by the Students Wing pages. */

export const STUDENTS = "/admin/students-wing";
export type StudentRow = ViewData<"admin.studentsdesk">["cases"][number];
export const stateNames = (list: WingState[]) => list.map((x) => states[x].en).join(" and ");

function StudentsTabs() {
  const { me: u } = useView("admin.panel");
  const work = can.students(u);
  const tabs = [
    { href: STUDENTS, label: "Today", show: work || can.studentsNumbers(u) },
    { href: `${STUDENTS}/calls`, label: "Help calls", show: work && u.role !== "students_care" },
    { href: `${STUDENTS}/private`, label: "Private help", show: work && studentCare(u) },
    { href: `${STUDENTS}/dates`, label: "Dates", show: work },
    { href: `${STUDENTS}/colleges`, label: "Colleges", show: work && studentField(u) },
    { href: `${STUDENTS}/voters`, label: "New voters", show: work && studentField(u) },
    { href: `${STUDENTS}/report`, label: "Monthly report", show: work && studentHead(u) },
    { href: `${STUDENTS}/map`, label: "Team map", show: can.seeOrg(u) },
  ];
  return <WingTabs label="Students Wing" home={STUDENTS} tabs={tabs} />;
}

export function StudentsHead({ title, sub, actions, eyebrow }: { title: string; sub?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <>
      <AdminTitle title={title === "Students Wing" ? title : `${eyebrow ?? title} | Students Wing`} />
      <PageHead title={title} sub={sub} actions={actions} eyebrow={eyebrow} />
      <StudentsTabs />
    </>
  );
}

export const NewStudentCall = ({ closed }: { closed?: boolean }) => (
  <Link href={`${STUDENTS}/new${closed ? "?type=private" : ""}`} className={cx(btn, primary)}><Plus className="size-4" /> {closed ? "New private record" : "New help call"}</Link>
);

/** In exam time the pages of party work show only this. */
export const ExamTime = () => (
  <Card title="Exam time: only study help now"><p className="text-sm">Party work is not shown during the exams. Help calls, private help and last dates go on. The State Students Head sets the exam time on <Link href={STUDENTS} className="font-semibold text-teal-700 underline">Today</Link>.</p></Card>
);

/** A problem in a list. A private one shows only its number. */
export function StudentRowItem({ c, today }: { c: StudentRow; today: string }) {
  return (
    <li>
      <Link href={`${STUDENTS}/problems/${c.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
        <span className="w-20 text-sm text-muted">{c.caseNo}</span>
        <span className="min-w-52 flex-1 font-semibold text-ink">
          {c.closed ? <span className="inline-flex items-center gap-1.5"><Lock className="size-3.5" /> Private record</span> : c.title}
          {!c.closed && <span className="block text-[13px] font-normal text-muted">{[studentTypes[c.type], c.college, placeOf(c), c.people > 1 && `${c.people} students`, c.holder, c.ticketNo].filter(Boolean).join(" · ")}</span>}
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.status !== "closed" && c.nextDate && <span className="text-right text-[13px] text-muted">{!c.closed && c.nextWhat && <span className="block max-w-52 truncate">{c.nextWhat}</span>}<DayPill day={c.nextDate} today={today} /></span>}
        {c.status !== "closed" && c.answered ? <Pill tone="gold">Answer to tell</Pill> : <Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} />}
      </Link>
    </li>
  );
}
