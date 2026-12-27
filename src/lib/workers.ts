import { dayIST, daysTo } from "./legal";
import { ANSWER_DAYS, addMonths, didIn, wingAccess, wingOpen, wingWaits, type TeamAct, type WingCase, type WingPlace } from "./wing-work";

/*
 * The Workers' Wing's daily work: help calls, accidents, card camps, work groups and local teams. It is not a trade union.
 * Shared, so that the pages and the server use the same rules on who sees what and what is late.
 */

/** The kinds of problem. An accident has its own steps. Farm workers' pay stays with the Farmers' Wing. */
export const workerTypes = {
  accident: "Accident at work",
  pay: "Unpaid wages",
  removal: "Removed from work",
  papers: "PF or ESI papers",
  gig: "Gig and app work",
  away: "Worker away from home",
  card: "Worker card or its benefit",
  unsafe: "Unsafe work",
  other: "Another problem of a worker",
} as const;
export type WorkerType = keyof typeof workerTypes;
export const isAccident = (c: { type: WorkerType }) => c.type === "accident";
export const workerCallTypes = (Object.keys(workerTypes) as WorkerType[]).filter((type) => !isAccident({ type }));
/** During an election no names are taken for these: the state head switches that on. */
export const workersPaused: WorkerType[] = ["card"];
/** Calls of the Youth Wing that belong here since the Workers' Wing has its own page. Older records stay there. */
export const fromYouth = { wages: "pay", gig: "gig" } as const satisfies Record<string, WorkerType>;

/** Whose name is kept. Nothing about anybody below 18 is ever kept, only the parent. ask = came from the Grievance desk or another wing. */
export const workerCallers = { self: "The worker, 18 or older", family: "Family member", ask: "Age not asked yet" } as const;
export type WorkerCaller = keyof typeof workerCallers;

/** One more worker with the same problem, such as the workers of one employer. */
export interface SameWorker { id: string; name: string; mobile: string; who: WorkerCaller; agreedAt: string; by: string }

/* ---------- accidents: the five times of the wing's chart ---------- */

export const accidentSteps = {
  first: "First hour", // 108 is called and the family knows
  visit: "First day", // our person meets the family
  papers: "First week", // hospital, police and work papers
  claim: "First month", // the family sends the claim
} as const;
export type AccidentStep = keyof typeof accidentSteps;
export const accidentOrder = Object.keys(accidentSteps) as AccidentStep[];

export const accidentPapers = { hospital: "Hospital paper", police: "Police paper", work: "Proof of the work and the pay", card: "ESI or worker card" } as const;
/** The name inside a sentence. */
export const paperName = (k: AccidentPaper) => (k === "card" ? accidentPapers.card : accidentPapers[k].toLowerCase());
export type AccidentPaper = keyof typeof accidentPapers;
export const paperStates = { no: "Not there yet", yes: "The family has it", skip: "Not needed" } as const;
export type PaperState = keyof typeof paperStates;

export const hurtKinds = { hurt: "Hurt", died: "Died" } as const;
export type Hurt = keyof typeof hurtKinds;
/** Workers covered by ESI claim there and not from the employer, so this is asked first. */
export const esiKinds = { ask: "Not asked yet", yes: "Yes, ESI", no: "No ESI" } as const;
export type Esi = keyof typeof esiKinds;

/** no = the family does not want to send a claim. */
export interface AccidentMark { at: string; by: string; no?: boolean }
export interface Accident {
  /** The day it happened, or of the death. Not known when the record came from another desk. */
  day?: string; // YYYY-MM-DD
  hurt: Hurt;
  esi: Esi;
  papers: Partial<Record<AccidentPaper, PaperState>>;
  steps: Partial<Record<Exclude<AccidentStep, "papers">, AccidentMark>>;
  /** When it came from another desk or was opened again: the days to help count from here. */
  from?: string;
}
export const newAccident = (from?: string): Accident => ({ hurt: "hurt", esi: "ask", papers: {}, steps: {}, from });

