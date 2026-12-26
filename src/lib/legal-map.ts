import { states } from "./places";
import type { UnitType } from "./types";
import type { SocialLevel } from "./social-map";

/** The Legal Wing's organisation map (Founder, 26 Dec 2026): for party leaders and members, on party matters only. */

export type LegalLevel = Pick<SocialLevel, "name" | "role" | "places" | "jobs"> & {
  key: "state" | "district" | "constituency" | "mandal";
  one: string;
  many: string;
  note?: string;
};

/** Mandals are counted from the party's maps, as in social-map.ts. */
export const legalLevels: LegalLevel[] = [
  {
    key: "state", name: "State", role: "High Court cases and the helpline", places: { AP: 1, TG: 1 }, one: "state", many: "states",
    jobs: [
      { people: 1, title: "State Legal Head", does: "Leads the wing in the state." },
      { people: 1, title: "Deputy Head", does: "Helps the State Legal Head and stands in when needed." },
      { people: 3, title: "High Court lawyers", seat: "High Court lawyer", does: "Fight the party's big cases." },
      { people: 1, title: "Helpline in-charge", does: "Runs phone help for members, day and night." },
      { people: 1, title: "Records in-charge", does: "Tracks every case and its next date." },
    ],
  },
  {
    key: "district", name: "District", role: "Police station and district court", places: { AP: states.AP.districts.length, TG: states.TG.districts.length }, one: "district", many: "districts",
    jobs: [
      { people: 1, title: "District Legal Head", does: "Leads the district and checks its cases every week." },
      { people: 1, title: "Criminal lawyer", does: "Police and bail cases." },
      { people: 1, title: "Civil and election lawyer", does: "Notices and election cases." },
      { people: 1, title: "Emergency in-charge", does: "Reaches the police station when a member is arrested over party work." },
      { people: 1, title: "Woman lawyer", does: "Helps women leaders and members." },
    ],
  },
  {
    key: "constituency", name: "Constituency", role: "First lawyers for local leaders", places: { AP: 175, TG: 119 }, one: "constituency", many: "constituencies",
    jobs: [
      { people: 1, title: "Lead lawyer", does: "First lawyer for local leaders. Checks election papers." },
      { people: 1, title: "Second lawyer", does: "Helps, and covers when the lead is away." },
    ],
    note: "Every police station has a named lawyer. Young lawyers join as reserve lawyers at election time: open a team to add a seat for each.",
  },
  {
    key: "mandal", name: "Mandal", role: "First contact for members", places: { AP: 671, TG: 587 }, one: "mandal", many: "mandals",
    jobs: [{ people: 1, title: "Mandal Legal Coordinator", does: "Checks that it is a party matter. Collects papers, photos and videos as proof. Only a lawyer gives legal advice." }],
  },
];

/** The seats of a new Legal Wing team at one level; none where the wing has no post. */
export const legalSeatTitles = (type: UnitType) =>
  (legalLevels.find((l) => l.key === type)?.jobs ?? []).flatMap((j) => Array.from({ length: j.people }, () => j.seat ?? j.title));

/** The Legal Wing's zones: neighbouring districts by region. Every district is in one zone. `was` is the zone's number before it had a name. */
export type LegalZone = { state: "AP" | "TG"; name: string; te: string; was: string; districts: string[] };
export const legalZones: LegalZone[] = [
  { state: "AP", name: "North Andhra", te: "ఉత్తరాంధ్ర", was: "Andhra Pradesh 1", districts: ["Srikakulam", "Parvathipuram Manyam", "Vizianagaram", "Visakhapatnam", "Anakapalli", "Alluri Sitharama Raju"] },
  { state: "AP", name: "Godavari", te: "గోదావరి", was: "Andhra Pradesh 2", districts: ["Polavaram", "Kakinada", "Dr. B.R. Ambedkar Konaseema", "East Godavari", "West Godavari", "Eluru"] },
  { state: "AP", name: "Krishna and South Coast", te: "కృష్ణా మరియు దక్షిణ కోస్తా", was: "Andhra Pradesh 3", districts: ["NTR", "Krishna", "Guntur", "Palnadu", "Bapatla", "Prakasam", "Markapuram", "Sri Potti Sriramulu Nellore"] },
  { state: "AP", name: "Rayalaseema", te: "రాయలసీమ", was: "Andhra Pradesh 4", districts: ["Kurnool", "Nandyal", "Anantapur", "Sri Sathya Sai", "YSR Kadapa", "Annamayya", "Chittoor", "Tirupati"] },
  { state: "TG", name: "Adilabad and Nizamabad", te: "ఆదిలాబాద్ మరియు నిజామాబాద్", was: "Telangana 1", districts: ["Adilabad", "Kumuram Bheem Asifabad", "Mancherial", "Nirmal", "Nizamabad", "Kamareddy"] },
  { state: "TG", name: "Karimnagar and Medak", te: "కరీంనగర్ మరియు మెదక్", was: "Telangana 2", districts: ["Karimnagar", "Jagtial", "Peddapalli", "Rajanna Sircilla", "Siddipet", "Medak", "Sangareddy"] },
  { state: "TG", name: "Warangal and Khammam", te: "వరంగల్ మరియు ఖమ్మం", was: "Telangana 3", districts: ["Hanumakonda", "Warangal", "Jangaon", "Mahabubabad", "Mulugu", "Jayashankar Bhupalpally", "Khammam", "Bhadradri Kothagudem"] },
  { state: "TG", name: "Hyderabad", te: "హైదరాబాద్", was: "Telangana 4", districts: ["Hyderabad", "Medchal-Malkajgiri", "Rangareddy", "Vikarabad", "Yadadri Bhuvanagiri"] },
  { state: "TG", name: "Mahabubnagar and Nalgonda", te: "మహబూబ్‌నగర్ మరియు నల్గొండ", was: "Telangana 5", districts: ["Mahabubnagar", "Narayanpet", "Jogulamba Gadwal", "Wanaparthy", "Nagarkurnool", "Nalgonda", "Suryapet"] },
];
export const zoneSeat = (zone: string) => `Zone Legal Head, ${zone}`;

export const legalPanels: { title: string; items: [string, string][] }[] = [
  { title: "When a member is in trouble", items: [["At once", "Call the helpline"], ["In 30 minutes", "A lawyer calls back"], ["In 2 hours", "A lawyer reaches the police station"], ["In 24 hours", "A lawyer stands with the member in court"]] },
  { title: "How it stays strong", items: [["Every week", "Each level reports its cases"], ["Every month", "Late and urgent cases are reviewed"], ["Every 3 months", "Lawyers train, inactive posts are refilled"], ["Always", "Every head has a stand-in"]] },
  { title: "Rules for every lawyer", items: [["Checked first", "Bar Council enrolment and past cases"], ["No clash", "Never works for the other side"], ["Private", "Case papers are seen only by the case team"], ["Clean", "Takes no money from members for party cases"]] },
  { title: "Who it works with", items: [["Party Election Commission", "Nominations and election papers"], ["Fact Check Wing", "Proof against false news"], ["Women's Wing", "Cases of women members"], ["Ethics Committee", "Complaints against any lawyer"]] },
];
