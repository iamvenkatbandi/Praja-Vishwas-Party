import { dayIST, daysTo } from "./legal";
import type { PassWing } from "./wing-pass";
import { ANSWER_DAYS, didIn, wingAccess, wingOpen, wingWaits, type TeamAct, type WingCase, type WingPlace, type WingState } from "./wing-work";

/*
 * The Professionals' Wing's daily work: questions for an expert, free Service Days, the experts themselves, council voters and the colour of each local team.
 * Shared, so that the pages and the server use the same rules on who sees what and what is late.
 */

/* ---------- experts ---------- */

export const expertJobs = {
  doctor: "Doctor or nurse", lawyer: "Lawyer", teacher: "Teacher or lecturer", engineer: "Engineer", accounts: "Accountant or bank expert", farm: "Farm or animal expert", it: "IT expert", other: "Another expert",
} as const;
export type ExpertJob = keyof typeof expertJobs;
const aJob: Record<ExpertJob, string> = { doctor: "a doctor", lawyer: "a lawyer", teacher: "a teacher", engineer: "an engineer", accounts: "an accountant", farm: "a farm expert", it: "an IT expert", other: "an expert" };

/** Where an expert works. Serving government staff may not join a party, so they are never kept here. */
export const expertPlaces = {
  own: "Own practice, own office or a private employer",
  retired: "Retired",
  ask: "Aided school, university, public sector or contract work",
  government: "Serving government staff",
} as const;
export type ExpertPlace = Exclude<keyof typeof expertPlaces, "government">;

/** A professional who gives time for free, and agreed that the wing keeps their name and number. */
export interface ProExpert extends WingPlace {
  id: string;
  job: ExpertJob;
  name: string;
  mobile: string;
  skill: string; // the degree and what they know best
  works: ExpertPlace;
  legalOk?: boolean; // for "ask": the Legal Wing said yes
  /** Somebody saw the proof of the job and the degree. Only then the expert gets questions. */
  check?: { at: string; by: string };
  /** In the ready list for floods and cyclones: the day they last said yes. */
  ready?: string; // YYYY-MM-DD
  agreedAt: string;
  by: string;
  createdAt: string;
  updatedAt: string;
}
/** Experts of the ready list are asked again after 3 months. */
export const READY_DAYS = 90;
export const readyToAsk = (e: Pick<ProExpert, "ready">, today = dayIST()) => !!e.ready && -daysTo(e.ready, today) >= READY_DAYS;

/* ---------- questions ---------- */

export const proTypes = {
  health: "Health",
  law: "Law or land papers",
  study: "Studies or career",
  building: "House, road or building",
  tax: "Tax or accounts",
  loan: "Loan, insurance or scheme",
  farm: "Crops or animals",
  computer: "Phone, computer or online service",
  other: "Another question for an expert",
} as const;
export type ProType = keyof typeof proTypes;
export const expertFor: Record<ProType, ExpertJob> = { health: "doctor", law: "lawyer", study: "teacher", building: "engineer", tax: "accounts", loan: "accounts", farm: "farm", computer: "it", other: "other" };
/** During an election no names are taken for these: the state head switches that on. */
export const proPaused: ProType[] = ["loan"];

/** Whose name is kept. Nothing about anybody below 18 is ever kept, only the parent. ask = came from the Grievance desk or another wing. */
export const proCallers = { self: "The person, 18 or older", family: "Parent or family member", ask: "Age not asked yet" } as const;
export type ProCaller = keyof typeof proCallers;

/** The expert who said yes to one question. talks = the expert agreed that the person gets the phone number. */
export interface CaseExpert { id: string; name: string; talks: boolean; at: string }

export interface ProCase extends WingCase {
  type: ProType;
  who: ProCaller;
  expert?: CaseExpert;
  /** Another wing asks this for one of its own problems. `name` and `mobile` are then of the colleague who asks, never of the person. */
  asked?: { wing: PassWing; id: string; caseNo: string };
  /** A month after closing, the person is asked if it is really solved. */
  backDay?: string; // YYYY-MM-DD
  back?: { at: string; by: string };
}

