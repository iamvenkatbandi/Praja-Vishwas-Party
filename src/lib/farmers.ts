import { dayIST } from "./legal";
import { ANSWER_DAYS, wingAccess, wingOpen, wingWaits, type WingCase, type WingPlace } from "./wing-work";

/*
 * The Farmers' Wing's daily work: help calls, crop damage, buying centres, village meetings and local leaders.
 * Shared, so that the pages and the server use the same rules on who sees what, what is urgent and what is late.
 */

/** The kinds of help call. Crop damage and family support have their own tabs. */
export const farmTypes = {
  seeds: "Seeds or fertiliser",
  water: "Water",
  power: "Farm power",
  price: "Price or buying centre",
  payment: "Late crop payment",
  loan: "Bank loan",
  tenant: "Tenant proof",
  wages: "Farm wages",
  other: "Other farming problem",
  damage: "Crop damage",
  family: "Family support",
} as const;
export type FarmType = keyof typeof farmTypes;
export const helpTypes = (Object.keys(farmTypes) as FarmType[]).filter((t) => t !== "damage" && t !== "family");
/** During an election no names are taken for these: the state head switches that on. */
export const pausedTypes: FarmType[] = ["loan", "tenant"];

export const farmerKinds = { owner: "Land owner", tenant: "Tenant farmer", worker: "Farm worker" } as const;
export type FarmerKind = keyof typeof farmerKinds;
export const damageCauses = ["Rain", "Flood", "Hail", "Cyclone or wind", "Drought", "Pests or disease", "Animals", "Fire", "Other"] as const;
export const insuredKinds = { yes: "Insured", no: "Not insured", ask: "Insurance not known" } as const;
export type Insured = keyof typeof insuredKinds;

/** One damaged field. */
export interface CropDamage {
  crop: string;
  acres?: number;
  cause: string;
  at?: string; // when the damage happened
  insured: Insured;
  visitedAt?: string; // the wing reached the field
  reportedAt?: string; // the farmer reported the loss
  surveyAt?: string; // the officer looked at the field
}

export interface FarmCase extends WingCase {
  type: FarmType;
  farmer: FarmerKind;
  damage?: CropDamage;
}

export const centreOpen = { yes: "Open", no: "Closed" } as const;
export const centreWeigh = { fair: "Weighing fair", unfair: "Weighing not fair", unseen: "Weighing not checked" } as const;
export const centrePay = { ontime: "Payments on time", late: "Payments late", unseen: "Payments not known" } as const;
export interface CentreVisit {
  id: string;
  day: string;
  open: keyof typeof centreOpen;
  weigh: keyof typeof centreWeigh;
  pay: keyof typeof centrePay;
  note?: string;
  by: string;
}
/** A government or cooperative buying centre that the wing watches in the harvest season. */
export interface BuyingCentre extends WingPlace {
  id: string;
  name: string;
  crop: string;
  nextVisit?: string;
  visits: CentreVisit[]; // newest first
  endedAt?: string; // the season is over
  createdAt: string;
  updatedAt: string;
}
/** What is wrong at a centre, from its last visit. */
export const centreTrouble = (v?: CentreVisit) =>
  v ? [v.open === "no" && "closed", v.weigh === "unfair" && "weighing not fair", v.pay === "late" && "payments late"].filter((x): x is string => !!x) : [];

/** A village farmers' meeting (Rythu Sabha). Only numbers and problems, never a list of who came. */
export interface VillageMeeting extends WingPlace {
  id: string;
  day: string;
  time?: string; // 19:00
  spot?: string;
  status: "planned" | "held" | "missed";
  came?: number;
  women?: number;
  problems?: string;
  by: string;
  createdAt: string;
  updatedAt: string;
}

/** The leader of a mandal, or of a village when `village` is set. They have no login. */
export interface FarmTeam extends WingPlace {
  id: string;
  leader: string;
  mobile: string;
  days: string[]; // the days somebody of the wing spoke to them, newest first
  createdAt: string;
  updatedAt: string;
}

/* ---------- who sees what: the rules are in wingAccess ---------- */

const rules = wingAccess<Pick<FarmCase, "state" | "district" | "constituency" | "type" | "holderId">>(
  { president: "farmers_president", state: "farmers_state", helpline: "farmers_helpline", district: "farmers_district", place: "farmers_place", closed: "farmers_family" },
  (c) => c.type === "family",
);
export const {
  inArea: inFarmArea, head: farmHead, manage: farmManage, access: farmAccess, canHold,
  /** Watches buying centres, writes meetings and keeps the list of local leaders. */
  field: farmField,
  /** Opens the closed records of families in trouble. */
  closed: farmFamily,
  /** Switches election time on or off for a state. */
  stateHead: farmElection,
} = rules;

/* ---------- crop damage ---------- */

