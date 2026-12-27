import { dayIST, daysTo } from "./legal";
import { ANSWER_DAYS, addMonths, wingAccess, wingOpen, wingWaits, type WingCase, type WingPlace, type WingState } from "./wing-work";

/*
 * The Youth Wing's daily work: help calls, checked job news, job agents, blood donors and the relief team, and the colour of each local team.
 * Shared, so that the pages and the server use the same rules on who sees what and what is late.
 */

/** The kinds of problem. The last two are private: their records are closed, and lists show only the number. */
export const youthTypes = {
  wages: "Unpaid wages",
  agent: "Cheated by a job agent",
  gig: "Gig or private work problem",
  blood: "Blood needed",
  job: "Looking for a job",
  loan: "Loan or own business",
  course: "Course or exam",
  other: "Other youth problem",
  drugs: "Drugs",
  betting: "Betting",
} as const;
export type YouthType = keyof typeof youthTypes;
export const youthPrivateTypes: YouthType[] = ["drugs", "betting"];
export const isYouthPrivate = (c: { type: YouthType }) => youthPrivateTypes.includes(c.type);
export const youthCallTypes = (Object.keys(youthTypes) as YouthType[]).filter((type) => !isYouthPrivate({ type }));
/** During an election no names are taken for these: the state head switches that on. */
export const youthPaused: YouthType[] = ["job", "loan", "course"];

/** Whose name is kept. Nothing about anybody below 18 is ever kept, only the parent. ask = came from the Grievance desk. */
export const youthCallers = { self: "The person, 18 or older", family: "Parent or family member", ask: "Age not asked yet" } as const;
export type YouthCaller = keyof typeof youthCallers;

export interface YouthCase extends WingCase {
  type: YouthType;
  who: YouthCaller;
}

/* ---------- who sees what: the rules are in wingAccess ---------- */

const rules = wingAccess<Pick<YouthCase, "state" | "district" | "constituency" | "type" | "holderId">>(
  { president: "youth_president", state: "youth_state", helpline: "youth_helpline", district: "youth_district", place: "youth_place", closed: "youth_care" },
  isYouthPrivate,
);
export const {
  inArea: inYouthArea, head: youthHead, manage: youthManage, access: youthAccess, canHold: youthCanHold,
  /** Checks jobs and agents, writes job fairs and keeps the local teams. */
  field: youthField,
  /** Opens the private records. */
  closed: youthCare,
  /** Switches election time on or off for a state. */
  stateHead: youthStateHead,
} = rules;
type User = Parameters<typeof youthField>[0];
/** Reads jobs and agents, and finds a blood donor while a caller waits: everybody but the private help in-charge. */
export const youthOffice = (u: User) => youthField(u) || u.role === "youth_helpline";
/** People travel for work, so jobs and agents are read in the whole state, not only in one district. */
export const inYouthState = (u: User, p: { state: string }) => !u.scopeState ? u.role === "founder" || u.role === "youth_president" : u.scopeState === p.state;

/** What a problem waits for. Blood, money taken by an agent and private help cannot wait for the 7 days. */
export function youthWaits(c: Pick<YouthCase, "type" | "status" | "nextDate" | "createdAt"> & { answered: boolean }, today = dayIST()): { text: string; late: boolean } | null {
  const late = dayIST(c.createdAt) < today;
  if (c.type === "blood" && wingOpen(c) && !c.answered) return { text: "Find a blood donor today", late };
  if ((isYouthPrivate(c) || c.type === "agent") && c.status === "new") return { text: "Call back today", late };
  return wingWaits(c, today);
}

/* ---------- job agents ---------- */