/* The rules are in wingAccess. This wing has no closed records. */
const rules = wingAccess<Pick<ProCase, "state" | "district" | "constituency" | "holderId">>(
  { president: "professionals_president", state: "professionals_state", helpline: "professionals_helpline", district: "professionals_district", place: "professionals_place" },
  () => false,
);
export const {
  inArea: inProArea, head: proHead, manage: proManage, access: proAccess, canHold: proCanHold,
  /** Plans Service Days, checks experts and keeps the local teams and the council voter numbers. */
  field: proField,
  /** Switches election time on or off for a state. */
  stateHead: proStateHead,
} = rules;
type User = Parameters<typeof proField>[0];
/** Experts are few, so a constituency coordinator finds them in the whole district. */
export const inExpertArea = (u: User, e: Pick<WingPlace, "state" | "district" | "constituency">) =>
  inProArea(u, e) || (u.role === "professionals_place" && u.scopeState === e.state && u.scopeDistrict === e.district);

/** An expert must be found in this many days. */
export const EXPERT_DAYS = 2;
/** The person is called again this many days after closing. */
export const BACK_DAYS = 30;
export const backFrom = (today = dayIST()) => new Date(Date.parse(`${today}T00:00:00Z`) + BACK_DAYS * 864e5).toISOString().slice(0, 10);

export const needsExpert = (c: Pick<ProCase, "status" | "expert"> & { answered: boolean }) => wingOpen(c) && !c.answered && !c.expert;

/** What a question waits for: first an expert, then the answer, and a month later one more call. */
export function proWaits(c: Pick<ProCase, "type" | "status" | "nextDate" | "createdAt" | "expert" | "asked" | "backDay" | "back"> & { answered: boolean }, today = dayIST()): { text: string; late: boolean } | null {
  if (!wingOpen(c)) return c.backDay && !c.back && c.backDay <= today ? { text: "Call back: is it solved?", late: -daysTo(c.backDay, today) > ANSWER_DAYS } : null;
  if (c.answered && c.asked) return { text: "Tell your colleague the answer, then close", late: false };
  const age = -daysTo(dayIST(c.createdAt), today);
  if (needsExpert(c) && age <= ANSWER_DAYS) return age > EXPERT_DAYS ? { text: `No expert after ${age} days. Find ${aJob[expertFor[c.type]]}`, late: true } : { text: `Find ${aJob[expertFor[c.type]]}`, late: false };
  return wingWaits(c, today);
}

/* ---------- Service Days ---------- */

/** One free day in a mandal. Only numbers: never a list of the people who came, an illness, a report or a debt. */
export interface ServiceDay extends WingPlace {
  id: string;
  day: string; // YYYY-MM-DD
  spot?: string;
  status: "planned" | "held" | "missed";
  experts: { id: string; name: string; job: ExpertJob }[]; // the experts who said yes
  came?: number;
  helped?: number; // of them, how many got help
  legalOk?: { at: string; by: string }; // the Legal Wing said yes to this day during an election
  by: string;
  createdAt: string;
  updatedAt: string;
}
export const hasDoctor = (d: Pick<ServiceDay, "experts">) => d.experts.some((e) => e.job === "doctor");
export const mandalKey = (p: Pick<WingPlace, "state" | "district" | "mandal">) => [p.state, p.district, p.mandal].map((x) => x.trim().toLowerCase().replace(/\s+/g, " ")).join("/");

/* ---------- council voters ---------- */

