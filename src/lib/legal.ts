import { legalZones } from "./legal-map";
import type { AdminUser, Bilingual } from "./types";

/*
 * The Legal Wing's daily work: help calls, cases, notices and filings. For party leaders and members, on party matters only.
 * Shared, so that the pages and the server use the same rules on who sees what, what is urgent and what is late.
 * Times are Indian time wherever a person reads or writes them.
 */

export const legalTypes = {
  arrest: "Arrest or false case",
  attack: "Attack on a member",
  court: "Court case",
  election: "Election case",
  notice: "Notice received",
  defamation: "Fake video or defamation",
  advice: "Question from a leader",
} as const;
export type LegalType = keyof typeof legalTypes;

/** new = nobody has it yet; given = the lawyer has not accepted yet; refused = not a matter for the wing. */
export type LegalStatus = "new" | "given" | "active" | "closed" | "refused";
export const legalStatus: Record<LegalStatus, { label: string; badge: string }> = {
  new: { label: "Needs a lawyer", badge: "new" },
  given: { label: "Waiting for the lawyer", badge: "pending" },
  active: { label: "Working on it", badge: "verified" },
  closed: { label: "Closed", badge: "closed" },
  refused: { label: "Not taken", badge: "closed" },
};

export interface LegalLine { id: string; at: string; by: string; text: string }
export interface LegalProof {
  id: string;
  title: string;
  from: string; // who gave it
  at: string;
  by: string;
  fileId?: string;
  fileType?: string;
  holder?: string; // who keeps the original, when it is not in the control room (a video, a phone)
}

/** asked = waiting for the Legal Fund in-charge; approved = may be spent; paid = the party has paid it. Only a record: no money passes through. */
export type CostStatus = "asked" | "approved" | "refused" | "paid";
export const costStatus: Record<CostStatus, { label: string; badge: string }> = {
  asked: { label: "Waiting for approval", badge: "pending" },
  approved: { label: "Approved, not paid", badge: "new" },
  refused: { label: "Not approved", badge: "closed" },
  paid: { label: "Paid", badge: "verified" },
};
export interface LegalCost {
  id: string;
  what: string; // without names: the Legal Fund in-charge reads it
  amount: number; // whole rupees
  status: CostStatus;
  at: string;
  by: string;
  byId: string;
  decidedAt?: string;
  decidedBy?: string;
  why?: string; // why it was not approved
  paidAt?: string;
  paidBy?: string;
  ref?: string; // bill or payment number
}

export interface LegalCase {
  id: string;
  caseNo: string; // LW-00001
  type: LegalType;
  title: string; // a few words, without names: it shows in lists
  summary: string;
  otherSide?: string;
  state: string;
  district: string;
  place?: string; // police station or court
  factNo?: string; // its record in the Fact check desk
  memberId: string;
  memberNo: string;
  memberName: string;
  memberMobile: string;
  callerName: string;
  callerMobile: string;
  status: LegalStatus;
  callAt: string;
  arrestAt?: string;
  calledBackAt?: string;
  reachedAt?: string;
  courtAt?: string;
  released?: boolean; // let go before court, so there is no first court day
  nextDate?: string; // YYYY-MM-DD
  nextWhat?: string;
  lawyerId?: string;
  standInId?: string;
  helperIds: string[]; // advisers and other lawyers asked to help
  result?: string;
  reason?: string; // why it was not taken
  diary: LegalLine[];
  proof: LegalProof[];
  costs?: LegalCost[];
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  closedAt?: string;
}

/** A paper the party itself must file: registration, yearly accounts, election expenses. */
export interface LegalFiling {
  id: string;
  title: string;
  due?: string; // YYYY-MM-DD
  note?: string;
  ownerId?: string;
  items: { text: string; done: boolean }[];
  doneAt?: string;
  createdAt: string;
  updatedAt: string;
}

/** What the wing keeps about a lawyer or legal head, besides the login. Its id is the id of the login. */
export interface LawyerCard {
  id: string;
  barNo?: string;
  barCouncil?: string;
  checkedAt?: string; // when the enrolment was checked with the Bar Council
  checkedBy?: string;
  stations: string[]; // police stations covered
  training: { id: string; what: string; day: string }[]; // newest first
  updatedAt: string;
}

