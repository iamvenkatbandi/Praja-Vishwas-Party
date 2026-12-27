import { dayIST, daysTo } from "./legal";
import { ANSWER_DAYS, addMonths, didIn, wingAccess, wingOpen, wingWaits, type TeamAct, type WingCase, type WingPlace } from "./wing-work";

/*
 * The Traders and Small Business Wing's daily work: help calls, losses and online fraud, papers and loans, market groups and local
 * teams. It never collects money. Shared, so that the pages and the server use the same rules on who sees what and what is late.
 */

/** The kinds of problem. Money lost online and a loss have their own steps. The pay of shop staff belongs to the Workers' Wing. */
export const traderTypes = {
  fraud: "Money lost online",
  loss: "Fire, flood or theft",
  vendor: "Vendor told to move",
  late: "Late payment by a buyer",
  power: "Power or water cut",
  rules: "Unfair rule of a big buyer or app",
  licence: "Licence or its fee",
  tax: "GST or tax notice",
  register: "Business registration",
  loan: "Loan or scheme",
  other: "Another problem of a business",
} as const;
export type TraderType = keyof typeof traderTypes;
type Typed = { type: TraderType };
export const isLoss = (c: Typed) => c.type === "fraud" || c.type === "loss";
export const paperTypes: TraderType[] = ["licence", "tax", "register", "loan"];
export const isPaper = (c: Typed) => paperTypes.includes(c.type);
/** The three lists a problem can be in. Each has its own tab. */
export const traderLists = { calls: "Help calls", losses: "Loss and fraud", papers: "Papers and loans" } as const;
export type TraderList = keyof typeof traderLists;
export const listOf = (c: Typed): TraderList => (isLoss(c) ? "losses" : isPaper(c) ? "papers" : "calls");
export const typesIn = (list: TraderList) => (Object.keys(traderTypes) as TraderType[]).filter((type) => listOf({ type }) === list);
/** During an election no names are taken for these: the state head switches that on. */
export const tradersPaused: TraderType[] = ["loan"];

/** Whose name is kept. ask = came from the Grievance desk or another wing. */
export const traderCallers = { self: "The owner, 18 or older", family: "Family member", ask: "Age not asked yet" } as const;
export type TraderCaller = keyof typeof traderCallers;

/** One more business with the same problem, such as the vendors of one street. */
export interface SameTrader { id: string; name: string; mobile: string; who: TraderCaller; agreedAt: string; by: string }

/* ---------- a loss: the five times of the wing's chart ---------- */

export const lossTimes = ["First hour", "First day", "First week", "First month", "Until it is settled"] as const;
export const lossSteps = {
  fraud: { first: "1930 was called", visit: "The bank was told", claim: "The bank answered in writing" },
  loss: { first: "101 or 112 was called, or nobody is in danger", visit: "Our person went to the shop", insurer: "The owner told the insurance company", claim: "The claim or the request for help was sent" },
} as const;
export type LossStep = "first" | "visit" | "insurer" | "claim";
export const stepName = (type: TraderType, step: LossStep): string | undefined => (type === "fraud" || type === "loss" ? (lossSteps[type] as Partial<Record<LossStep, string>>)[step] : undefined);

export const lossPapers = {
  fraud: { number: "Complaint number of 1930 or the website", bank: "Written proof that the bank was told", proof: "Messages and payment details" },
  loss: { photos: "Photos of the damage", stock: "Stock list and bills", police: "Police or fire paper" },
} as const;
export type LossPaper = keyof typeof lossPapers.fraud | keyof typeof lossPapers.loss;
export const papersOf = (type: TraderType) => (type === "fraud" ? lossPapers.fraud : lossPapers.loss) as Partial<Record<LossPaper, string>>;
/** The name inside a sentence. */
export const paperName = (type: TraderType, k: LossPaper) => (papersOf(type)[k] ?? "").replace(/^[A-Z]/, (x) => x.toLowerCase());
export const paperStates = { no: "Not there yet", yes: "The owner has it", skip: "Not needed" } as const;
export type PaperState = keyof typeof paperStates;
export const insuredKinds = { ask: "Not asked yet", yes: "Yes", no: "No" } as const;
export type Insured = keyof typeof insuredKinds;

