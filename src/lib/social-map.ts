import { states } from "./places";
import type { UnitType } from "./types";

/** The social media plan: which accounts each level runs, and who runs them. The main party level belongs to the IT Team, the rest to the Social Media Wing. */

export type Platform = "youtube" | "instagram" | "facebook" | "x";
export const platformNames: Record<Platform, string> = { youtube: "YouTube", instagram: "Instagram", facebook: "Facebook", x: "X" };

/** The main party's accounts. No link means the account is still to be opened. */
export const mainAccounts: Record<Platform, { handle: string; href: string } | null> = {
  youtube: { handle: "@prajavishwas", href: "https://www.youtube.com/@prajavishwas" },
  instagram: { handle: "prajavishwas_official", href: "https://www.instagram.com/prajavishwas_official/" },
  facebook: null,
  x: { handle: "@prajavishwas", href: "https://x.com/prajavishwas" },
};

/** `seat` is the name of one seat when the title is for several people. */
type Job = { people: number; title: string; seat?: string; does: string };
export type SocialLevel = {
  key: "main" | "state" | "district" | "constituency" | "mandal" | "village";
  name: string;
  /** What this level is for, in one line. */
  role: string;
  /** Places in each state. The main party is one team for both states. */
  places: { AP: number; TG: number } | null;
  one: string;
  many: string;
  platforms: Platform[];
  /** An example account name in each state. */
  example?: { AP: string; TG: string };
  runBy: "volunteers" | "supporters";
  jobs: Job[];
};

const all: Platform[] = ["youtube", "instagram", "facebook", "x"];
const small: Platform[] = ["instagram", "x"];

/** Mandals and villages are counted from the maps in public/slides/maps. */
export const socialLevels: SocialLevel[] = [
  {
    key: "main", name: "Main party", role: "Makes the main posts for everyone", places: null, one: "team", many: "teams", platforms: all, runBy: "volunteers",
    jobs: [
      { people: 4, title: "Writers", seat: "Writer", does: "Write the day's Telugu script and captions. Check every fact." },
      { people: 4, title: "Designers", seat: "Designer", does: "Make posters, covers and ready designs for the teams below." },
      { people: 5, title: "Video makers", seat: "Video maker", does: "Shoot and edit Shorts and Reels. Add subtitles." },
      { people: 3, title: "Publishers", seat: "Publisher", does: "Post on the 4 main accounts. Send approved posts down." },
      { people: 4, title: "Replies", seat: "Reply team member", does: "Answer comments and messages. Report abuse." },
    ],
  },
  {
    key: "state", name: "State", role: "Makes posts for its own state", places: { AP: 1, TG: 1 }, one: "state", many: "states", platforms: all, runBy: "volunteers",
    example: { AP: "Andhra Pradesh", TG: "Telangana" },
    jobs: [
      { people: 1, title: "Lead", does: "Plans the day. Checks each post before it goes out." },
      { people: 2, title: "Writers", seat: "Writer", does: "Write state news in the state's own Telugu." },
      { people: 2, title: "Designers", seat: "Designer", does: "Make state posters and covers." },
      { people: 3, title: "Video makers", seat: "Video maker", does: "Make state videos and edit clips from below." },
      { people: 2, title: "Publishers", seat: "Publisher", does: "Post on the 4 state accounts." },
      { people: 2, title: "Replies", seat: "Reply team member", does: "Answer people in the state." },
    ],
  },
  {
    key: "district", name: "District", role: "Guides the teams below", places: { AP: states.AP.districts.length, TG: states.TG.districts.length }, one: "district", many: "districts", platforms: [], runBy: "volunteers",
    jobs: [{ people: 1, title: "Coordinator", does: "Guides about 5 constituency teams. Trains new people. Checks that every account is posting. Sends the week's numbers to the state." }],
  },
  {
    key: "constituency", name: "Constituency", role: "Makes posts local", places: { AP: 175, TG: 119 }, one: "constituency", many: "constituencies", platforms: all, runBy: "volunteers",
    example: { AP: "Nandigama", TG: "Narsampet" },
    jobs: [
      { people: 1, title: "Lead", does: "Takes the ready post, adds the place name and own words, and posts on the 4 accounts. Guides the mandal people." },
      { people: 1, title: "Local reporter", does: "Takes local photos and short videos. Answers comments. Covers when the lead is away." },
    ],
  },
  {
    key: "mandal", name: "Mandal", role: "Brings village news up", places: { AP: 671, TG: 587 }, one: "mandal", many: "mandals", platforms: small, runBy: "supporters",
    example: { AP: "Kanchikacherla Mandal", TG: "Narsampet Mandal" },
    jobs: [
      { people: 1, title: "Publisher", does: "Posts on the mandal's Instagram and X. Helps the village people." },
      { people: 1, title: "Local reporter", does: "Collects news, photos and problems from villages. Covers when the publisher is away." },
    ],
  },
  {
    key: "village", name: "Village", role: "Closest to the people", places: { AP: 15431, TG: 10735 }, one: "village", many: "villages", platforms: small, runBy: "supporters",
    example: { AP: "Paritala", TG: "Bhanjipet" },
    jobs: [{ people: 1, title: "Village supporter", does: "Posts village photos and news on Instagram and X. Shares the party's posts with people nearby. Tells the mandal what people are asking." }],
  },
];

export const mainLevel = socialLevels[0];
export const wingLevels = socialLevels.slice(1);

export const teamSize = (l: Pick<SocialLevel, "jobs">) => l.jobs.reduce((n, j) => n + j.people, 0);
/** The seats of a new team at one level, one for each person in the plan. */
export const teamSeatTitles = (type: UnitType) =>
  (socialLevels.find((l) => l.key === type)?.jobs ?? []).flatMap((j) => Array.from({ length: j.people }, () => j.seat ?? j.title));
export const placeCount = (l: Pick<SocialLevel, "places">) => (l.places ? l.places.AP + l.places.TG : 1);

/** Accounts and people for some of the levels, in both states together. */
export const socialTotals = (levels: SocialLevel[]) => ({
  accounts: levels.reduce((n, l) => n + placeCount(l) * l.platforms.length, 0),
  people: levels.reduce((n, l) => n + placeCount(l) * teamSize(l), 0),
});

export const platformTotal = (p: Platform, levels: SocialLevel[]) => levels.reduce((n, l) => n + (l.platforms.includes(p) ? placeCount(l) : 0), 0);
