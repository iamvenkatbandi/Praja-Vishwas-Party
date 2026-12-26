import type { AdminUser } from "./types";
import { addDays, dayIST } from "./legal";
import { isConstituency, keepsAccounts, statesOf, stateOfKey, type SocialPost, type StateKey } from "./social";
import type { Platform } from "./social-map";

/*
 * The Social Media Wing's third step: supporters in mandals and villages, who post from a phone page without a login,
 * and election time, when nobody posts in the last 48 hours before voting ends.
 * Shared, so that the pages and the server use the same rules.
 */

/* ---------- mandals and villages ---------- */

export const localApps = ["instagram", "x"] as const satisfies Platform[];
export type LocalApp = (typeof localApps)[number];

/** A mandal or village whose accounts a trained supporter runs. */
export interface SocialLocal {
  id: string;
  place: string; // the constituency's key
  mandal: string;
  village?: string; // none = the mandal's own accounts
  person: string; // who posts
  accounts: Partial<Record<LocalApp, { handle: string; url?: string }>>;
  code?: string; // the secret end of the phone page's link; none = the link is off
  trainedBy: string; // who said that the person was trained
  openedAt?: string; // the last day the phone page was opened
  lastAt?: string; // the last post we know of
  createdAt: string;
  updatedAt: string;
}
export const localName = (x: Pick<SocialLocal, "mandal" | "village">) => x.village ?? `${x.mandal} mandal`;
export const isCode = (t: string) => /^[\w-]{24}$/.test(t);
/** How a mandal or village is named in the list of what each place did. It has no "/", so it never counts as a constituency. */
export const localKey = (id: string) => `local:${id}`;

/** Whether this person adds mandals and villages under a constituency and hands out their links. */
export const keepsLocals = (u: Parameters<typeof keepsAccounts>[0], place: string) => isConstituency(place) && keepsAccounts(u, place);

type LocalPost = Pick<SocialPost, "from" | "toStates" | "toPlaces" | "toLocals" | "platforms">;
export const appsFor = (p: Pick<SocialPost, "platforms">) => localApps.filter((k) => p.platforms.includes(k));
/** Whether a post is meant for the mandals and villages of a constituency. */
export const reachesLocal = (p: LocalPost, place: string) => p.toPlaces && !!p.toLocals && statesOf(p).includes(stateOfKey(place) as StateKey) && appsFor(p).length > 0;
/** A post waits on the phone page from its day until a week later. */
export const inWeek = (day: string, today = dayIST()) => day <= today && day >= addDays(today, -7);

/* ---------- election time ---------- */

export const HOLD_HOURS = 48;
export interface SocialElection {
  id: string;
  name: string;
  /** Where people vote: "AP", "AP/Guntur" for a district, or a constituency's key. */
  areas: string[];
  day: string; // voting day
  end: string; // HH:MM, Indian time, when voting ends
  /** The state's accounts and the main accounts are held too, because voters there read them. */
  wide: boolean;
  lawyer?: string; // who confirmed the rules
  lawyerAt?: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}
type Times = Pick<SocialElection, "day" | "end">;
export const votingEnds = (e: Times) => Date.parse(`${e.day}T${e.end}:00+05:30`);
export const holdStarts = (e: Times) => votingEnds(e) - HOLD_HOURS * 3600e3;
export type ElectionStage = "before" | "hold" | "over";
export const stageOf = (e: Times, now = Date.now()): ElectionStage => (now >= votingEnds(e) ? "over" : now >= holdStarts(e) ? "hold" : "before");

/** Whether an election is held in a place, or its hold covers that place's accounts. */
export function covers(e: Pick<SocialElection, "areas" | "wide">, key: string): boolean {
  if (e.areas.some((a) => key === a || key.startsWith(`${a}/`))) return true;
  return e.wide && !isConstituency(key) && (key === "main" || e.areas.some((a) => a.startsWith(`${key}/`)));
}
/** The election that stops a place from posting now. The one that ends last counts. */
export const heldBy = <E extends SocialElection>(list: E[], key: string, now = Date.now()): E | undefined =>
  list.filter((e) => stageOf(e, now) === "hold" && covers(e, key)).sort((a, b) => votingEnds(b) - votingEnds(a))[0];
/** Elections still to come, or under way, in the states a post goes to. */
export const electionsOf = <E extends Pick<SocialElection, "areas" | "day" | "end">>(list: E[], p: Pick<SocialPost, "from" | "toStates" | "toPlaces">, now = Date.now()): E[] =>
  list.filter((e) => stageOf(e, now) !== "over" && e.areas.some((a) => statesOf(p).includes(stateOfKey(a) as StateKey)));

/** Whether a post's day and time fall in the hours when nobody may post. Without a time, any part of the day counts. */
export function inHold(e: Times, day: string, time?: string): boolean {
  const from = Date.parse(`${day}T${time ?? "00:00"}:00+05:30`);
  const to = time ? from : from + 864e5 - 1;
  return to >= holdStarts(e) && from < votingEnds(e);
}

/** Who switches election time on and off for an area. */
export const setsElection = (u: Pick<AdminUser, "role" | "scopeState">, areas: string[]) =>
  u.role === "founder" || (u.role === "social_lead" && areas.every((a) => !u.scopeState || stateOfKey(a) === u.scopeState));

/** "5 pm on Mon, 4 Jan", in Indian time. */
export const hourAndDay = (ms: number, locale = "en-IN") => new Date(ms).toLocaleString(locale, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