/** no = there is nothing to claim, or the owner does not want to. */
export interface LossMark { at: string; by: string; no?: boolean }
export interface Loss {
  /** The day it happened. Not known when the record came from another desk. */
  day?: string; // YYYY-MM-DD
  amount?: number; // rupees, as the owner says. Shown only on the page of the record
  insured: Insured; // only for a fire, flood or theft
  papers: Partial<Record<LossPaper, PaperState>>;
  steps: Partial<Record<LossStep, LossMark>>;
  /** When it came from another desk or was opened again: the days to help count from here. */
  from?: string;
}
export const newLoss = (from?: string): Loss => ({ insured: "ask", papers: {}, steps: {}, from });

export interface TraderCase extends WingCase {
  type: TraderType;
  who: TraderCaller;
  business?: string; // the name of the shop. Never shown in a list
  others: SameTrader[];
  due?: string; // YYYY-MM-DD, the last day on the notice or paper. Not for a loss
  loss?: Loss;
}

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
/** The Reserve Bank's rules for payments from 1 January 2027: tell the bank and 1930 within 5 days, and the bank decides within 45. */
export const RULE_FROM = "2027-01-01";
export const REPORT_IN = 5;
export const BANK_IN = 45;
export const PAPERS_IN = 7;
export const CLAIM_IN = 30;
type Head = Pick<TraderCase, "type" | "status" | "nextDate" | "createdAt" | "loss" | "due" | "holderId" | "localName">;
/** The days of a loss: ours count from the call, the 5 days of the Reserve Bank from the payment. */
export function lossDays(c: Pick<Head, "type" | "loss" | "createdAt">) {
  const from = dayIST(c.loss?.from ?? c.createdAt);
  const day = c.loss?.day;
  const told = c.loss?.steps.visit && dayIST(c.loss.steps.visit.at);
  if (c.type !== "fraud") return { visit: from, insurer: from, papers: addDays(from, PAPERS_IN), claim: addDays(from, CLAIM_IN), last: undefined };
  return { visit: from, insurer: from, papers: addDays(from, PAPERS_IN), claim: addDays(told ?? from, BANK_IN), last: day && day >= RULE_FROM ? addDays(day, REPORT_IN) : undefined };
}
export const missingPapers = (c: Pick<Head, "type" | "loss">) => (Object.keys(papersOf(c.type)) as LossPaper[]).filter((k) => (c.loss?.papers[k] ?? "no") === "no");
/** Whether the insurance company still has to hear about it. */
export const insurerWaits = (c: Pick<Head, "type" | "loss">) => c.type === "loss" && c.loss?.insured !== "no" && !c.loss?.steps.insurer;
/** The step a loss is at, from 0 (first hour) to 4 (until it is settled). */
export function lossAt(c: Pick<Head, "type" | "loss">): number {
  const s = c.loss?.steps ?? {};
  if (c.type === "fraud" && !s.first) return 0;
  if (!s.visit || insurerWaits(c)) return s.first || s.visit ? 1 : 0;
  if (s.claim) return 4;
  return missingPapers(c).length ? 2 : 3;
}

type Waiting = { text: string; late: boolean } | null;
const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;
/** Shown as a warning when so few days are left on a notice or paper. */
export const DUE_WARN = 7;

function lossWaits(c: Head, today: string): Waiting {
  const l = c.loss ?? newLoss();
  const by = lossDays(c);
  if (c.type === "fraud") {
    // Every hour makes the money harder to stop, so both are late from the first minute.
    const left = by.last ? daysTo(by.last, today) : undefined;
    const more = left === undefined ? "" : left < 0 ? `. The ${REPORT_IN} days of the rule are over, do it anyway` : left === 0 ? ". Today is the last day of the rule" : `. ${days(left)} left in the rule`;
    if (!l.steps.first) return { text: `Call 1930 now${l.steps.visit ? "" : ", then the bank"}${more}`, late: true };
    if (!l.steps.visit) return { text: `1930 was called, the bank is not told${more}`, late: true };
  } else {
    if (!l.steps.visit) return { text: "Visit the shop today", late: by.visit < today };
    if (insurerWaits(c)) return { text: l.insured === "ask" ? "Ask if the shop is insured" : "The owner must tell the insurance company today", late: by.insurer < today };
  }
  if (!l.steps.claim) {
    if (today > by.claim) return { text: c.type === "fraud" ? `No answer of the bank after ${BANK_IN} days. The owner can write to the RBI Ombudsman` : "The claim is not sent after 1 month", late: true };
    const missing = missingPapers(c);
    if (missing.length && today >= by.papers) return { text: `Collect: ${missing.map((k) => paperName(c.type, k)).join(", ")}`, late: today > by.papers };
    if (!missing.length && c.type === "loss") return { text: l.insured === "yes" ? "Help the owner send the claim" : "Help the owner ask for a loan or relief", late: false };
  }
  if (!c.holderId && !c.localName) return { text: "Choose the person who stays with the owner", late: false };
  if (!c.nextDate) return { text: "No next date", late: true };
  if (c.nextDate < today) return { text: `The date passed ${days(-daysTo(c.nextDate, today))} ago. Write what happened`, late: true };
  return null;
}
/** What a problem waits for. The last day on a notice comes before our own dates. */
export function traderWaits(c: Head & { answered: boolean }, today = dayIST()): Waiting {
  if (!wingOpen(c) || c.answered) return wingWaits(c, today);
  if (isLoss(c)) return lossWaits(c, today);
  if (c.due) {
    const left = daysTo(c.due, today);
    if (left < 0) return { text: `The last day passed ${days(-left)} ago. Ask an accountant or a lawyer now`, late: true };
    if (left <= DUE_WARN) return { text: left ? `Only ${days(left)} left on the paper` : "Today is the last day on the paper", late: true };
  }
  return wingWaits(c, today);
}

