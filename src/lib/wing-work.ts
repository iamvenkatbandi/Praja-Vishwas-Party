import { dayIST, daysTo } from "./legal";
import type { StateCode } from "./places";
import { placeKey } from "./social";
import type { AdminUser } from "./types";

/*
 * What the working pages of the community wings share: the six steps of a problem, its dates, who sees what and the privacy checks.
 * The Farmers' Wing (src/lib/farmers.ts), the Students Wing (src/lib/students.ts), the Youth Wing (src/lib/youth.ts), the Professionals' Wing (src/lib/professionals.ts), the Women's Wing (src/lib/women.ts), the Workers' Wing (src/lib/workers.ts) and the Traders' Wing (src/lib/traders.ts) use it.
 */

export type WingState = Exclude<StateCode, "OTHER">;

/** new = nobody has it yet; given = somebody has it but has not started; active = work has started. */
export type WingStatus = "new" | "given" | "active" | "closed";
export const wingStatus: Record<WingStatus, { label: string; badge: string }> = {
  new: { label: "Not given yet", badge: "new" },
  given: { label: "Given", badge: "pending" },
  active: { label: "Working on it", badge: "verified" },
  closed: { label: "Closed", badge: "closed" },
};

export interface WingLine { id: string; at: string; by: string; text: string }
export interface WingFile { id: string; title: string; at: string; by: string; type: string }

export interface WingPlace {
  state: WingState;
  district: string;
  constituency?: string;
  mandal: string;
  village?: string;
}

export const answerKinds = { yes: "Solved", partly: "Partly solved", no: "Not solved" } as const;
export type AnswerKind = keyof typeof answerKinds;

/** A problem of one person, from the first call to the answer. */
export interface WingCase extends WingPlace {
  id: string;
  caseNo: string;
  title: string; // a few words, without names: it shows in lists
  summary: string;
  /** Empty after the person asked the wing to remove their details. */
  name: string;
  mobile: string;
  agreedAt?: string; // when the person agreed that the wing keeps their name and number
  erasedAt?: string;
  /** The ticket of a complaint that came from the Grievance desk. The person follows it with that number. */
  ticketNo?: string;
  status: WingStatus;
  holderId?: string; // the login that has the work
  localName?: string; // the mandal or village leader who goes there: they have no login
  localMobile?: string;
  nextDate?: string; // YYYY-MM-DD
  nextWhat?: string;
  answer?: { kind: AnswerKind; text: string; at: string; by: string };
  diary: WingLine[];
  files: WingFile[];
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  closedAt?: string;
}

/** The target already written on the three organisation maps. */
export const ANSWER_DAYS = 7;

export const steps = ["Call", "Write", "Give", "Act", "Follow", "Answer"] as const;
/** The step a problem is at now, from 0; 6 when all are done. */
export const stepOf = (c: Pick<WingCase, "status"> & { answered: boolean }) =>
  c.status === "closed" ? 6 : c.answered ? 5 : c.status === "active" ? 4 : c.status === "given" ? 3 : 2;

export const wingOpen = (c: Pick<WingCase, "status">) => c.status !== "closed";
const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

/** What a problem waits for, if anything. late = shown in red. */
export function wingWaits(c: Pick<WingCase, "status" | "nextDate" | "createdAt"> & { answered: boolean }, today = dayIST()): { text: string; late: boolean } | null {
  if (!wingOpen(c)) return null;
  if (c.answered) return { text: "Tell the person the answer, then close", late: false };
  const age = -daysTo(dayIST(c.createdAt), today);
  if (age > ANSWER_DAYS) return { text: `No answer after ${days(age)}`, late: true };
  if (c.status === "new") return { text: "Give it to a place", late: age > 0 };
  if (!c.nextDate) return { text: "No next date", late: true };
  if (c.nextDate < today) return { text: `The date passed ${days(-daysTo(c.nextDate, today))} ago. Write what happened`, late: true };
  return null;
}

/* ---------- who sees what ---------- */

export type WingUser = Pick<AdminUser, "id" | "role" | "scopeState" | "scopeDistrict" | "scopeConstituency">;
type Area = Pick<WingPlace, "state" | "district" | "constituency">;
type Role = AdminUser["role"];

/** A setting of one state, such as election time. */
export interface WingSetting {
  id: string; // "election-AP"
  on: boolean;
  at: string;
  by: string;
}
export const electionKey = (state: WingState) => `election-${state}`;

/**
 * The rules on who sees what, the same in every wing. `closed` is the login for closed records (a family in trouble, a student's
 * private problem), and `isClosed` says which records those are.
 */
