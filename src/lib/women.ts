import { dayIST, daysTo } from "./legal";
import { ANSWER_DAYS, didIn, wingAccess, wingOpen, wingWaits, type TeamAct, type WingCase, type WingPlace } from "./wing-work";

/*
 * The Women's Wing's daily work: help calls, private help, monthly meetings, women who want to contest and the colour of each local team.
 * Shared, so that the pages and the server use the same rules on who sees what and what is late.
 */

/** The kinds of problem. The last four are private: their records are closed, and lists show only the number. */
export const womenTypes = {
  groups: "Savings group or its loan",
  business: "Small or home business",
  health: "Health",
  rights: "Legal rights",
  other: "Another problem of a woman",
  home: "Violence at home",
  harassment: "Harassment",
  dowry: "Dowry",
  online: "Online abuse",
} as const;
export type WomenType = keyof typeof womenTypes;
export const womenPrivateTypes: WomenType[] = ["home", "harassment", "dowry", "online"];
export const isWomenPrivate = (c: { type: WomenType }) => womenPrivateTypes.includes(c.type);
export const womenCallTypes = (Object.keys(womenTypes) as WomenType[]).filter((type) => !isWomenPrivate({ type }));
/** During an election no names are taken for these: the state head switches that on. */
export const womenPaused: WomenType[] = ["groups", "business"];

/** Whose name is kept. Nothing about a girl below 18 is ever kept, only the parent. ask = came from the Grievance desk or another wing. */
export const womenCallers = { self: "The woman, 18 or older", parent: "Parent of a girl below 18", ask: "Age not asked yet" } as const;
export type WomenCaller = keyof typeof womenCallers;

/** One more woman with the same problem, such as the members of one savings group. */
export interface SameWoman { id: string; name: string; mobile: string; who: WomenCaller; agreedAt: string; by: string }

/* ---------- private help ---------- */

export const safeNow = { yes: "Safe now", no: "Not safe now", ask: "Not known" } as const;
export type SafeNow = keyof typeof safeNow;

/** The steps of the wing's chart, after the first question: is she safe? */
export const careSteps = {
  listen: "Listen", // one trained woman, in private
  guide: "Guide", // 181 and the One Stop Centre
  go: "Go with her", // only if she wants
  back: "Call back", // after 2 days
  again: "Call again", // after 1 month
} as const;
export type CareStep = keyof typeof careSteps;
export const careOrder = Object.keys(careSteps) as CareStep[];
/** no = she does not want this step. */
export interface CareMark { at: string; by: string; no?: boolean }

/** What only a private record keeps. */
export interface Care {
  safe?: { now: SafeNow; at: string; by: string };
  callWhen?: string; // when it is safe to phone her
  callSay?: string; // what to say if somebody else picks up
  steps: Partial<Record<CareStep, CareMark>>;
  /** When it was opened again or came from another wing: the first call counts from here. */
  from?: string;
  /** Who opened the record and when, newest first. */
  opened: { at: string; by: string }[];
}
export const newCare = (from?: string): Care => ({ steps: {}, opened: [], from });

export interface WomenCase extends WingCase {
  type: WomenType;
  who: WomenCaller;
  others: SameWoman[];
  care?: Care;
}

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const BACK_AFTER = { back: 2, again: 30 } as const;
/** The days of the two later calls, counted from the day somebody listened to her. */
export function careDays(care?: Care): { back?: string; again?: string } {
  const from = care?.steps.listen && dayIST(care.steps.listen.at);
  return from ? { back: addDays(from, BACK_AFTER.back), again: addDays(from, BACK_AFTER.again) } : {};
}
/** The step a private record is at, from 0 (is she safe?) to 6 (all done). */
export function careAt(care?: Care): number {
  if (!care?.safe || care.safe.now !== "yes") return 0;
  const i = careOrder.findIndex((k) => !care.steps[k]);
  return i < 0 ? 6 : i + 1;
}
/** She is called after 2 days and after 1 month, or says that she wants no more calls, before the record is closed. */
export const careOpen = (care?: Care) => !care?.steps.listen || !care.steps.back || !care.steps.again;

