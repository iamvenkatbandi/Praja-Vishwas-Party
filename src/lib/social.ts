import { platformNames, type Platform } from "./social-map";
import { states } from "./places";
import { addDays, dayIST, daysTo } from "./legal";
import type { AdminUser } from "./types";

/*
 * The daily work of the Social Media Wing: posts from the first idea to the result, the accounts of each place, and
 * who has posted what. Main posts are made and approved by the IT Team, which sends them down to the wing.
 * Shared, so that the pages and the server use the same rules on who sees what and what is still missing.
 */

export type StateKey = "AP" | "TG";
/** Which team makes a post: the IT Team for the main party, or one state's team. */
export type Desk = "main" | StateKey;
export const desks: Desk[] = ["main", "AP", "TG"];
export const deskName = (d: Desk) => (d === "main" ? "Main party" : states[d].en);
export const platformKeys = Object.keys(platformNames) as Platform[];

/** idea = only planned; making = words or pictures are in work; stopped = taken back after it was approved. */
export type PostStatus = "idea" | "making" | "review" | "approved" | "stopped";
export const postStatus: Record<PostStatus, { label: string; badge: string }> = {
  idea: { label: "Planned", badge: "closed" },
  making: { label: "Being made", badge: "new" },
  review: { label: "Waiting for approval", badge: "pending" },
  approved: { label: "Approved", badge: "verified" },
  stopped: { label: "Stopped", badge: "rejected" },
};

export interface SocialPicture { id: string; type: string; name: string }
export interface SocialLine { at: string; by: string; text: string }

export interface SocialPost {
  id: string;
  postNo: string; // SM-00001
  from: Desk;
  title: string;
  day: string; // YYYY-MM-DD
  time?: string; // HH:MM, Indian time
  platforms: Platform[];
  words: Partial<Record<Platform, string>>;
  pictures: SocialPicture[];
  video?: string; // a link to where the finished video is kept
  tip?: string; // a note to the places
  toStates: StateKey[]; // main posts only: the state teams that get it
  toPlaces: boolean; // the constituencies of those states get it too
  toLocals?: boolean; // and their mandals and villages, on the phone page
  factsOk?: boolean;
  photos?: "none" | "allowed"; // no people in the pictures, or everybody agreed
  ai?: "no" | "labelled"; // not made with AI, or made with AI and the label is on it
  ad?: "no" | "certified"; // asked at election time: not paid for, or paid for and certified
  adNo?: string; // the number of that certificate
  status: PostStatus;
  backReason?: string; // why it was sent back to the makers
  stopReason?: string;
  approvedAt?: string;
  approvedBy?: string;
  result?: string; // what people liked, for the next plan
  views?: number; // on the team's own accounts, typed by hand
  newsId?: string; // the local news it was made from
  log: SocialLine[]; // newest first
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  savedAt?: string; // the last time its words and checks were saved
}

export interface PlaceLink { url: string; at: string; by: string }
/** What one place did with one post. */
export interface SocialShare {
  line?: string; // the place's own line
  links: Partial<Record<Platform, PlaceLink>>;
  downAt?: string; // when a stopped post was taken down
}

export interface SocialAccount {
  handle: string;
  url?: string; // none = still to be opened
  runBy?: string;
  standIn?: string;
  twoStep?: boolean; // the app asks for a code besides the password
  addedAt: string;
  lastAt?: string; // the last post we know of
  lastUrl?: string;
}
/** A state or constituency with its accounts. Its id is its key, so a place is never there twice. */
export interface SocialPlace {
  id: string;
  state: StateKey;
  district?: string;
  constituency?: string;
  accounts: Partial<Record<Platform, SocialAccount>>;
  updatedAt: string;
}

/* ---------- places ---------- */