export interface WorkerCase extends WingCase {
  type: WorkerType;
  who: WorkerCaller;
  employer?: string; // who has to pay. Never shown in a list
  others: SameWorker[];
  accident?: Accident;
}

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const PAPERS_IN = 7;
export const CLAIM_IN = 30;
/** Section 82 of the Code on Social Security: a claim is made within two years of the accident or the death. */
export const CLAIM_YEARS = 2;
type Head = Pick<WorkerCase, "type" | "status" | "nextDate" | "createdAt" | "accident" | "holderId" | "localName">;
/** The days of an accident: ours count from the call, the legal limit from the accident. */
export function accidentDays(c: Pick<Head, "accident" | "createdAt">) {
  const from = dayIST(c.accident?.from ?? c.createdAt);
  const day = c.accident?.day;
  // 29 February has no such day two years later, so it ends on the 28th.
  const last = day && `${+day.slice(0, 4) + CLAIM_YEARS}${day.slice(4) === "-02-29" ? "-02-28" : day.slice(4)}`;
  return { visit: from, papers: addDays(from, PAPERS_IN), claim: addDays(from, CLAIM_IN), last };
}
export const missingPapers = (a?: Accident) => (Object.keys(accidentPapers) as AccidentPaper[]).filter((k) => (a?.papers[k] ?? "no") === "no");
/** The step an accident is at, from 0 (first hour) to 4 (until it is settled). */
export function accidentAt(a?: Accident): number {
  if (!a?.steps.visit) return a?.steps.first ? 1 : 0;
  if (missingPapers(a).length && !a.steps.claim) return 2;
  return a.steps.claim ? 4 : 3;
}

type Waiting = { text: string; late: boolean } | null;
/** Shown as a warning when so few days are left for the claim. */
export const CLAIM_WARN = 60;
/** What a problem waits for. After an accident the family needs somebody the same day. */
export function workerWaits(c: Head & { answered: boolean }, today = dayIST()): Waiting {
  if (!isAccident(c) || !wingOpen(c) || c.answered) return wingWaits(c, today);
  const a = c.accident ?? newAccident();
  if (!a.steps.visit) return { text: "Meet the family today", late: dayIST(a.from ?? c.createdAt) < today };
  const by = accidentDays(c);
  if (!a.steps.claim) {
    const left = by.last ? daysTo(by.last, today) : Infinity;
    if (left < 0) return { text: "The 2 years for the claim are over. Ask a lawyer now", late: true };
    if (left <= CLAIM_WARN) return { text: `Only ${left} day${left === 1 ? "" : "s"} left to send the claim`, late: true };
    if (today > by.claim) return { text: "The claim is not sent after 1 month", late: true };
    const missing = missingPapers(a);
    if (missing.length && today >= by.papers) return { text: `Collect: ${missing.map(paperName).join(", ")}`, late: today > by.papers };
    if (!missing.length) return { text: "Help the family send the claim", late: false };
  }
  if (!c.holderId && !c.localName) return { text: "Choose the person who stays with the family", late: false };
  if (!c.nextDate) return { text: "No next date", late: true };
  if (c.nextDate < today) return { text: `The date passed ${-daysTo(c.nextDate, today)} day${daysTo(c.nextDate, today) === -1 ? "" : "s"} ago. Write what happened`, late: true };
  return null;
}

/* ---------- who sees what: the rules are in wingAccess ---------- */

const rules = wingAccess<Pick<WorkerCase, "state" | "district" | "constituency" | "type" | "holderId">>(
  { president: "workers_president", state: "workers_state", helpline: "workers_helpline", district: "workers_district", place: "workers_place" },
  () => false,
);
export const {
  inArea: inWorkersArea, head: workersHead, manage: workersManage, access: workersAccess, canHold: workersCanHold,
  /** Keeps the card camps, the work groups and the local teams. */
  field: workersField,
  /** Switches election time on or off for a state. */
  stateHead: workersStateHead,
} = rules;

/* ---------- card camps ---------- */

export const cardKinds = { eshram: "e-Shram card", board: "Building worker card" } as const;
export type CardKind = keyof typeof cardKinds;

/** A day on which workers get help with a government card. Only numbers, never who came. */
export interface CardCamp extends WingPlace {
  id: string;
  day: string; // YYYY-MM-DD
  spot: string;
  cards: CardKind[];
  helpers?: number;
  office?: { at: string; by: string }; // the labour office knows about the camp
  legalOk?: { at: string; by: string }; // the Legal Wing said yes to this day during an election
  status: "planned" | "held" | "missed";
  came?: number;
  sent?: number; // applications sent
  got: { day: string; n: number }[]; // cards that came, by the day they were written down
  back?: number; // applications that came back and must be sent again
  ends?: string; // YYYY-MM, the month in which these cards end
  told?: { at: string; by: string }; // the workers were told that their cards end
  by: string;
  createdAt: string;
  updatedAt: string;
}
export const cardsGot = (c: Pick<CardCamp, "got">) => c.got.reduce((n, x) => n + x.n, 0);
/** Cards that end this month, next month or ended already, and nobody told the workers yet. */
export const endsSoon = (c: Pick<CardCamp, "ends" | "told" | "got">, today = dayIST()) => !!c.ends && !c.told && cardsGot(c) > 0 && c.ends <= addMonths(today.slice(0, 7), 1);

