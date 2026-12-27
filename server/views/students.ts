import { can, inScope, requireAdmin } from "../auth";
import { read, type AdminUser, type DB } from "../db";
import { notFound, redirect } from "../http";
import { examsOn, listStudentCases, studentWaitsNow, students, toCallBack, type StudentHead } from "../students";
import { passTargets, passedOn } from "../wing-pass";
import { wingsOn } from "../wing-work";
import { phoneOf } from "./legal";
import { constituencies, noteOpening } from "./wing";
import {
  collegeKey, collegeQuiet, dateIn, examKey, inStudentArea, isExamTime, isPrivate, needsCheck, passesOut, studentAccess, studentCanHold, studentField, studentHead, studentManage, studentNumbers, studentStateHead, sumHelped,
  type College,
} from "@/lib/students";
import { dayIST, daysTo } from "@/lib/legal";
import { STUDENTS_WING } from "@/lib/org-plan";
import { addMonths, electionKey, isMonth, wingOpen, type WingState } from "@/lib/wing-work";

/* Data for the Students Wing's work pages. What a person may see of each problem is decided by studentAccess. */

const HOME = "/admin/students-wing";
const STATES: WingState[] = ["AP", "TG"];

/** A problem in a list: never a person's name or number, and nothing but the number and the state of a private one. */
function row(c: StudentHead, db: DB) {
  const { id, caseNo, status, state, nextDate, createdAt, closedAt } = c;
  const base = { id, caseNo, status, state, nextDate, createdAt, closedAt, answered: !!c.answer, waits: studentWaitsNow(c) };
  if (isPrivate(c)) return { ...base, closed: true as const };
  const { type, title, district, constituency, mandal, village, college, nextWhat, ticketNo } = c;
  return { ...base, closed: false as const, type, title, district, constituency, mandal, village, college, nextWhat, ticketNo, people: 1 + c.others.length, holder: db.admins.find((a) => a.id === c.holderId)?.name ?? c.localName };
}

/** Everybody who may open the wing's tabs with records in them. */
async function worker(may: (u: AdminUser) => boolean = can.students) {
  const u = await requireAdmin();
  if (!can.students(u) || !may(u)) redirect(HOME);
  return { u, on: await wingsOn() };
}

/** The states this login works in, and which of them have exam time now: party work is not shown there. */
async function exams(u: AdminUser, on: boolean) {
  const mine = STATES.filter((x) => !u.scopeState || u.scopeState === x);
  const now = on ? (await Promise.all(mine.map(async (x) => ((await examsOn(x)) ? x : null)))).filter((x) => x !== null) : [];
  return { list: now, all: now.length === mine.length };
}

const names = (list: { state: string; district: string; name?: string; college?: string }[]) =>
  [...new Map(list.flatMap((c) => { const name = c.name ?? c.college; return name ? [[collegeKey({ ...c, name }), { district: c.district, name }] as const] : []; })).values()].sort((a, b) => a.name.localeCompare(b.name));

