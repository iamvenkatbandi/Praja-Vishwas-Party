import { legalZones, type LegalLevel } from "./legal-map";
import { states } from "./places";
import type { UnitType } from "./types";

/** The IT Wing's organisation map (Founder, 26 Dec 2026): tools, member data, cyber safety, phone help and training. Posts and videos belong to the Social Media Wing. */

export type ItLevel = Omit<LegalLevel, "key"> & { key: LegalLevel["key"] | "village" | "college" | "ward" | "circle" | "group" | "market"; /** What the people at the village, college, ward, circle, work group or market group level are called. */ holders?: string };

/** Mandals and villages are counted from the party's maps, as in social-map.ts. */
export const itLevels: ItLevel[] = [
  {
    key: "state", name: "State", role: "The help desk and state experts", places: { AP: 1, TG: 1 }, one: "state", many: "states",
    jobs: [
      { people: 1, title: "State IT Head", does: "Leads the wing in the state." },
      { people: 1, title: "Deputy Head", does: "Helps the State IT Head and stands in when needed." },
      { people: 1, title: "Data in-charge", does: "Checks that member lists are correct and private." },
      { people: 1, title: "Cyber in-charge", does: "Keeps accounts safe. Locks a hacked account at once." },
      { people: 2, title: "Help desk", seat: "Help desk in-charge", does: "Answer calls in Telugu, one in the day and one in the evening." },
      { people: 1, title: "Training in-charge", does: "Trains the district trainers." },
      { people: 1, title: "Election Tech in-charge", does: "Links the main team with the constituencies for polling day." },
    ],
  },
  {
    key: "district", name: "District", role: "Fixes problems close to the people", places: { AP: states.AP.districts.length, TG: states.TG.districts.length }, one: "district", many: "districts",
    jobs: [
      { people: 1, title: "District IT Head", does: "Leads the district and reports every week." },
      { people: 1, title: "Data in-charge", does: "Finds wrong and double entries." },
      { people: 1, title: "Cyber in-charge", does: "First help when a phone or account is hacked." },
      { people: 1, title: "Trainer", does: "Trains the mandals every month." },
      { people: 1, title: "Women's safety in-charge", does: "A woman who helps privately with online abuse, and calls the Legal Wing." },
    ],
  },
  {
    key: "constituency", name: "Constituency", role: "Helps local leaders and booths", places: { AP: 175, TG: 119 }, one: "constituency", many: "constituencies",
    jobs: [
      { people: 1, title: "IT Coordinator", does: "Helps local leaders with their phones and the party's tools." },
      { people: 1, title: "Booth data in-charge", does: "Keeps the booth team lists and collects polling day reports." },
    ],
    note: "IT students join as reserve volunteers at election time: open a team to add a seat for each.",
  },
  {
    key: "mandal", name: "Mandal", role: "Trains the village helpers", places: { AP: 671, TG: 587 }, one: "mandal", many: "mandals",
    jobs: [{ people: 1, title: "Mandal IT Coordinator", does: "Trains the village helpers and solves their problems. The best helper stands in." }],
  },
  {
    key: "village", name: "Village and booth", role: "Closest to the people", places: { AP: 15431, TG: 10735 }, one: "village", many: "villages", holders: "helpers",
    jobs: [{ people: 1, title: "Village Digital Helper", does: "Helps people join, use the member card and stay safe from fraud calls." }],
    note: "The helper is a trained party member, not a new post, so helpers are not counted in the full plan.",
  },
];

/** The seats of a new IT Wing team at one level. */
export const itSeatTitles = (type: UnitType) =>
  (itLevels.find((l) => l.key === type)?.jobs ?? []).flatMap((j) => Array.from({ length: j.people }, () => j.seat ?? j.title));

/** The IT Wing uses the Legal Wing's zones. */
export const itZoneSeat = (zone: string) => `Zone IT Head, ${zone}`;
export const itZoneSeats = legalZones.map((z) => itZoneSeat(z.name));

export const itPanels: { title: string; items: [string, string][] }[] = [
  { title: "When an account is hacked", items: [["At once", "Call the help desk"], ["In 30 minutes", "Account locked, password changed"], ["In 6 hours", "Serious attack reported to CERT-In"], ["Same day", "Affected members are told"], ["In 72 hours", "Full report on any data leak"]] },
  { title: "5 numbers checked every month", items: [["Calls", "Solved within 24 hours"], ["Accounts", "Using two-step login"], ["Member data", "Wrong entries corrected"], ["Leaders", "Trained on the tools"], ["Posts", "Filled and active"]] },
  { title: "How it stays strong", items: [["Every week", "Each level reports problems solved"], ["Every month", "Backups are tested, wrong data is fixed"], ["Every 3 months", "Teams train, inactive posts are refilled"], ["Every year", "Outside experts test our safety"], ["Always", "Every head has a stand-in"]] },
  { title: "Rules for every IT volunteer", items: [["Checked first", "Identity and past work, signed privacy promise"], ["Own area only", "Sees only the data the post needs"], ["No copies", "Member lists never go on WhatsApp"], ["Clean work", "No fake accounts, no bulk messages"], ["Access ends", "On the day the post ends"]] },
];
