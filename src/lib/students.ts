import { dayIST, daysTo } from "./legal";
import { ANSWER_DAYS, addMonths, isQuiet, wingAccess, wingWaits, type WingCase, type WingPlace, type WingState } from "./wing-work";

/*
 * The Students Wing's daily work: help calls, private help, last dates, college teams and new voters.
 * Shared, so that the pages and the server use the same rules on who sees what and what is late.
 */

/** The kinds of problem. The last three are private: their records are closed, and lists show only the number. */
export const studentTypes = {
  fees: "Late fee money",
  scholarship: "Scholarship",
  hostel: "Hostel or food",
  bus: "Bus or pass",
  exam: "Exam or result",
  admission: "Admission or seat",
  other: "Other study problem",
  ragging: "Ragging",
  harassment: "Harassment",
  stress: "Stress",
} as const;
export type StudentType = keyof typeof studentTypes;
export const privateTypes: StudentType[] = ["ragging", "harassment", "stress"];
export const isPrivate = (c: { type: StudentType }) => privateTypes.includes(c.type);
export const callTypes = (Object.keys(studentTypes) as StudentType[]).filter((type) => !isPrivate({ type }));
/** During an election no names are taken for these: the state head switches that on. */
export const studentPaused: StudentType[] = ["fees", "scholarship"];

/** Whose name is kept. Nothing about a student below 18 is ever kept, only the parent. ask = came from the Grievance desk. */
export const callers = { student: "Student, 18 or older", parent: "Parent of a student below 18", ask: "Age not asked yet" } as const;
export type Caller = keyof typeof callers;

/** One more person with the same problem in the same college. */
export interface SameProblem { id: string; name: string; mobile: string; who: Caller; agreedAt: string; by: string }

export interface StudentCase extends WingCase {
  type: StudentType;
  who: Caller;
  college?: string;
  others: SameProblem[];
}

/* ---------- who sees what: the rules are in wingAccess ---------- */

const rules = wingAccess<Pick<StudentCase, "state" | "district" | "constituency" | "type" | "holderId">>(
  { president: "students_president", state: "students_state", helpline: "students_helpline", district: "students_district", place: "students_place", closed: "students_care" },
  isPrivate,
);
export const {
  inArea: inStudentArea, head: studentHead, manage: studentManage, access: studentAccess, canHold: studentCanHold,
  /** Keeps the list of colleges and the count of new voters. */
  field: studentField,
  /** Opens the private records. */
  closed: studentCare,
  /** Keeps the last dates of a state, and switches its election time and exam time. */
  stateHead: studentStateHead,
} = rules;

/** What a problem waits for. A private one is called back the same day. */
export function studentWaits(c: Pick<StudentCase, "type" | "status" | "nextDate" | "createdAt"> & { answered: boolean }, today = dayIST()): { text: string; late: boolean } | null {
  if (isPrivate(c) && c.status === "new") return { text: "Call back today", late: dayIST(c.createdAt) < today };
  return wingWaits(c, today);
}

/* ---------- exam time ---------- */

export const examKey = (state: WingState) => `exams-${state}`;
/** February to April, as in the student year on the team map, unless the state head set it another way. */
export const isExamTime = (setting?: { on: boolean }, today = dayIST()) => setting?.on ?? ["02", "03", "04"].includes(today.slice(5, 7));

/* ---------- last dates ---------- */

export const dateKinds = { scholarship: "Scholarship", fees: "Fees", exam: "Exam", admission: "Admission" } as const;
export type DateKind = keyof typeof dateKinds;
export interface StudentDate {
  id: string;
  kind: DateKind;
  title: string;
  titleTe?: string;
  state: WingState | "both";
  lastDay: string; // YYYY-MM-DD
  link: string;
  checkedAt: string; // when somebody last looked at the official page
  checkedBy: string;
  createdAt: string;
  updatedAt: string;
}
export const dateIn = (d: Pick<StudentDate, "state">, state?: string) => !state || d.state === "both" || d.state === state;

/** Last dates move often, so one that is near is looked up again. */
export const RECHECK_DAYS = 7;
export const needsCheck = (d: Pick<StudentDate, "lastDay" | "checkedAt">, today = dayIST()) =>
  daysTo(d.lastDay, today) >= 0 && daysTo(d.lastDay, today) <= 14 && -daysTo(dayIST(d.checkedAt), today) >= RECHECK_DAYS;

/** The address of a government office, or of a college or university. */
export const isOfficial = (link: string) => {
  try {
    return /\.(gov|nic|ac|edu|res)\.in$/.test(new URL(link).hostname);
  } catch {
    return false;
  }
};