/* ---------- local teams and work groups ---------- */

export const placeTeamKinds = { village: "Village team", ward: "Ward leader" } as const;
export const groupKinds = { adda: "Labour adda", stand: "Auto or lorry stand", yard: "Market yard", factory: "Factory area", delivery: "Delivery point", colony: "Colony", group: "Other work place" } as const;
export const workersTeamKinds = { ...placeTeamKinds, ...groupKinds };
export type WorkersTeamKind = keyof typeof workersTeamKinds;
export type GroupKind = keyof typeof groupKinds;
export const isGroup = (t: { kind: WorkersTeamKind }) => Object.hasOwn(groupKinds, t.kind);

/** met = it was the monthly meeting. */
export interface WorkersAct extends TeamAct { met?: boolean }
export interface WorkersTeam extends WingPlace {
  id: string;
  kind: WorkersTeamKind;
  name?: string; // the ward or the work group. A village team has the village
  leader: string;
  mobile: string;
  people: number; // with the leader
  women: number; // of them
  meets?: string; // the fixed day, such as "First Sunday, 7 am"
  next?: string; // YYYY-MM-DD, the next meeting
  acts: WorkersAct[]; // newest first
  createdAt: string;
  updatedAt: string;
}
const plain = (list: (string | undefined)[]) => list.map((x) => (x ?? "").trim().toLowerCase().replace(/[.,'’]/g, "").replace(/\s+/g, " ")).join("/");
type Spot = Pick<WingPlace, "state" | "district" | "mandal" | "village"> & { kind: WorkersTeamKind; name?: string };
/** Two records with the same key are about the same village, ward or work group. */
export const workersTeamKey = (t: Spot) => plain([isGroup(t) ? "group" : t.kind, t.state, t.district, ...(t.kind === "village" ? [t.mandal, t.village] : [t.name])]);
export const workersTeamName = (t: Pick<Spot, "kind" | "name" | "village">) => (t.kind === "village" ? t.village : t.name) ?? "";
/** As on the team map: a work group has 10 or more workers, and one above 50 becomes two. */
export const GROUP_MIN = 10;
export const GROUP_MAX = 50;

/* ---------- the month in numbers ---------- */

export interface WorkersNumbers {
  calls: number; accidents: number; answered: number; answeredOf: number;
  active: number; // villages, wards and work groups that did something
  meetings: number;
  cards: number; // workers who got a card
  cases: number; // pay and accident cases closed
  women: number; people: number; // in the local teams and work groups, as they are today
}
const payOrAccident: WorkerType[] = ["pay", "removal", "accident"];

/** The wing's five numbers for one month (YYYY-MM), as on its organisation map. */
export function workersNumbers(month: string, cases: Omit<WorkerCase, "diary" | "files">[], camps: CardCamp[], teams: WorkersTeam[], now = Date.now()): WorkersNumbers {
  const inMonth = (t?: string) => !!t && dayIST(t).startsWith(month);
  const calls = cases.filter((c) => !isAccident(c) && inMonth(c.createdAt));
  // Counted once it is answered, or once its 7 days are over.
  const due = calls.filter((c) => c.answer || now - Date.parse(c.createdAt) > ANSWER_DAYS * 864e5);
  return {
    calls: calls.length, accidents: cases.filter((c) => isAccident(c) && inMonth(c.createdAt)).length,
    answered: due.filter((c) => c.answer && Date.parse(c.answer.at) - Date.parse(c.createdAt) <= ANSWER_DAYS * 864e5).length, answeredOf: due.length,
    active: teams.filter((t) => didIn(t, month)).length,
    meetings: teams.reduce((n, t) => n + t.acts.filter((a) => a.met && a.day.startsWith(month)).length, 0),
    cards: Math.max(0, camps.reduce((n, c) => n + c.got.filter((g) => g.day.startsWith(month)).reduce((m, g) => m + g.n, 0), 0)),
    cases: cases.filter((c) => payOrAccident.includes(c.type) && inMonth(c.closedAt)).length,
    women: teams.reduce((n, t) => n + t.women, 0), people: teams.reduce((n, t) => n + t.people, 0),
  };
}