type Waiting = { text: string; late: boolean } | null;
/** What a problem waits for. A woman who is not safe comes before everything. */
export function womenWaits(c: Pick<WomenCase, "type" | "status" | "nextDate" | "createdAt" | "care"> & { answered: boolean }, today = dayIST()): Waiting {
  if (!isWomenPrivate(c)) return wingWaits(c, today);
  if (!wingOpen(c)) return null;
  const { care } = c;
  if (care?.safe?.now === "no") return { text: "She is not safe. Phone her now", late: true };
  if (!care?.steps.listen) return { text: "Call back today", late: dayIST(care?.from ?? c.createdAt) < today };
  const { back, again } = careDays(care);
  if (!care.steps.back && back! <= today) return { text: "Call after 2 days", late: back! < today };
  if (care.steps.back && !care.steps.again && again! <= today) return { text: "Call after 1 month", late: again! < today };
  if (!careOpen(care)) return { text: c.answered ? "Close the record" : "Write what she decided, then close", late: false };
  if (c.nextDate && c.nextDate < today) return { text: `The date passed ${-daysTo(c.nextDate, today)} day${daysTo(c.nextDate, today) === -1 ? "" : "s"} ago. Write what happened`, late: true };
  return null;
}
/** A private record in which nobody has listened to her yet, or a later call is due. */
export const toCallToday = (c: Parameters<typeof womenWaits>[0], today = dayIST()) =>
  isWomenPrivate(c) && !!womenWaits(c, today) && (c.care?.safe?.now === "no" || careOpen(c.care));

/* ---------- who sees what: the rules are in wingAccess ---------- */

const rules = wingAccess<Pick<WomenCase, "state" | "district" | "constituency" | "type" | "holderId">>(
  { president: "women_president", state: "women_state", helpline: "women_helpline", district: "women_district", place: "women_place", closed: "women_safety" },
  isWomenPrivate,
);
export const {
  inArea: inWomenArea, head: womenHead, manage: womenManage, access: womenAccess, canHold: womenCanHold,
  /** Keeps the meetings, the women leaders and the local teams. */
  field: womenField,
  /** Opens the private records. */
  closed: womenSafety,
  /** Switches election time on or off for a state. */
  stateHead: womenStateHead,
} = rules;

/* ---------- local places and meetings ---------- */