const longDay = (d: string, lang: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** The message to copy and send by hand. */
export const readyMessage = (d: Pick<StudentDate, "title" | "titleTe" | "lastDay" | "link">) => ({
  te: `${d.titleTe || d.title}\nచివరి తేదీ: ${longDay(d.lastDay, "te-IN")}\nఅధికారిక వెబ్‌సైట్: ${d.link}\nతేదీ మారవచ్చు. దరఖాస్తు చేసే ముందు అధికారిక వెబ్‌సైట్‌లో చూడండి.`,
  en: `${d.title}\nLast date: ${longDay(d.lastDay, "en-GB")}\nOfficial website: ${d.link}\nThe date can change. Look at the official website before you apply.`,
});

/* ---------- colleges ---------- */

export const collegeRules = { ask: "Rule not asked yet", yes: "Student groups allowed", limits: "Allowed with limits", no: "Student groups not allowed" } as const;
export type CollegeRule = keyof typeof collegeRules;
/** The college's own rule is known, and it lets students form a group. Only then a team is added. */
export const teamAllowed = (r: CollegeRule) => r === "yes" || r === "limits";

export interface College extends WingPlace {
  id: string;
  name: string;
  rule: CollegeRule;
  ruleNote?: string;
  leader?: string;
  mobile?: string;
  passOut?: number; // the year the leader passes out
  standIn?: string;
  standInMobile?: string;
  standInPassOut?: number;
  people?: number; // in the team, with the leader
  women?: number;
  days: string[]; // the days somebody of the wing spoke to them, newest first
  createdAt: string;
  updatedAt: string;
}
export const collegeKey = (c: { state: string; district: string; name: string }) => [c.state, c.district, c.name].map((x) => x.trim().toLowerCase().replace(/[.,'’]/g, "").replace(/\s+/g, " ")).join("/");
/** From May the leaders of the last year pass out, and the stand-in takes over. */
export const passesOut = (c: Pick<College, "leader" | "passOut">, today = dayIST()) =>
  !!c.leader && !!c.passOut && (c.passOut < +today.slice(0, 4) || (c.passOut === +today.slice(0, 4) && today.slice(5, 7) >= "05"));
export const collegeQuiet = (c: Pick<College, "leader" | "days" | "createdAt">, today = dayIST()) => !!c.leader && isQuiet(c.days[0] ?? dayIST(c.createdAt), today);

/* ---------- new voters ---------- */

/** One day's help with the voter form. Only a number, never a name, and never who somebody votes for. */
export interface VoterHelp extends WingPlace {
  id: string;
  college?: string;
  day: string;
  helped: number;
  by: string;
  createdAt: string;
}
export const sumHelped = (list: Pick<VoterHelp, "helped">[]) => list.reduce((n, v) => n + v.helped, 0);

/* ---------- the month in numbers ---------- */

export interface StudentNumbers {
  calls: number; closed: number;
  answered: number; answeredOf: number; // problems answered within 7 days
  fees: number; // students helped with late fee money
  voters: number;
  colleges: number; // with an active team
  women: number; people: number; // in the college teams, as they are today
}

/** The wing's five numbers for one month (YYYY-MM), as on its organisation map. Private help is never counted here. */
export function studentNumbers(month: string, cases: Omit<StudentCase, "diary" | "files">[], colleges: College[], voters: VoterHelp[], now = Date.now()): StudentNumbers {
  const inMonth = (t?: string) => !!t && dayIST(t).startsWith(month);
  const open = cases.filter((c) => !isPrivate(c));
  const calls = open.filter((c) => inMonth(c.createdAt));
  // Counted once it is answered, or once its 7 days are over.
  const due = calls.filter((c) => c.answer || now - Date.parse(c.createdAt) > ANSWER_DAYS * 864e5);
  const teams = colleges.filter((c) => c.leader);
  return {
    calls: calls.length, closed: open.filter((c) => inMonth(c.closedAt)).length,
    answered: due.filter((c) => c.answer && Date.parse(c.answer.at) - Date.parse(c.createdAt) <= ANSWER_DAYS * 864e5).length, answeredOf: due.length,
    fees: open.filter((c) => c.type === "fees" && c.answer?.kind === "yes" && inMonth(c.answer.at)).reduce((n, c) => n + 1 + c.others.length, 0),
    voters: sumHelped(voters.filter((v) => v.day.startsWith(month))),
    colleges: teams.filter((c) => c.days.some((d) => d.startsWith(month))).length,
    women: teams.reduce((n, c) => n + (c.women ?? 0), 0), people: teams.reduce((n, c) => n + (c.people ?? 0), 0),
  };
}

/** A year of days is enough for the monthly reports. */
export const keepDays = (days: string[], today = dayIST()) => {
  const from = `${addMonths(today.slice(0, 7), -13)}-01`;
  return [today, ...days.filter((d) => d !== today && d >= from)];
};
