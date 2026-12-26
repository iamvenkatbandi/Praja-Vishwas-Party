import { dayIST, daysTo, inLegalArea, legalManage } from "./legal";
import type { AdminUser } from "./types";

/*
 * The Legal Wing at election time: two lawyers check each candidate's nomination papers, and booth problems are phoned in
 * on polling day. Shared, so that the pages and the server use the same rules.
 */

export const electionTypes = { assembly: "Assembly (MLA)", parliament: "Lok Sabha (MP)", local: "Local body" } as const;
export type ElectionType = keyof typeof electionTypes;

/** One paper of a candidate. It is ready when both lawyers have found it correct. */
export interface CandidatePaper {
  id: string;
  text: string;
  ok: { byId: string; by: string; at: string }[]; // at most one for each of the two lawyers
  problem?: { text: string; by: string; at: string }; // what must be corrected; it clears both checks
}
export interface LegalCandidate {
  no: string; // NP-00001
  id: string;
  name: string;
  mobile?: string;
  election: ElectionType;
  seat: string; // constituency, ward or village
  state: string;
  district: string;
  lastDay?: string; // last day to file, YYYY-MM-DD, typed by a person from the election notice
  lawyerIds: string[]; // the two lawyers who check, in order
  papers: CandidatePaper[];
  filedAt?: string;
  filedBy?: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export const pollProblems = {
  machine: "Voting machine problem",
  stopped: "Voters are being stopped",
  agent: "Our booth agent sent out",
  threat: "Threat or violence",
  false: "False or second vote",
  other: "Something else",
} as const;
export type PollProblem = keyof typeof pollProblems;

/** A booth problem phoned in on polling day. */
export interface LegalPollCall {
  id: string;
  callNo: string; // PD-00001
  problem: PollProblem;
  seat: string;
  booth: string;
  state: string;
  district: string;
  note?: string;
  callerName: string;
  callerMobile: string;
  at: string;
  lawyerId?: string;
  lines: { id: string; at: string; by: string; text: string }[]; // newest first
  doneAt?: string;
  createdBy: string;
  updatedAt: string;
}

type U = Pick<AdminUser, "id" | "role" | "scopeState" | "scopeDistrict" | "scopeZone">;
type Place = { state: string; district: string };

/** The founder and that area's legal heads see a candidate's papers, and so do the two lawyers. Nobody else. */
export const seeCandidate = (u: U, c: Place & { lawyerIds: string[] }) => legalManage(u, c) || (["lawyer", "legal_head"].includes(u.role) && c.lawyerIds.includes(u.id));

/** Writes down polling day calls and gives them to a lawyer. The helpline too, because on that day minutes count. */
export const managePollCall = (u: U, c: Place) => legalManage(u, c) || (u.role === "legal_helpline" && inLegalArea(u, c));
export const seePollCall = (u: U, c: Place & { lawyerId?: string }) => managePollCall(u, c) || (["lawyer", "legal_head"].includes(u.role) && c.lawyerId === u.id);

export const paperReady = (p: CandidatePaper) => !p.problem && p.ok.length >= 2;
export const papersReady = (c: Pick<LegalCandidate, "papers">) => c.papers.length > 0 && c.papers.every(paperReady);

/** What a candidate's papers wait for. late = shown in red. */
export function candidateWaits(c: Pick<LegalCandidate, "papers" | "lawyerIds" | "lastDay" | "filedAt">, today = dayIST()): { text: string; late: boolean } | null {
  if (c.filedAt) return null;
  if (c.lastDay && daysTo(c.lastDay, today) < 0) return { text: "The last day has passed. Was it filed?", late: true };
  if (c.lawyerIds.length < 2) return { text: "Give it to two lawyers", late: false };
  const wrong = c.papers.filter((p) => p.problem).length;
  if (wrong) return { text: `${wrong} paper${wrong === 1 ? "" : "s"} to correct`, late: true };
  if (papersReady(c)) return { text: "All papers checked, ready to file", late: false };
  return c.lastDay ? null : { text: "Write the last day to file", late: false };
}

/** Whether a candidate waits for this person: a lawyer for papers not yet looked at, a head for the rest. */
export const candidateFor = (u: U, c: LegalCandidate) =>
  !c.filedAt && seeCandidate(u, c) &&
  ((c.lawyerIds.includes(u.id) && c.papers.some((p) => !p.problem && !p.ok.some((o) => o.byId === u.id))) || (legalManage(u, c) && candidateWaits(c) !== null));