export const paperKinds = { form: "Form or letter", reply: "Reply", guide: "Guide" } as const;
export type PaperKind = keyof typeof paperKinds;
/** A standard letter, reply or guide. Lawyers see it only after a senior lawyer has checked it. */
export interface LegalPaper {
  id: string;
  kind: PaperKind;
  title: Bilingual;
  body: Bilingual;
  sources: string[]; // links for the lawyer who checks it
  starter?: string; // its key in src/content/legal-papers.ts
  approvedAt?: string;
  approvedBy?: string;
  checkedBy?: string; // the senior lawyer who read it
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

/* ---------- who sees what ---------- */

type U = Pick<AdminUser, "id" | "role" | "scopeState" | "scopeDistrict" | "scopeZone">;
type Place = Pick<LegalCase, "state" | "district">;
type Team = Place & Pick<LegalCase, "status" | "lawyerId" | "standInId" | "helperIds">;

export const zoneOf = (district: string) => legalZones.find((z) => z.districts.includes(district))?.name;

/** Whether a place is in the area of a legal head or helpline. No area means everywhere. */
export const inLegalArea = (u: U, c: Place) =>
  (!u.scopeState || u.scopeState === c.state) && (!u.scopeZone || u.scopeZone === zoneOf(c.district)) && (!u.scopeDistrict || u.scopeDistrict === c.district);

/** May give the case to a lawyer, change it and close it. */
export const legalManage = (u: U, c: Place) => u.role === "founder" || (u.role === "legal_head" && inLegalArea(u, c));

/**
 * What a person may see of a case. full = with the diary, proof and result. desk = the call, people, stage and dates:
 * the helpline, and a lawyer who has not yet said that they have no link with the other side. Null = nothing at all.
 */
export function legalAccess(u: U, c: Team): "full" | "desk" | null {
  if (legalManage(u, c)) return "full";
  if (!["legal_head", "lawyer", "legal_helpline"].includes(u.role)) return null;
  if (c.lawyerId === u.id) return c.status === "given" ? "desk" : "full";
  if (c.standInId === u.id || c.helperIds.includes(u.id)) return "full";
  return u.role === "legal_helpline" && inLegalArea(u, c) ? "desk" : null;
}

/** The founder and legal heads of the whole wing: they keep the party's own papers and the ready papers. */
export const legalFilings = (u: U) => u.role === "founder" || (u.role === "legal_head" && !u.scopeState);
/** Sees the costs of every case, by case number, approves them and marks them as paid. */
export const legalFund = (u: U) => legalFilings(u) || u.role === "legal_fund";

/** Whether a lawyer or head belongs to the area of a legal head or helpline. */
export const lawyerInArea = (u: U, a: U) =>
  (!u.scopeState || u.scopeState === a.scopeState) &&
  (!u.scopeZone || u.scopeZone === (a.scopeZone || zoneOf(a.scopeDistrict ?? ""))) &&
  (!u.scopeDistrict || u.scopeDistrict === a.scopeDistrict);
/** May keep a lawyer's details and mark the enrolment as checked. Nobody checks their own. */
export const editLawyer = (u: U, a: U) => u.role === "founder" || (u.role === "legal_head" && u.id !== a.id && lawyerInArea(u, a));

/* ---------- dates ---------- */

const IST = 5.5 * 3600e3;
/** The day in India, YYYY-MM-DD. */
export const dayIST = (t: number | string = Date.now()) => new Date(new Date(t).getTime() + IST).toISOString().slice(0, 10);
/** The time in India for a datetime-local box. */
export const localIST = (t: number | string = Date.now()) => new Date(new Date(t).getTime() + IST).toISOString().slice(0, 16);
/** A datetime-local value, read as Indian time. Empty when it is not one. */
export const fromLocalIST = (s: string) => {
  const d = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s) ? new Date(`${s}:00+05:30`) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : "";
};
export const daysTo = (day: string, today = dayIST()) => Math.round((Date.parse(day) - Date.parse(today)) / 864e5);

/** The Monday of a day's week, YYYY-MM-DD. */
export const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
export const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);
export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/* ---------- emergencies ---------- */

type Timed = Pick<LegalCase, "type" | "status" | "callAt" | "arrestAt" | "calledBackAt" | "reachedAt" | "courtAt" | "released">;
export type ClockKey = "calledBack" | "reached" | "court";
export interface Clock { key: ClockKey; label: string; target: string; due?: string; done?: string }

const plus = (iso: string, hours: number) => new Date(Date.parse(iso) + hours * 3600e3).toISOString();

/** The response times of an arrest or an attack. The first two count from the call; court counts from the arrest, as in the law. */
export function clocks(c: Timed): Clock[] {
  if (c.type !== "arrest" && c.type !== "attack") return [];
  const list: Clock[] = [
    { key: "calledBack", label: "Lawyer called back", target: "30 minutes from the call", due: plus(c.callAt, 0.5), done: c.calledBackAt },
    { key: "reached", label: c.type === "arrest" ? "Reached the police station" : "Reached the member", target: "2 hours from the call", due: plus(c.callAt, 2), done: c.reachedAt },
  ];
  if (c.type === "arrest") list.push({ key: "court", label: c.released ? "Released before court" : "Before the magistrate", target: "24 hours from the arrest", due: c.arrestAt && plus(c.arrestAt, 24), done: c.courtAt });
  return list;
}

export const isOpen = (c: Pick<LegalCase, "status">) => c.status !== "closed" && c.status !== "refused";
export const isEmergency = (c: Timed) => isOpen(c) && clocks(c).some((k) => !k.done);

/** What a case waits for, if anything. late = shown in red. */
export function waitsFor(c: Timed & Pick<LegalCase, "nextDate"> & { hasResult: boolean }, today = dayIST()): { text: string; late: boolean } | null {
  if (c.status === "new") return { text: "Give it to a lawyer", late: false };
  if (c.status === "given") return { text: "The lawyer has not accepted yet", late: false };
  if (c.status !== "active") return null;
  if (c.hasResult) return { text: "Result written, ready to close", late: false };
  if (c.nextDate && c.nextDate < today) return { text: `The date passed ${-daysTo(c.nextDate, today)} day${daysTo(c.nextDate, today) === -1 ? "" : "s"} ago. Write what happened`, late: true };
  if (!c.nextDate && c.type !== "advice" && !isEmergency(c)) return { text: "No next date", late: true };
  return null;
}