export function wingAccess<C extends Area & { holderId?: string }>(roles: { president: Role; state: Role; helpline: Role; district: Role; place: Role; /** Left out when the wing has no closed records. */ closed?: Role }, isClosed: (c: C) => boolean) {
  const whole = (u: WingUser) => u.role === "founder" || u.role === roles.president;
  /** Whether a place is in the area of this login. A login without the area its role needs reaches nothing. */
  function inArea(u: WingUser, p: Area): boolean {
    if (whole(u)) return true;
    if (!u.scopeState || u.scopeState !== p.state) return false;
    if (u.role === roles.state || u.role === roles.helpline) return true;
    if (u.role === roles.closed) return !u.scopeDistrict || u.scopeDistrict === p.district;
    if (u.scopeDistrict !== p.district) return false;
    if (u.role === roles.district) return true;
    return u.role === roles.place && !!u.scopeConstituency && !!p.constituency && placeKey(p.state, p.district, p.constituency) === placeKey(u.scopeState, u.scopeDistrict, u.scopeConstituency);
  }
  /** The heads: they give work, correct records and open closed ones again. */
  const head = (u: WingUser) => whole(u) || u.role === roles.state || u.role === roles.district;
  /** The heads and the constituency coordinators, who work in the field. */
  const field = (u: WingUser) => head(u) || u.role === roles.place;
  /** Opens the closed records. */
  const closed = (u: WingUser) => whole(u) || u.role === roles.closed;
  /** Changes a setting of a whole state, such as election time. */
  const stateHead = (u: WingUser, state: WingState) => whole(u) || (u.role === roles.state && u.scopeState === state);
  /** May give the problem to somebody, correct it, open it again and remove a person's details. */
  const manage = (u: WingUser, c: C) => (isClosed(c) ? closed(u) : head(u)) && inArea(u, c);
  /**
   * What a person may do with a problem. full = everything. desk = read it, give it to a place, write a line and set the date
   * (the helpline). Null = nothing at all: a closed record is closed even to the helpline that wrote it down.
   */
  function access(u: WingUser, c: C): "full" | "desk" | null {
    if (manage(u, c)) return "full";
    if (isClosed(c)) return null;
    if (field(u) && (c.holderId === u.id || inArea(u, c))) return "full";
    return u.role === roles.helpline && inArea(u, c) ? "desk" : null;
  }
  /** Whether the problem can be given to this login. A coordinator of another constituency in the same district can take it too. */
  const canHold = (a: WingUser, c: C) =>
    a.role !== "founder" &&
    (isClosed(c) ? closed(a) && inArea(a, c) : field(a) && (inArea(a, c) || (a.role === roles.place && a.scopeState === c.state && a.scopeDistrict === c.district)));
  return { inArea, head, field, closed, stateHead, manage, access, canHold };
}
export type WingAccess<C extends Area & { holderId?: string }> = ReturnType<typeof wingAccess<C>>;

/* ---------- local leaders ---------- */

/** A leader nobody spoke to and who held no meeting for this long is quiet. */
export const QUIET_DAYS = 30;
export const isQuiet = (last: string, today = dayIST()) => -daysTo(last, today) > QUIET_DAYS;

/* ---------- things that are never kept ---------- */

/**
 * An Aadhaar or bank account number written in a text box. Such numbers are never kept.
 * Dates, and a phone number with +91 in front, are fine.
 */
export const hasPrivateNumber = (text: string) =>
  /(?:\d[ -]?){10,17}\d/.test(text.replace(/\d{4}-\d\d-\d\d|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\+91[ -]?[6-9]\d{4}[ -]?\d{5}/g, "|"));
export const PRIVATE_NUMBER = "This looks like an Aadhaar or bank account number. We never keep those. Take it out and save again.";

/** Read to the person before a name is written down. */
export const agreeLine = {
  te: "మీకు సహాయం చేయడానికి మీ పేరు, ఫోన్ నంబర్, సమస్య రాసుకుంటాం. మీరు ఎప్పుడైనా తీసేయమని చెప్పవచ్చు. మీరు ఒప్పుకుంటారా?",
  en: "To help you, we will write down your name, phone number and problem. You can ask us to remove them at any time. Do you agree?",
};

/* ---------- months ---------- */

export const isMonth = (m: string) => /^20\d\d-(0[1-9]|1[0-2])$/.test(m);
export const addMonths = (m: string, n: number) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7);
export const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/* ---------- the colour of a local team ---------- */

/** Something useful a team did. */
export interface TeamAct { day: string; what: string }
export const teamColours = { green: "Green", yellow: "Yellow", red: "Red" } as const;
export type TeamColour = keyof typeof teamColours;
export const didIn = (t: { acts: TeamAct[] }, month: string) => t.acts.some((a) => a.day.startsWith(month));
/** Full months without an activity, in a row, up to last month. The month a team starts in is not counted. */
export function missedMonths(t: { acts: TeamAct[]; createdAt: string }, today = dayIST()): number {
  const now = today.slice(0, 7);
  if (didIn(t, now)) return 0;
  const start = dayIST(t.createdAt).slice(0, 7);
  let n = 0;
  for (let m = addMonths(now, -1); m > start && !didIn(t, m); m = addMonths(m, -1)) n++;
  return n;
}
/** As on the team map: one missed month is yellow, three in a row are red. */
export const teamColour = (missed: number): TeamColour => (missed >= 3 ? "red" : missed ? "yellow" : "green");
/** A year of activities is enough for the monthly reports. */
export const keepActs = <T extends TeamAct>(acts: T[], today = dayIST()) => {
  const from = `${addMonths(today.slice(0, 7), -13)}-01`;
  return acts.filter((a) => a.day >= from).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 200);
};