/* ---------- who sees what: the rules are in wingAccess ---------- */

const rules = wingAccess<Pick<TraderCase, "state" | "district" | "constituency" | "type" | "holderId">>(
  { president: "traders_president", state: "traders_state", helpline: "traders_helpline", district: "traders_district", place: "traders_place" },
  () => false,
);
export const {
  inArea: inTradersArea, head: tradersHead, manage: tradersManage, access: tradersAccess, canHold: tradersCanHold,
  /** Keeps the reminders, the help days, the market groups and the local teams. */
  field: tradersField,
  /** Switches election time on or off for a state. */
  stateHead: tradersStateHead,
} = rules;

/* ---------- somebody asked for money in the party's name ---------- */

/** Only the Founder opens it. The wing sees neither the record nor that there is one. */
export interface MoneyComplaint extends WingPlace {
  id: string;
  no: string;
  day?: string; // YYYY-MM-DD
  about: string; // who asked, as the caller says
  what: string;
  /** Empty when the caller does not want to give a name. */
  name?: string;
  mobile?: string;
  status: "open" | "closed";
  notes: { at: string; text: string }[]; // the Founder's own, newest first
  createdAt: string;
  createdBy: string;
}

/* ---------- reminders for a paper, and free help days: only numbers ---------- */

export const reminderKinds = { food: "Food licence fee", trade: "Trade licence", gst: "GST return", shop: "Shop registration", other: "Another paper" } as const;
export type ReminderKind = keyof typeof reminderKinds;
/** Shops of one place that all have a paper due. Never which shops. */
export interface PaperReminder extends WingPlace {
  id: string;
  kind: ReminderKind;
  spot: string; // the street or the group
  shops: number;
  due: string; // YYYY-MM-DD
  told?: { at: string; by: string };
  by: string;
  createdAt: string;
}
/** Not told yet, and due within a month or passed already. */
export const remindNow = (r: Pick<PaperReminder, "told" | "due">, today = dayIST()) => !r.told && daysTo(r.due, today) <= 30;

/** One free day a month in each district, with an accountant. Only numbers, never who came. */
export interface HelpDay extends WingPlace {
  id: string;
  day: string; // YYYY-MM-DD
  spot: string;
  expert?: { at: string; by: string }; // an accountant said yes to this day
  legalOk?: { at: string; by: string }; // the Legal Wing said yes to this day during an election
  status: "planned" | "held" | "missed";
  came?: number;
  ready?: number; // licence, registration, tax and loan files made ready
  by: string;
  createdAt: string;
  updatedAt: string;
}

/* ---------- local teams, market groups and buying together ---------- */

export const placeTeamKinds = { village: "Village team", ward: "Ward leader" } as const;
export const groupKinds = { street: "Market street", vending: "Vending place", industrial: "Industrial area", yard: "Market yard", wholesale: "Wholesale market", market: "Other market" } as const;
export const tradersTeamKinds = { ...placeTeamKinds, ...groupKinds };
export type TradersTeamKind = keyof typeof tradersTeamKinds;
export type GroupKind = keyof typeof groupKinds;
export const isGroup = (t: { kind: TradersTeamKind }) => Object.hasOwn(groupKinds, t.kind);