const plain = (list: (string | undefined)[]) => list.map((x) => (x ?? "").trim().toLowerCase().replace(/[.,'’]/g, "").replace(/\s+/g, " ")).join("/");

export const meetingKinds = { village: "Village", ward: "Town ward" } as const;
export type MeetingKind = keyof typeof meetingKinds;

/** The monthly women's meeting of a village or ward. Only how many came, never who. */
export interface WomenMeeting extends WingPlace {
  id: string;
  kind: MeetingKind;
  name?: string; // the town and the ward. A village meeting has the village
  day: string; // YYYY-MM-DD
  spot?: string;
  topic: string;
  status: "planned" | "held" | "missed";
  came?: number;
  by: string;
  createdAt: string;
  updatedAt: string;
}

export const womenTeamKinds = { village: "Village team", ward: "Ward team", booth: "Booth women" } as const;
export type WomenTeamKind = keyof typeof womenTeamKinds;
export interface WomenTeam extends WingPlace {
  id: string;
  kind: WomenTeamKind;
  name?: string; // the ward or the booth. A village team has the village
  leader: string;
  mobile: string;
  people: number; // with the leader
  acts: TeamAct[]; // newest first
  createdAt: string;
  updatedAt: string;
}
type Spot = Pick<WingPlace, "state" | "district" | "mandal" | "village"> & { kind: WomenTeamKind; name?: string };
/** Two records with the same key are about the same village, ward or booth. */
export const spotKey = (t: Spot) => plain([t.kind, t.state, t.district, ...(t.kind === "village" ? [t.mandal, t.village] : [t.name])]);
export const spotName = (t: Pick<Spot, "kind" | "name" | "village">) => (t.kind === "village" ? t.village : t.name) ?? "";

/** The team with its held meetings counted as activities, so that nobody writes the same thing twice. */
export function withMeetings<T extends WomenTeam>(t: T, meetings: WomenMeeting[]): T {
  const key = spotKey(t);
  const held = meetings.filter((m) => m.status === "held" && spotKey(m) === key).map((m) => ({ day: m.day, what: `Meeting: ${m.topic}` }));
  return { ...t, acts: [...t.acts, ...held].sort((a, b) => b.day.localeCompare(a.day)) };
}
/** As on the team map: two women in every booth team. */
export const BOOTH_WOMEN = 2;
export const boothFull = (t: Pick<WomenTeam, "kind" | "people">) => t.kind === "booth" && t.people >= BOOTH_WOMEN;

/* ---------- women who want to contest ---------- */

export const leaderAims = { local: "Village, ward, mandal or town seat", assembly: "Assembly seat" } as const;
export type LeaderAim = keyof typeof leaderAims;
/** The youngest age at which the law lets somebody contest. */
export const contestAge: Record<LeaderAim, number> = { local: 21, assembly: 25 };
export const leaderCourses = { speaking: "Speaking", budgets: "Budgets", rules: "Election rules" } as const;
export type LeaderCourse = keyof typeof leaderCourses;

/** A woman who wants to contest, and agreed that the wing keeps her name and number. */
export interface WomanLeader extends WingPlace {
  id: string;
  constituency: string;
  name: string;
  mobile: string;
  aim: LeaderAim;
  work?: string; // what she does for her area now
  done: Partial<Record<LeaderCourse, string>>; // the day she finished each course
  agreedAt: string;
  by: string;
  createdAt: string;
  updatedAt: string;
}
export const leaderReady = (l: Pick<WomanLeader, "done">) => (Object.keys(leaderCourses) as LeaderCourse[]).every((k) => l.done[k]);
/** As on the team map: 3 women ready in each constituency. */
export const LEADERS_NEEDED = 3;
export const seatKey = (l: Pick<WingPlace, "state" | "district" | "constituency">) => plain([l.state, l.district, l.constituency]);

/* ---------- the month in numbers ---------- */

export interface WomenNumbers {
  calls: number; closed: number;
  answered: number; answeredOf: number; // help calls answered within 7 days
  active: number; // villages and wards whose team did something
  meetings: number; came: number;
  booths: number; // with 2 women, as they are today
  ready: number; // women ready to contest, as they are today
}

/** The wing's five numbers for one month (YYYY-MM), as on its organisation map. Private help is never counted here. */
export function womenNumbers(month: string, cases: Omit<WomenCase, "diary" | "files">[], meetings: WomenMeeting[], teams: WomenTeam[], leaders: WomanLeader[], now = Date.now()): WomenNumbers {
  const inMonth = (t?: string) => !!t && dayIST(t).startsWith(month);
  const open = cases.filter((c) => !isWomenPrivate(c));
  const calls = open.filter((c) => inMonth(c.createdAt));
  // Counted once it is answered, or once its 7 days are over.
  const due = calls.filter((c) => c.answer || now - Date.parse(c.createdAt) > ANSWER_DAYS * 864e5);
  const held = meetings.filter((m) => m.status === "held" && m.day.startsWith(month));
  return {
    calls: calls.length, closed: open.filter((c) => inMonth(c.closedAt)).length,
    answered: due.filter((c) => c.answer && Date.parse(c.answer.at) - Date.parse(c.createdAt) <= ANSWER_DAYS * 864e5).length, answeredOf: due.length,
    active: teams.filter((t) => t.kind !== "booth" && didIn(withMeetings(t, meetings), month)).length,
    meetings: held.length, came: held.reduce((n, m) => n + (m.came ?? 0), 0),
    booths: teams.filter(boothFull).length,
    ready: leaders.filter(leaderReady).length,
  };
}
