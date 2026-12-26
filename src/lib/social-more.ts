import type { Platform } from "./social-map";
import type { SocialLine, SocialPicture, Desk } from "./social";
import { stateOfKey } from "./social";

/* The Social Media Wing's second step: local news sent up by a place, hard comments, ready answers and weekly numbers. */

/* ---------- local news ---------- */

export type NewsStatus = "new" | "used" | "kept";
export const newsStatus: Record<NewsStatus, { label: string; badge: string }> = {
  new: { label: "New", badge: "new" },
  used: { label: "Made into a post", badge: "verified" },
  kept: { label: "Not used", badge: "closed" },
};
/** Photos and a few lines from a constituency, for the state team to use. */
export interface SocialNews {
  id: string;
  newsNo: string; // LN-00001
  place: string; // the constituency's key
  title: string;
  text: string;
  spot?: string; // the village or street
  day: string;
  pictures: SocialPicture[];
  video?: string;
  photos: "none" | "allowed"; // nobody can be recognised, or everybody agreed (a parent for a child)
  status: NewsStatus;
  answer?: string; // what the team tells the sender
  postId?: string;
  postNo?: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

/* ---------- replies ---------- */

/** question = needs the party's answer; false = goes to the Fact check desk; fake = goes to the Legal Wing. */
export type ReplyKind = "question" | "false" | "fake";
export const replyKinds: Record<ReplyKind, { label: string; help: string }> = {
  question: { label: "A hard question or comment", help: "The state team writes the answer, and you post it." },
  false: { label: "False news about the party", help: "Goes to the Fact check desk. Do not argue under the post." },
  fake: { label: "A fake account or a threat", help: "Goes to the Legal Wing. Report the account inside the app too." },
};
/** open = needs an answer; check = the lead reads the answer; ready = to be posted; passed = with another desk; taken = that desk has it. */
export type ReplyStatus = "open" | "check" | "ready" | "done" | "passed" | "taken" | "closed";
export const replyStatus: Record<ReplyStatus, { label: string; badge: string }> = {
  open: { label: "Needs an answer", badge: "new" },
  check: { label: "Answer to approve", badge: "pending" },
  ready: { label: "Answer ready to post", badge: "pending" },
  done: { label: "Answered", badge: "verified" },
  passed: { label: "Sent on", badge: "pending" },
  taken: { label: "Taken up", badge: "verified" },
  closed: { label: "No answer needed", badge: "closed" },
};
export type PassedTo = "facts" | "legal";
export const passedTo = (k: ReplyKind): PassedTo | null => (k === "false" ? "facts" : k === "fake" ? "legal" : null);
export const passedName: Record<PassedTo, string> = { facts: "Fact check desk", legal: "Legal Wing" };

export interface SocialReply {
  id: string;
  replyNo: string; // RQ-00001
  place: string; // whose account it came to: main, AP, TG or a constituency's key
  kind: ReplyKind;
  platform: Platform;
  url?: string;
  text: string;
  status: ReplyStatus;
  answer?: string;
  note?: string; // from the desk that took it up
  createdAt: string;
  createdBy: string;
  readyAt?: string;
  doneAt?: string;
  log: SocialLine[];
  updatedAt: string;
}
/** The team that answers for a place. */
export const answersFor = (place: string): Desk => stateOfKey(place);
export const isWaiting = (r: Pick<SocialReply, "status">) => ["open", "check", "ready", "passed"].includes(r.status);
/** A question should have its answer within a day. */
export const REPLY_HOURS = 24;
export const hoursSince = (iso: string, now = Date.now()) => Math.floor((now - Date.parse(iso)) / 3600e3);

/** An answer that may be used again and again, once a lead has approved it. */
export interface SocialAnswer {
  id: string;
  from: Desk;
  title: string;
  te: string;
  en: string;
  approvedBy?: string;
  approvedAt?: string;
  createdBy: string;
  updatedAt: string;
}

/* ---------- weekly numbers ---------- */

export interface AccountNumbers { followers?: number; views?: number }
/** What people typed about one place's accounts for one week. */
export interface SocialNumbers {
  id: string;
  place: string;
  week: string; // the Monday
  accounts: Partial<Record<Platform, AccountNumbers>>;
  own?: number; // posts of its own that week
  by?: string;
  at?: string;
}
export const numbersId = (place: string, week: string) => `numbers|${place}|${week}`;

export const shortNumber = (n: number) => n.toLocaleString("en-IN");