/** met = it was the monthly meeting. */
export interface TradersAct extends TeamAct { met?: boolean }
export interface TradersTeam extends WingPlace {
  id: string;
  kind: TradersTeamKind;
  name?: string; // the ward or the market group. A village team has the village
  leader: string;
  mobile: string;
  people: number; // businesses in a group, people in a team, with the leader
  women: number; // of them, or run by a woman
  meets?: string; // the fixed day, such as "First Monday, 8 am"
  next?: string; // YYYY-MM-DD, the next meeting
  acts: TradersAct[]; // newest first
  createdAt: string;
  updatedAt: string;
}
const plain = (list: (string | undefined)[]) => list.map((x) => (x ?? "").trim().toLowerCase().replace(/[.,'’]/g, "").replace(/\s+/g, " ")).join("/");
type Spot = Pick<WingPlace, "state" | "district" | "mandal" | "village"> & { kind: TradersTeamKind; name?: string };
/** Two records with the same key are about the same village, ward or market group. */
export const tradersTeamKey = (t: Spot) => plain([isGroup(t) ? "group" : t.kind, t.state, t.district, ...(t.kind === "village" ? [t.mandal, t.village] : [t.name])]);
export const tradersTeamName = (t: Pick<Spot, "kind" | "name" | "village">) => (t.kind === "village" ? t.village : t.name) ?? "";
/** As on the team map: a market group has 10 or more businesses, and one above 50 becomes two. */
export const GROUP_MIN = 10;
export const GROUP_MAX = 50;

/** Shops of one market group that ask for a price together. Each orders in its own name, pays the supplier itself and sets its own selling price. */
export interface JointOrder {
  id: string;
  team: string; // the market group
  item: string; // "Rice bags, 25 kg"
  shops: number;
  by?: string; // YYYY-MM-DD, prices are asked until this day
  legalOk?: { at: string; by: string }; // the Legal Wing checked the plan
  prices: { id: string; supplier: string; price: number; per: string }[];
  status: "asking" | "ordered" | "stopped";
  chosen?: string; // the price the shops took
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}
export const PRICES_MIN = 3;
/** Why the shops cannot order yet. */
export const orderNeeds = (o: Pick<JointOrder, "prices" | "legalOk">) =>
  [o.prices.length < PRICES_MIN && `${PRICES_MIN} prices to compare`, !o.legalOk && "a yes from the Legal Wing"].filter(Boolean).join(" and ");

/* ---------- the month in numbers ---------- */

export interface TradersNumbers {
  calls: number; losses: number; answered: number; answeredOf: number;
  active: number; // villages, wards and market groups that did something
  meetings: number;
  papers: number; // licence, tax and loan files helped
  cases: number; // the other problems closed
  women: number; people: number; // in the local teams, as they are today
}

/** The wing's five numbers for one month (YYYY-MM), as on its organisation map. */
export function tradersNumbers(month: string, cases: Omit<TraderCase, "diary" | "files">[], helpDays: HelpDay[], teams: TradersTeam[], now = Date.now()): TradersNumbers {
  const inMonth = (t?: string) => !!t && dayIST(t).startsWith(month);
  const calls = cases.filter((c) => !isLoss(c) && inMonth(c.createdAt));
  // Counted once it is answered, or once its 7 days are over.
  const due = calls.filter((c) => c.answer || now - Date.parse(c.createdAt) > ANSWER_DAYS * 864e5);
  // A record that was only emptied because the person asked for it helped nobody.
  const closed = cases.filter((c) => inMonth(c.closedAt) && c.answer);
  // A group's members are businesses, so only the local teams have posts to count.
  const local = teams.filter((t) => !isGroup(t));
  return {
    calls: calls.length, losses: cases.filter((c) => isLoss(c) && inMonth(c.createdAt)).length,
    answered: due.filter((c) => c.answer && Date.parse(c.answer.at) - Date.parse(c.createdAt) <= ANSWER_DAYS * 864e5).length, answeredOf: due.length,
    active: teams.filter((t) => didIn(t, month)).length,
    meetings: teams.reduce((n, t) => n + t.acts.filter((a) => a.met && a.day.startsWith(month)).length, 0),
    papers: closed.filter(isPaper).length + helpDays.reduce((n, d) => n + (d.status === "held" && d.day.startsWith(month) ? (d.ready ?? 0) : 0), 0),
    cases: closed.filter((c) => !isPaper(c)).length,
    women: local.reduce((n, t) => n + t.women, 0), people: local.reduce((n, t) => n + t.people, 0),
  };
}

/** Open files whose last day is in this month or passed already. */
export const dueThisMonth = (c: Pick<TraderCase, "type" | "status" | "due" | "answer">, today = dayIST()) => isPaper(c) && wingOpen(c) && !c.answer && !!c.due && c.due < `${addMonths(today.slice(0, 7), 1)}-01`;