export const studentsViews = {
  /** Today, Help calls and Private help. The party's coordinators get only the numbers of their area. */
  "admin.studentsdesk": async () => {
    const u = await requireAdmin();
    const numbersOnly = !can.students(u);
    if (numbersOnly && !can.studentsNumbers(u)) redirect(can.seeOrg(u) ? `${HOME}/map` : "/admin");
    const on = await wingsOn();
    const today = dayIST();
    const month = today.slice(0, 7);
    const mine = (p: { state: string; district: string }) => (numbersOnly ? inScope(u, p) : inStudentArea(u, p as StudentHead));
    const [cases, dates, colleges, voters, settings] = on
      ? await Promise.all([listStudentCases(), students.list("date"), students.list("college"), students.list("voters"), students.list("setting")])
      : [[], [], [], [], []];
    const open = cases.filter((c) => (numbersOnly ? inScope(u, c) : studentAccess(u, c)));
    // A private record that this person may not open shows only its number.
    const closed = numbersOnly || u.role === "students_care" ? [] : cases.filter((c) => isPrivate(c) && !studentAccess(u, c) && inStudentArea(u, c));
    const isOpen = open.filter((c) => wingOpen(c));
    const field = !numbersOnly && studentField(u);
    const setting = (id: string) => settings.find((x) => x.id === id);
    const examOn = (state: WingState) => isExamTime(setting(examKey(state)), today);
    const areaColleges = colleges.filter(mine);
    // In exam time the page shows only study help.
    const party = field ? areaColleges.filter((c) => !examOn(c.state)) : [];
    const comingDates = dates.filter((d) => dateIn(d, u.scopeState) && daysTo(d.lastDay, today) >= 0 && daysTo(d.lastDay, today) <= 7).sort((a, b) => a.lastDay.localeCompare(b.lastDay));
    const areaVoters = voters.filter(mine);
    const passed = on && !numbersOnly ? await passedOn("students", u) : [];
    return read((db) => ({
      on,
      numbersOnly,
      passed,
      numbers: {
        toCall: isOpen.filter(toCallBack).length,
        private: isOpen.filter(isPrivate).length,
        waiting: isOpen.filter((c) => !isPrivate(c) && !c.answer).length,
        fees: isOpen.filter((c) => c.type === "fees").length,
        dates: comingDates.length,
      },
      month,
      five: u.role === "students_care" ? null : studentNumbers(month, open.filter(mine), areaColleges, areaVoters),
      canAdd: on && !numbersOnly,
      cases: numbersOnly ? [] : open.map((c) => row(c, db)),
      privateNos: closed.map((c) => ({ caseNo: c.caseNo, open: wingOpen(c) })),
      dates: numbersOnly ? [] : comingDates,
      /** Dates of the next 2 weeks that nobody looked up again for a week. */
      recheck: !numbersOnly ? dates.filter((d) => needsCheck(d, today) && (d.state === "both" ? studentStateHead(u, "AP") && studentStateHead(u, "TG") : studentStateHead(u, d.state))).length : 0,
      quiet: party.filter((c) => collegeQuiet(c, today)).length,
      leaving: party.filter((c) => passesOut(c, today)).length,
      report: !numbersOnly && studentHead(u) && Number(today.slice(8)) <= 10 ? addMonths(month, -1) : null,
      states: STATES.filter((x) => !u.scopeState || u.scopeState === x).map((state) => ({
        state, election: !!setting(electionKey(state))?.on, exams: examOn(state), examsSet: (setting(examKey(state)) ? (examOn(state) ? "on" : "off") : "auto") as "on" | "off" | "auto",
        canSet: on && !numbersOnly && studentStateHead(u, state),
      })),
      constituencies: numbersOnly ? [] : constituencies(db, open),
      colleges: numbersOnly ? [] : names([...areaColleges, ...open.filter((c) => !isPrivate(c)).map((c) => ({ state: c.state, district: c.district, college: c.college }))]),
    }));
  },

  /** One problem. */
  "admin.studentcase": async (q: URLSearchParams) => {
    const { u, on } = await worker();
    if (!on) redirect(HOME);
    const c = await students.get("case", q.get("id") ?? "");
    const access = c && studentAccess(u, c);
    if (!c || !access) notFound();
    await noteOpening(u, "students.open", c.caseNo);
    const full = access === "full";
    const colleges = (await students.list("college")).filter((x) => inStudentArea(u, x));
    const passTo = await passTargets("students");
    return read((db) => {
      const { files, holderId, ...rest } = c;
      const holder = db.admins.find((a) => a.id === holderId);
      const near = (a: AdminUser) => (a.scopeConstituency ? (inStudentArea(a, c) ? 0 : 1) : a.scopeDistrict === c.district ? 2 : a.scopeState ? 3 : 4);
      return {
        c: rest,
        passTo,
        full,
        manage: studentManage(u, c),
        waits: studentWaitsNow(c),
        files: full ? files : [],
        fileCount: files.length,
        holder: holder && { id: holder.id, name: holder.name, mobile: phoneOf(db, holder), active: holder.active },
        /** The people of the area, nearest first. A private problem goes only to the safety and care in-charges and the President. */
        staff: db.admins
          .filter((a) => a.active && studentCanHold(a, c))
          .sort((a, b) => near(a) - near(b) || a.name.localeCompare(b.name))
          .map((a) => ({ id: a.id, name: a.name, area: a.scopeConstituency || a.scopeDistrict || a.scopeState || "Whole wing" })),
        constituencies: constituencies(db, [c]),
        colleges: names(colleges),
      };
    });
  },

  /** The last dates of the person's state. Everybody in the wing reads and copies them. */
  "admin.studentdates": async () => {
    const { u, on } = await worker();
    const dates = on ? (await students.list("date")).filter((d) => dateIn(d, u.scopeState)) : [];
    const both = studentStateHead(u, "AP") && studentStateHead(u, "TG");
    const today = dayIST();
    return {
      on, today, both, canEdit: on && STATES.some((x) => studentStateHead(u, x)),
      dates: dates.sort((a, b) => a.lastDay.localeCompare(b.lastDay)).map((d) => ({ ...d, recheck: needsCheck(d, today), canEdit: d.state === "both" ? both : studentStateHead(u, d.state) })),
    };
  },

  "admin.studentcolleges": async () => {
    const { u, on } = await worker(studentField);
    const exam = await exams(u, on);
    const mine = on ? (await students.list("college")).filter((c) => inStudentArea(u, c)) : [];
    const today = dayIST();
    const shown = (state: string) => !exam.list.includes(state as WingState);
    const order = (c: College) => (passesOut(c, today) ? 0 : collegeQuiet(c, today) ? 1 : c.leader ? 2 : 3);
    return read((db) => {
      const units = new Map(db.units.map((x) => [x.id, x]));
      const have = new Set(mine.map(collegeKey));
      return {
        on, today, exams: exam,
        colleges: mine.filter((c) => shown(c.state)).sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name)).map((c) => ({ ...c, quiet: collegeQuiet(c, today), leaving: passesOut(c, today) })),
        /** College teams made on the team map that are not in this list yet. */
        fromMap: db.committees.flatMap((c) => {
          const x = c.under === STUDENTS_WING && c.unitId ? units.get(c.unitId) : undefined;
          if (!x?.district || x.type !== "constituency") return [];
          const p = { state: x.state as WingState, district: x.district, constituency: x.name, name: c.name };
          return shown(p.state) && inStudentArea(u, p) && !have.has(collegeKey(p)) ? [{ ...p, id: c.id, leader: c.seats[0]?.name }] : [];
        }),
        constituencies: constituencies(db, mine),
      };
    });
  },

  "admin.studentvoters": async () => {
    const { u, on } = await worker(studentField);
    const exam = await exams(u, on);
    const [voters, colleges] = on ? await Promise.all([students.list("voters"), students.list("college")]) : [[], []];
    const mine = voters.filter((v) => inStudentArea(u, v) && !exam.list.includes(v.state)).sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt));
    const today = dayIST();
    const by = new Map<string, number>();
    mine.forEach((v) => by.set(v.district, (by.get(v.district) ?? 0) + v.helped));
    return read((db) => ({
      on, today, exams: exam,
      month: sumHelped(mine.filter((v) => v.day.startsWith(today.slice(0, 7)))),
      total: sumHelped(mine),
      districts: [...by].map(([district, helped]) => ({ district, helped })).sort((a, b) => b.helped - a.helped),
      list: mine.slice(0, 300),
      constituencies: constituencies(db, mine),
      colleges: names([...colleges.filter((c) => inStudentArea(u, c)), ...mine.map((v) => ({ state: v.state, district: v.district, college: v.college }))]),
    }));
  },

  /** One month of the wing in numbers, for each district. No names. */
  "admin.studentsreport": async (q: URLSearchParams) => {
    const { u, on } = await worker(studentHead);
    const thisMonth = dayIST().slice(0, 7);
    const asked = q.get("month") ?? "";
    const month = isMonth(asked) && asked >= "2026-01" && asked <= thisMonth ? asked : thisMonth;
    const [cases, colleges, voters] = on ? await Promise.all([listStudentCases(), students.list("college"), students.list("voters")]) : [[], [], []];
    const [c, k, v] = [cases.filter((x) => !isPrivate(x) && inStudentArea(u, x)), colleges.filter((x) => inStudentArea(u, x)), voters.filter((x) => inStudentArea(u, x))];
    const districts = [...new Map([...c, ...k, ...v].map((x) => [`${x.state}/${x.district}`, { state: x.state, district: x.district }])).values()];
    const at = (p: { state: string; district: string }) => (x: { state: string; district: string }) => x.state === p.state && x.district === p.district;
    return {
      on, month, current: month === thisMonth, previous: month > "2026-01" ? addMonths(month, -1) : undefined, next: month < thisMonth ? addMonths(month, 1) : undefined,
      area: u.scopeDistrict || u.scopeState || "",
      total: studentNumbers(month, c, k, v),
      late: month === thisMonth ? c.filter((x) => studentWaitsNow(x)?.late).length : null,
      districts: districts.map((p) => ({ ...p, ...studentNumbers(month, c.filter(at(p)), k.filter(at(p)), v.filter(at(p))) }))
        .filter((d) => d.calls + d.closed + d.answeredOf + d.fees + d.voters + d.colleges + d.people > 0).sort((a, b) => a.state.localeCompare(b.state) || a.district.localeCompare(b.district)),
    };
  },
};