/** The four council seats due in early 2027. `from` is the day the form opened again after the final or draft roll. */
export const councilSeats = {
  "tg-hyderabad": { state: "TG", voters: "graduates", name: "Graduates: Mahabubnagar, Ranga Reddy and Hyderabad", form: "Form 18", from: "2026-12-30" },
  "tg-warangal": { state: "TG", voters: "graduates", name: "Graduates: Warangal, Khammam and Nalgonda", form: "Form 18", from: "2026-12-30" },
  "ap-godavari": { state: "AP", voters: "teachers", name: "Teachers: East and West Godavari", form: "Form 19", from: "2026-12-23" },
  "ap-krishna": { state: "AP", voters: "teachers", name: "Teachers: Krishna and Guntur", form: "Form 19", from: "2026-12-23" },
} as const satisfies Record<string, { state: WingState; voters: string; name: string; form: string; from: string }>;
export type CouncilSeat = keyof typeof councilSeats;

/** One day's help with the voter form. Only a number, never a name, and never who somebody votes for. */
export interface CouncilHelp extends WingPlace {
  id: string;
  seat: CouncilSeat;
  day: string;
  helped: number;
  by: string;
  createdAt: string;
}

/* ---------- local teams ---------- */

export const proTeamKinds = { circle: "Town circle", expert: "Expert Team", village: "Village contact", ward: "Ward contact" } as const;
export type ProTeamKind = keyof typeof proTeamKinds;
export interface ProTeam extends WingPlace {
  id: string;
  kind: ProTeamKind;
  name?: string; // the circle, the Expert Team or the ward. A village contact has the village
  leader: string;
  mobile: string;
  people: number; // with the leader
  women: number;
  acts: TeamAct[]; // newest first
  createdAt: string;
  updatedAt: string;
}
export const proTeamKey = (t: Pick<ProTeam, "kind" | "name" | "state" | "district" | "mandal" | "village">) =>
  [t.kind, t.state, t.district, ...(t.kind === "village" ? [t.mandal, t.village] : [t.kind === "expert" ? t.mandal : "", t.name])].map((x) => (x ?? "").trim().toLowerCase().replace(/\s+/g, " ")).join("/");
export const proTeamName = (t: Pick<ProTeam, "kind" | "name" | "village">) => (t.kind === "village" ? t.village : t.name) ?? "";

/* ---------- the month in numbers ---------- */

export interface ProNumbers {
  calls: number; closed: number;
  answered: number; answeredOf: number; // questions answered within 7 days
  experts: number; // with the job and degree checked, as they are today
  mandals: number; // that held a Service Day
  helped: number; // at Service Days, and by an answer
  villages: number; // with a contact who was active
  women: number; people: number; // in the local teams, as they are today
}

/** The wing's five numbers for one month (YYYY-MM), as on its organisation map. */
export function proNumbers(month: string, cases: Omit<ProCase, "diary" | "files">[], days: ServiceDay[], experts: Pick<ProExpert, "check">[], teams: ProTeam[], now = Date.now()): ProNumbers {
  const inMonth = (t?: string) => !!t && dayIST(t).startsWith(month);
  const sum = (list: number[]) => list.reduce((n, x) => n + x, 0);
  const calls = cases.filter((c) => inMonth(c.createdAt));
  // Counted once it is answered, or once its 7 days are over.
  const due = calls.filter((c) => c.answer || now - Date.parse(c.createdAt) > ANSWER_DAYS * 864e5);
  const held = days.filter((d) => d.status === "held" && d.day.startsWith(month));
  return {
    calls: calls.length, closed: cases.filter((c) => inMonth(c.closedAt)).length,
    answered: due.filter((c) => c.answer && Date.parse(c.answer.at) - Date.parse(c.createdAt) <= ANSWER_DAYS * 864e5).length, answeredOf: due.length,
    experts: experts.filter((e) => e.check).length,
    mandals: new Set(held.map(mandalKey)).size,
    // A question from another wing is counted there, not here.
    helped: sum(held.map((d) => d.helped ?? 0)) + cases.filter((c) => !c.asked && c.answer && c.answer.kind !== "no" && inMonth(c.answer.at)).length,
    villages: teams.filter((t) => t.kind === "village" && didIn(t, month)).length,
    women: sum(teams.map((t) => t.women)), people: sum(teams.map((t) => t.people)),
  };
}
