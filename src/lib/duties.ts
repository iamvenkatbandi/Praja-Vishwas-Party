import type { AnyWorkKind, WorkKind } from "@/content/work";
import type { CommitteeKind, UnitType } from "./types";

/*
 * What each kind of post in the Party chart is expected to do. A person is compared with their own post,
 * never with everyone else: a treasurer is not asked for door-to-door visits.
 * `days` is the suggested number of days with such work in 30 days; the Founder can change it on the Activity page.
 */
export interface Duty {
  name: string;
  who: string;
  kinds: WorkKind[];
  days: number;
}

export const duties = {
  organiser: { name: "Organisers", who: "Presidents, vice-presidents, secretaries, coordinators and in-charges", kinds: ["organised", "meeting", "door", "outreach", "help", "booth", "training"], days: 8 },
  field: { name: "Booth and village workers", who: "Booth, village and mandal committee members", kinds: ["door", "booth", "meeting", "help", "outreach", "organised"], days: 4 },
  wing: { name: "Community wings", who: "Youth, students, women, farmers and the other community wings", kinds: ["organised", "meeting", "door", "outreach", "help", "social", "training"], days: 4 },
  voice: { name: "Media and social media", who: "Spokespersons, presenters, media, social media and IT Team posts", kinds: ["media", "social", "training", "meeting", "research"], days: 6 },
  events: { name: "Programmes and leader outreach", who: "Programmes and Events Team, Leaders Outreach Team and their in-charges", kinds: ["organised", "outreach", "meeting", "office"], days: 4 },
  help: { name: "Legal and grievance", who: "Legal Wing and Public Grievance Wing", kinds: ["help", "office", "meeting", "media"], days: 4 },
  it: { name: "IT Wing", who: "IT Wing teams, from the main wing to the village helpers", kinds: ["help", "office", "training", "booth", "meeting", "organised"], days: 4 },
  knowledge: { name: "Research, training and fact check", who: "Research Team, Training Team and Fact Check Wing", kinds: ["research", "training", "media", "meeting", "office"], days: 4 },
  office: { name: "Finance and office", who: "Treasurers, Finance, Central Office and Election Management", kinds: ["office", "meeting", "booth", "training"], days: 4 },
  oversight: { name: "Independent and General Body committees", who: "Ethics, elections, audit, screening and session committees", kinds: ["office", "meeting", "research", "training"], days: 1 },
  member: { name: "Other committee members", who: "Members of leadership and area committees without a special duty", kinds: ["meeting", "organised", "door", "outreach", "help", "booth", "social", "media", "training", "research", "office"], days: 3 },
} satisfies Record<string, Duty>;
export type DutyKey = keyof typeof duties;
export const dutyKeys = Object.keys(duties) as DutyKey[];

/** These count for every post: work the party gave the person, or a coordinator accepted as party work. */
const always: AnyWorkKind[] = ["referral", "task", "desk", "other"];
export const countsFor = (duty: DutyKey, kind: AnyWorkKind) => always.includes(kind) || (duties[duty].kinds as AnyWorkKind[]).includes(kind);

/** Which duty a seat has: first by what its title says, then by the committee it is in. */
export function dutyOf(title: string, c: { kind: CommitteeKind; key?: string; under?: string }, unitType?: UnitType): DutyKey {
  if (c.kind === "independent" || c.kind === "general") return "oversight";
  if (c.under === "wing-legal") return "help";
  if ((c.under === "research" || c.key === "research") && !/spokesperson/i.test(title)) return "knowledge";
  if ((c.under === "training" || c.key === "training") && !/presenter/i.test(title)) return "knowledge";
  if ((c.under === "wing-it" || c.key === "wing-it") && !/spokesperson/i.test(title)) return "it";
  if ((["wing-farmers", "wing-students", "wing-youth", "wing-professionals", "wing-women", "wing-workers", "wing-traders"].includes(c.under ?? "") || ["wing-farmers", "wing-students", "wing-youth", "wing-professionals", "wing-women", "wing-workers", "wing-traders"].includes(c.key ?? "")) && !/spokesperson|presenter/i.test(title)) return "wing";
  if (c.under) return "voice"; // the teams inside the IT Team, the Social Media Wing and the NRI Wing
  if (/spokesperson|presenter|media|\bIT\b|voice and camera/i.test(title)) return "voice";
  if (/treasurer/i.test(title)) return "office";
  if (/legal|grievance|advocate/i.test(title)) return "help";
  if (/research|training|policy|fact-check/i.test(title)) return "knowledge";
  if (/programmes|outreach/i.test(title)) return "events";
  if (/youth|women|farmers|students/i.test(title)) return "wing";
  switch (c.key) {
    case "wing-media": case "wing-social": case "it-team": return "voice";
    case "wing-legal": case "wing-grievance": return "help";
    case "research": case "training": case "wing-fact-check": return "knowledge";
    case "programmes": case "leaders-outreach": return "events";
    case "finance": case "central-office": case "election-management": return "office";
  }
  if (c.kind === "wing") return "wing";
  if (/president|secretary|coordinator|convenor|in-charge|head/i.test(title)) return "organiser";
  if (unitType && ["mandal", "village", "booth"].includes(unitType)) return "field";
  return "member";
}

/** How a person in a post is doing against the post. */
export type PostLevel = "on_track" | "some" | "quiet" | "new";
/** How active a member is; ordinary members have no target. */
export type MemberLevel = "active" | "earlier" | "quiet" | "new";

export const levelLabels: Record<PostLevel | MemberLevel, string> = {
  on_track: "On track",
  some: "Some work",
  quiet: "Quiet",
  new: "Too early to say",
  active: "Active",
  earlier: "Active earlier",
};