export const tidyName = (s: string) => s.normalize("NFC").replace(/[/%_\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
/** "AP" for a state, "AP/Guntur/tenali" for a constituency. */
export const placeKey = (state: string, district?: string, constituency?: string) => (constituency ? `${state}/${district}/${tidyName(constituency).toLowerCase()}` : state);
export const isConstituency = (key: string) => key.includes("/");
export const stateOfKey = (key: string) => key.split("/")[0] as Desk;

/* ---------- who may do what ---------- */

type U = Pick<AdminUser, "role" | "scopeState" | "scopeDistrict" | "scopeConstituency">;

/** The teams this person makes posts for. */
export function desksOf(u: U): Desk[] {
  if (u.role === "founder") return desks;
  if (u.role === "main_social_lead" || u.role === "main_social_team") return ["main"];
  if (u.role === "social_lead" || u.role === "social_team") return u.scopeState ? [u.scopeState as StateKey] : ["AP", "TG"];
  return [];
}
/** The teams whose posts this person approves and stops. */
export const approves = (u: U): Desk[] => (["founder", "main_social_lead", "social_lead"].includes(u.role) ? desksOf(u) : []);

/** Whether a place is in this person's area. The IT Team sees every place, to know how far a main post went. */
export function placeInArea(u: U, key: string): boolean {
  if (key.startsWith("local:")) return false; // mandals and villages are looked up by their constituency
  const [state, district] = key.split("/");
  if (["founder", "main_social_lead", "main_social_team"].includes(u.role)) return true;
  if (state === "main") return false;
  if (u.role === "social_lead" || u.role === "social_team") return !u.scopeState || u.scopeState === state;
  if (u.role === "social_district") return isConstituency(key) && u.scopeState === state && u.scopeDistrict === district;
  if (u.role === "social_place") return ownPlace(u) === key;
  return false;
}
export const ownPlace = (u: U) => (u.role === "social_place" && u.scopeState && u.scopeDistrict && u.scopeConstituency ? placeKey(u.scopeState, u.scopeDistrict, u.scopeConstituency) : undefined);

/** Whether this person may write the own line and the links of a place. */
export function postsFor(u: U, key: string): boolean {
  if (!isConstituency(key)) return desksOf(u).includes(key as Desk);
  return ["founder", "social_lead", "social_district", "social_place"].includes(u.role) && placeInArea(u, key);
}
/** Whether this person keeps the list of accounts of a place. A constituency keeps its own. */
export const keepsAccounts = (u: U, key: string) => ["founder", "social_lead", "social_district", "social_place"].includes(u.role) && key !== "main" && placeInArea(u, key);

type Reach = Pick<SocialPost, "from" | "toStates" | "toPlaces">;
export const statesOf = (p: Reach): StateKey[] => (p.from === "main" ? p.toStates : [p.from]);
/** Whether a post is meant for a place. A team always posts its own posts. */
export function reaches(p: Reach, key: string): boolean {
  if (key === p.from) return true;
  const state = stateOfKey(key);
  if (state === "main" || !statesOf(p).includes(state)) return false;
  return isConstituency(key) ? p.toPlaces : true;
}

/** The teams see their own posts from the first idea. Everybody else sees a post once it is approved. */
export function seesPost(u: U, p: Reach & Pick<SocialPost, "approvedAt">): boolean {
  if (desksOf(u).includes(p.from)) return true;
  if (!p.approvedAt) return false;
  if (u.role === "social_lead" || u.role === "social_team") return desksOf(u).some((d) => reaches(p, d));
  if (u.role === "social_district") return p.toPlaces && statesOf(p).includes(u.scopeState as StateKey);
  const own = ownPlace(u);
  return !!own && reaches(p, own);
}

/** Before approval the team changes a post freely. After it, only a new post can say something else. */
export const isDraft = (p: Pick<SocialPost, "status">) => p.status === "idea" || p.status === "making";

/* ---------- what is missing ---------- */

/** What must be done before a post can be sent for approval. At election time a paid post needs its certificate. */
export function missing(p: Pick<SocialPost, "platforms" | "words" | "pictures" | "video" | "factsOk" | "photos" | "ai" | "ad" | "adNo">, election = false): string[] {
  const out: string[] = [];
  if (!p.platforms.length) out.push("Choose at least one account.");
  const noWords = p.platforms.filter((k) => !p.words[k]?.trim());
  if (noWords.length) out.push(`Write the words for ${noWords.map((k) => platformNames[k]).join(", ")}.`);
  if (p.platforms.includes("instagram") && !p.pictures.length && !p.video) out.push("Instagram needs a picture or a video.");
  if (!p.factsOk) out.push("Tick that the facts are checked.");
  if (!p.photos) out.push("Say whether there are people in the pictures.");
  if (!p.ai) out.push("Say whether it was made with AI.");
  if (election && !p.ad) out.push("Say whether it is a paid advertisement.");
  if (election && p.ad === "certified" && !p.adNo?.trim()) out.push("Write the number of the advertisement's certificate.");
  return out;
}

/** X counts a link as 23 letters, Telugu and English letters as one each, and emoji as two. */
export const X_MAX = 280;
export const xLength = (text: string) =>
  [...text.replace(/https?:\/\/\S+/g, "x".repeat(23))].reduce((n, c) => { const k = c.codePointAt(0)!; return n + (k <= 4351 || (k >= 8192 && k <= 8247) ? 1 : 2); }, 0);
/** The words of one place: its own line first, then the party's words. */
export const wordsFor = (p: Pick<SocialPost, "words">, platform: Platform, line?: string) => [line?.trim(), p.words[platform]?.trim()].filter(Boolean).join("\n\n");

/* ---------- links ---------- */

const hosts: Record<Platform, string[]> = {
  youtube: ["youtube.com", "youtu.be"],
  instagram: ["instagram.com"],
  facebook: ["facebook.com", "fb.com", "fb.watch"],
  x: ["x.com", "twitter.com"],
};
/** A link to the right app, always https; null when it is something else. */
export function cleanLink(platform: Platform, text: string): string | null {
  try {
    const u = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    const host = u.hostname.toLowerCase();
    if (u.username || u.password || u.port || !hosts[platform].some((h) => host === h || host.endsWith(`.${h}`)) || u.pathname.length < 2) return null;
    u.protocol = "https:";
    return u.href.slice(0, 500);
  } catch {
    return null;
  }
}

/* ---------- days ---------- */

export const QUIET_DAYS = 7;
/** Days since the last post we know of; for a new account, since it was added. Null while it is not open. */
export const daysQuiet = (a: SocialAccount, today = dayIST()) => (a.url ? -daysTo(dayIST(a.lastAt ?? a.addedAt), today) : null);
export const isQuiet = (a: SocialAccount, today = dayIST()) => (daysQuiet(a, today) ?? 0) >= QUIET_DAYS;
export const postedOn = (p: Pick<SocialPlace, "accounts">, day: string) => Object.values(p.accounts).some((a) => a.lastAt && dayIST(a.lastAt) === day);

/** The weeks of a month's calendar, Monday first, with the days around it. */
export function monthGrid(month: string): string[][] {
  const first = `${month}-01`;
  const start = addDays(first, -((new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7));
  const weeks: string[][] = [];
  for (let d = start; weeks.length === 0 || d.slice(0, 7) === month; d = addDays(d, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  return weeks;
}
export const addMonths = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

const monthNames = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** Reads a day as people write it in a sheet: 2026-12-28, 28/12/2026, 28 Dec 2026 or Mon, 28 Dec 2026. Empty when it is none of these. */
export function readDay(text: string): string {
  const t = text.trim().replace(/^[a-z]+,?\s+(?=\d)/i, "");
  const iso = t.match(/^(\d{4})-(\d\d)-(\d\d)$/);
  const num = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  const word = t.match(/^(\d{1,2})[\s-]+([a-z]{3,9})\.?,?[\s-]+(\d{4})$/i);
  const [y, m, d] = iso ? [iso[1], iso[2], iso[3]].map(Number) : num ? [num[3], num[2], num[1]].map(Number) : word ? [Number(word[3]), monthNames.indexOf(word[2].slice(0, 3).toLowerCase()) + 1, Number(word[1])] : [0, 0, 0];
  const day = new Date(Date.UTC(y, m - 1, d));
  return y > 2000 && m >= 1 && day.getUTCDate() === d && day.getUTCMonth() === m - 1 ? day.toISOString().slice(0, 10) : "";
}
/** The rows of a sheet pasted as text: a day, then the title. */
export function readPlan(text: string): { rows: { day: string; title: string }[]; bad: string[] } {
  const rows: { day: string; title: string }[] = [];
  const bad: string[] = [];
  for (const line of text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    // The day ends with the year, or is written the other way round, as in 2026-12-28.
    const m = line.match(/^(\d{4}-\d\d-\d\d|.*?\d{4})[\s|,;:–-]+(.+)$/);
    const day = readDay(m?.[1] ?? "");
    const title = (m?.[2] ?? "").replace(/\s+/g, " ").trim().slice(0, 140);
    if (day && title.length >= 3) rows.push({ day, title });
    else bad.push(line.slice(0, 80));
  }
  return { rows, bad };
}