export interface FarmClock { key: "visited" | "reported"; label: string; target: string; due?: string; done?: string }
const plus = (iso: string, hours: number) => new Date(Date.parse(iso) + hours * 3600e3).toISOString();

/** The two times that count from the damage. The report matters only for an insured crop. */
export function damageClocks(d?: CropDamage): FarmClock[] {
  if (!d) return [];
  const list: FarmClock[] = [{ key: "visited", label: "Field visited", target: "24 hours from the damage", due: d.at && plus(d.at, 24), done: d.visitedAt }];
  if (d.insured !== "no") list.push({ key: "reported", label: d.insured === "ask" ? "Ask if it is insured, and report" : "Farmer reported the loss", target: "72 hours from the damage", due: d.at && plus(d.at, 72), done: d.reportedAt });
  return list;
}

type Head = Pick<FarmCase, "type" | "status" | "nextDate" | "createdAt" | "damage"> & { answered: boolean };
/** The first undone clock of an open crop damage record. */
export const nextClock = (c: Head) => (wingOpen(c) && !c.answered ? damageClocks(c.damage).find((k) => !k.done) : undefined);

/** What a problem waits for. Crop damage is not late after 7 days, because the survey and the claim take longer. */
export function farmWaits(c: Head, today = dayIST()): { text: string; late: boolean } | null {
  if (c.type === "family" && c.status === "new") return { text: "Call the family today", late: c.createdAt < plus(new Date().toISOString(), -24) };
  // Only the 7 days are lifted: a missing or passed date is still late.
  const waits = wingWaits(c.type === "damage" && c.status !== "new" ? { ...c, createdAt: `${today}T00:00:00+05:30` } : c, today);
  return waits;
}

/** The steps of one damaged field, with the day each was done. */
export const damageSteps = (c: Pick<FarmCase, "createdAt" | "damage"> & { answeredAt?: string }) => [
  { label: "Damage", at: c.damage?.at },
  { label: "Call written", at: c.createdAt },
  { label: "Field visited", at: c.damage?.visitedAt },
  ...(c.damage?.insured === "no" ? [] : [{ label: "Loss reported", at: c.damage?.reportedAt }]),
  { label: "Survey", at: c.damage?.surveyAt },
  { label: "Answer", at: c.answeredAt },
];

/* ---------- local leaders ---------- */

/** The same village, however it was typed. */
export const villageKey = (p: WingPlace) => [p.state, p.district, p.mandal, p.village ?? ""].map((x) => x.trim().toLowerCase().replace(/\s+/g, " ")).join("/");

/* ---------- the month in numbers ---------- */

export interface FarmNumbers {
  calls: number; closed: number;
  answered: number; answeredOf: number; // problems answered within 7 days
  visited: number; visitedOf: number; // damaged fields reached within 24 hours
  tenants: number;
  payments: number;
  villages: number;
}

/** The wing's five numbers for one month (YYYY-MM), as on its organisation map. Family support is never counted here. */
export function farmNumbers(month: string, cases: (Omit<FarmCase, "diary" | "files">)[], meetings: VillageMeeting[], teams: FarmTeam[], now = Date.now()): FarmNumbers {
  const inMonth = (t?: string) => !!t && dayIST(t).startsWith(month);
  const open = cases.filter((c) => c.type !== "family");
  const inDays = (c: (typeof open)[number]) => !!c.answer && Date.parse(c.answer.at) - Date.parse(c.createdAt) <= ANSWER_DAYS * 864e5;
  const calls = open.filter((c) => inMonth(c.createdAt));
  // Counted once it is answered, or once its 7 days are over.
  const due = calls.filter((c) => c.type !== "damage" && (c.answer || now - Date.parse(c.createdAt) > ANSWER_DAYS * 864e5));
  const fields = open.flatMap((c) => (c.damage?.at && inMonth(c.damage.at) ? [{ at: Date.parse(c.damage.at), visited: c.damage.visitedAt }] : []));
  const reached = (f: (typeof fields)[number]) => !!f.visited && Date.parse(f.visited) - f.at <= 24 * 3600e3;
  const fieldsDue = fields.filter((f) => f.visited || now - f.at > 24 * 3600e3);
  const solved = (t: FarmType) => open.filter((c) => c.type === t && c.answer?.kind === "yes" && inMonth(c.answer.at)).length;
  const active = new Set([
    ...meetings.filter((m) => m.village && m.status === "held" && m.day.startsWith(month)).map(villageKey),
    ...teams.filter((t) => t.village && t.days.some((d) => d.startsWith(month))).map(villageKey),
  ]);
  return {
    calls: calls.length, closed: open.filter((c) => inMonth(c.closedAt)).length,
    answered: due.filter(inDays).length, answeredOf: due.length,
    visited: fieldsDue.filter(reached).length, visitedOf: fieldsDue.length,
    tenants: solved("tenant"), payments: solved("payment"), villages: active.size,
  };
}