export const agentLists = { ask: "Government list not checked yet", yes: "On the government list", no: "Not on the government list" } as const;
export type AgentList = keyof typeof agentLists;
export interface JobAgent {
  id: string;
  name: string;
  state: WingState;
  district: string;
  abroad: boolean; // sends people to other countries: only then there is a government list
  regNo?: string;
  listed: AgentList;
  checkedAt?: string;
  checkedBy?: string;
  asked: string[]; // the days somebody asked about this agent, newest first
  warnings: { id: string; at: string; by: string; text: string }[]; // newest first
  createdAt: string;
  updatedAt: string;
}
type AgentFacts = Pick<JobAgent, "abroad" | "listed" | "checkedAt" | "warnings">;
/** People must be told to stay away until somebody looks into it. */
export const agentDanger = (a: Pick<AgentFacts, "abroad" | "listed" | "warnings">) => (a.abroad && a.listed === "no") || a.warnings.length > 0;
/** An agent can lose its registration, so the list is looked up again. */
export const AGENT_DAYS = 30;
export const agentToCheck = (a: AgentFacts, today = dayIST()) => a.abroad && (a.listed === "ask" || !a.checkedAt || -daysTo(dayIST(a.checkedAt), today) >= AGENT_DAYS);
export const agentKey = (a: { state: string; district: string; name: string }) => [a.state, a.district, a.name].map((x) => x.trim().toLowerCase().replace(/[.,'’]/g, "").replace(/\s+/g, " ")).join("/");

/** General advice to copy and send by hand. It names no agent. */
export const agentAdvice = {
  te: "విదేశీ ఉద్యోగానికి డబ్బు ఇచ్చే ముందు:\n1. ఏజెంట్ పేరు emigrate.gov.in లోని ప్రభుత్వ జాబితాలో ఉందో చూడండి.\n2. రిజిస్టర్ అయిన ఏజెంట్ రూ.30,000 + GST కంటే ఎక్కువ తీసుకోకూడదు. రసీదు తీసుకోండి.\n3. టూరిస్ట్ వీసాపై పనికి వెళ్లకండి.\n4. పాస్‌పోర్ట్ ఎవరి దగ్గరా వదిలేయకండి.\nసహాయం: 1800 11 3090",
  en: "Before you pay for a job abroad:\n1. Look for the agent on the government list at emigrate.gov.in.\n2. A registered agent may not take more than Rs. 30,000 + GST. Ask for a receipt.\n3. Never go for work on a tourist visa.\n4. Do not leave your passport with anybody.\nHelp: 1800 11 3090",
};

/* ---------- jobs ---------- */

export const jobKinds = { private: "Private job", government: "Government job", training: "Apprentice or training" } as const;
export type JobKind = keyof typeof jobKinds;
export const jobChecks = { called: "Called the employer", visited: "Went there", page: "Looked at the official page" } as const;
export type JobCheck = keyof typeof jobChecks;
export interface YouthJob extends WingPlace {
  id: string;
  kind: JobKind;
  title: string;
  titleTe?: string;
  employer: string;
  pay?: string;
  apply: string; // the employer's phone, or the page
  lastDay: string; // YYYY-MM-DD
  abroad: boolean;
  agentId?: string; // for a job abroad
  check?: { how: JobCheck; at: string; by: string };
  got: { id: string; day: string; n: number; by: string }[]; // people who got this job with the wing's help
  createdAt: string;
  updatedAt: string;
}
/** A job is asked about again after this many days. */
export const JOB_DAYS = 14;
export type JobState = "ready" | "check" | "agent" | "over";
/** Only a "ready" job may be shared: somebody checked it lately, and for a job abroad the agent is on the government list. */
export function jobState(j: Pick<YouthJob, "lastDay" | "check" | "abroad">, agent?: AgentFacts, today = dayIST()): JobState {
  if (j.lastDay < today) return "over";
  if (j.abroad && (!agent?.abroad || agent.listed !== "yes" || agentDanger(agent) || agentToCheck(agent, today))) return "agent";
  return !j.check || -daysTo(dayIST(j.check.at), today) >= JOB_DAYS ? "check" : "ready";
}

const longDay = (d: string, lang: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** The message to copy and send by hand. */
export const jobMessage = (j: Pick<YouthJob, "title" | "titleTe" | "employer" | "pay" | "apply" | "lastDay" | "check" | "district">, abroad: boolean) => ({
  te: `${j.titleTe || j.title}\n${j.employer}${abroad ? "" : `, ${j.district}`}${j.pay ? `\nజీతం: ${j.pay}` : ""}\nచివరి తేదీ: ${longDay(j.lastDay, "te-IN")}\nదరఖాస్తు: ${j.apply}\nఈ వార్తను ${longDay(dayIST(j.check?.at), "te-IN")} న సరిచూశాం. ఉద్యోగం వస్తుందని మేము హామీ ఇవ్వము. పార్టీ ఎవరి దగ్గరా డబ్బు తీసుకోదు.`,
  en: `${j.title}\n${j.employer}${abroad ? "" : `, ${j.district}`}${j.pay ? `\nPay: ${j.pay}` : ""}\nLast day: ${longDay(j.lastDay, "en-GB")}\nApply: ${j.apply}\nWe checked this news on ${longDay(dayIST(j.check?.at), "en-GB")}. We do not promise the job. The party takes no money from anybody.`,
});

/** A job fair of the wing. Only numbers, never a list of who came. */
export interface JobFair extends WingPlace {
  id: string;
  day: string;
  spot?: string;
  status: "planned" | "held" | "missed";
  employers?: number;
  came?: number;
  women?: number;
  got?: number; // got a job there
  by: string;
  createdAt: string;
  updatedAt: string;
}

/* ---------- blood donors and the relief team ---------- */

export const bloodGroups = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"] as const;
export type BloodGroup = (typeof bloodGroups)[number];
export const reliefSkills = { boat: "Boat", swim: "Swimming", first: "First aid", vehicle: "Has a vehicle", food: "Cooking and food packets", any: "Any work" } as const;
export type ReliefSkill = keyof typeof reliefSkills;
/** An adult who agreed to give blood, to help in floods and cyclones, or both. */
export interface YouthHelper extends WingPlace {
  id: string;
  name: string;
  mobile: string;
  agreedAt: string;
  blood?: { group: BloodGroup; woman: boolean; last?: string }; // last = the day they gave
  relief?: ReliefSkill[];
  by: string;
  createdAt: string;
  updatedAt: string;
}
/** Days between two donations of whole blood, as on e-RaktKosh: 90 for a man, 120 for a woman. */
export const bloodGap = (woman: boolean) => (woman ? 120 : 90);
/** The first day this donor can give again. Undefined: now. The blood bank always decides. */
export function bloodFrom(b: NonNullable<YouthHelper["blood"]>, today = dayIST()): string | undefined {
  if (!b.last) return undefined;
  const from = new Date(Date.parse(`${b.last}T00:00:00Z`) + bloodGap(b.woman) * 864e5).toISOString().slice(0, 10);
  return from > today ? from : undefined;
}

/* ---------- local teams and their colour ---------- */

export const teamKinds = { village: "Village", ward: "Town or city ward", booth: "Polling booth" } as const;
export type TeamKind = keyof typeof teamKinds;
export interface YouthTeam extends WingPlace {
  id: string;
  kind: TeamKind;
  name?: string; // the ward, or the booth's number and place. A village team has its village
  leader: string;
  mobile: string;
  people: number; // with the leader
  women: number;
  acts: { day: string; what: string }[]; // useful activities, newest first
  createdAt: string;
  updatedAt: string;
}
export const youthTeamKey = (t: Pick<YouthTeam, "kind" | "name" | "state" | "district" | "constituency" | "mandal" | "village">) =>
  [t.kind, t.state, t.district, ...(t.kind === "village" ? [t.mandal, t.village] : [t.kind === "booth" ? t.constituency : "", t.name])].map((x) => (x ?? "").trim().toLowerCase().replace(/\s+/g, " ")).join("/");
export const youthTeamName = (t: Pick<YouthTeam, "kind" | "name" | "village">) => (t.kind === "village" ? t.village : t.name) ?? "";

export const teamColours = { green: "Green", yellow: "Yellow", red: "Red" } as const;
export type TeamColour = keyof typeof teamColours;
const didIn = (t: Pick<YouthTeam, "acts">, month: string) => t.acts.some((a) => a.day.startsWith(month));
/** Full months without an activity, in a row, up to last month. The month a team starts in is not counted. */
export function missedMonths(t: Pick<YouthTeam, "acts" | "createdAt">, today = dayIST()): number {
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
export const keepActs = (acts: YouthTeam["acts"], today = dayIST()) => {
  const from = `${addMonths(today.slice(0, 7), -13)}-01`;
  return acts.filter((a) => a.day >= from).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 200);
};
/** A booth is ready when it has its two youth volunteers. */
export const boothReady = (t: Pick<YouthTeam, "kind" | "people">) => t.kind === "booth" && t.people >= 2;

/* ---------- the month in numbers ---------- */

export interface YouthNumbers {
  calls: number; closed: number;
  jobs: number; // people who got a job with the wing's help
  answered: number; answeredOf: number; // problems answered within 7 days
  teams: number; // villages and wards with an active team
  booths: number;
  women: number; people: number; // in the local teams, as they are today
}

/** The wing's five numbers for one month (YYYY-MM), as on its organisation map. Private help is never counted here. */
export function youthNumbers(month: string, cases: Omit<YouthCase, "diary" | "files">[], jobs: YouthJob[], fairs: JobFair[], teams: YouthTeam[], now = Date.now()): YouthNumbers {
  const inMonth = (t?: string) => !!t && dayIST(t).startsWith(month);
  const sum = (list: number[]) => list.reduce((n, x) => n + x, 0);
  const open = cases.filter((c) => !isYouthPrivate(c));
  const calls = open.filter((c) => inMonth(c.createdAt));
  // Counted once it is answered, or once its 7 days are over.
  const due = calls.filter((c) => c.answer || now - Date.parse(c.createdAt) > ANSWER_DAYS * 864e5);
  return {
    calls: calls.length, closed: open.filter((c) => inMonth(c.closedAt)).length,
    jobs: open.filter((c) => c.type === "job" && c.answer?.kind === "yes" && inMonth(c.answer.at)).length
      + sum(jobs.flatMap((j) => j.got.filter((g) => g.day.startsWith(month)).map((g) => g.n)))
      + sum(fairs.filter((f) => f.status === "held" && f.day.startsWith(month)).map((f) => f.got ?? 0)),
    answered: due.filter((c) => c.answer && Date.parse(c.answer.at) - Date.parse(c.createdAt) <= ANSWER_DAYS * 864e5).length, answeredOf: due.length,
    teams: teams.filter((t) => t.kind !== "booth" && didIn(t, month)).length,
    booths: teams.filter(boothReady).length,
    women: sum(teams.map((t) => t.women)), people: sum(teams.map((t) => t.people)),
  };
}
