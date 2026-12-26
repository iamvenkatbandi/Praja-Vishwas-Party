import type { ItLevel } from "./it-map";
import { legalZones } from "./legal-map";
import { states } from "./places";
import type { UnitType } from "./types";

/**
 * The Youth Wing's organisation map (Founder, 26 Dec 2026): for people aged 18 to 35 who are not studying. Below the constituency it has two sides:
 * the mandal and its villages, and the wards of towns and cities. Both find the youth volunteers of the polling booths. Students belong to the Students Wing.
 */
export const youthLevels: ItLevel[] = [
  {
    key: "state", name: "State", role: "The helpline and the departments", places: { AP: 1, TG: 1 }, one: "state", many: "states",
    jobs: [
      { people: 1, title: "State Youth Head", does: "Leads the wing in the state and meets the jobs, skills and sports departments." },
      { people: 1, title: "Deputy Head", does: "Helps the State Youth Head and tracks places with no team." },
      { people: 1, title: "Jobs and skills in-charge", does: "Job fairs and skill courses." },
      { people: 1, title: "Own business in-charge", does: "Loans and schemes to start a business." },
      { people: 1, title: "Gig and private staff in-charge", does: "Pay and insurance of riders, drivers, shop and office staff." },
      { people: 1, title: "Safe jobs in-charge", does: "Checks job agents, here and abroad." },
      { people: 1, title: "Sports and no drugs in-charge", does: "State youth games, and help to stay away from drugs and betting." },
      { people: 1, title: "Service in-charge", does: "Blood donors, flood and cyclone help." },
      { people: 1, title: "Women youth in-charge", does: "Guides the woman youth leader in every district." },
      { people: 1, title: "Youth helpline in-charge", does: "Answers calls in Telugu." },
      { people: 1, title: "Local elections in-charge", does: "Plans for village and ward elections." },
    ],
  },
  {
    key: "district", name: "District", role: "Starts and trains the teams", places: { AP: states.AP.districts.length, TG: states.TG.districts.length }, one: "district", many: "districts",
    jobs: [
      { people: 1, title: "District Youth Head", does: "Meets the Collector and local companies." },
      { people: 1, title: "Jobs and skills in-charge", does: "Holds a job fair once in 3 months." },
      { people: 1, title: "Own business in-charge", does: "Helps with loan papers." },
      { people: 1, title: "Workers and safe jobs in-charge", does: "Unpaid wages and fake agents." },
      { people: 1, title: "Sports and no drugs in-charge", does: "Sports meets, and quiet help for those in trouble." },
      { people: 1, title: "Service in-charge", does: "Keeps the blood donor list and the relief team." },
      { people: 1, title: "Woman youth leader", does: "Leads the young women of the district." },
      { people: 1, title: "Teams and training in-charge", does: "Starts the teams and trains them." },
      { people: 1, title: "Local elections in-charge", does: "Finds and trains good candidates." },
    ],
  },
  {
    key: "constituency", name: "Constituency", role: "Jobs, sports, booths and towns", places: { AP: 175, TG: 119 }, one: "constituency", many: "constituencies",
    jobs: [
      { people: 1, title: "Youth Coordinator", does: "Sits in the constituency committee." },
      { people: 1, title: "Jobs and loans in-charge", does: "Goes to the office with the person." },
      { people: 1, title: "Sports and service in-charge", does: "Sports, blood donation and relief." },
      { people: 1, title: "Woman youth leader", does: "Brings young women into the wing." },
      { people: 1, title: "Booth youth in-charge", does: "Finds 2 volunteers for each booth." },
      { people: 1, title: "Town youth in-charge", does: "Guides the ward teams of the towns." },
    ],
  },
  {
    key: "mandal", name: "Mandal", role: "Guides the villages", places: { AP: 671, TG: 587 }, one: "mandal", many: "mandals",
    jobs: [
      { people: 1, title: "Mandal Youth Coordinator", does: "Guides the village leaders and calls them every week." },
      { people: 1, title: "Woman youth leader", does: "Meets young women at home." },
    ],
  },
  {
    key: "village", name: "Village", role: "Closest to the family", places: { AP: 15431, TG: 10735 }, one: "village", many: "villages", holders: "village leaders",
    jobs: [
      { people: 1, title: "Village Youth Leader", does: "The first person every young villager calls." },
      { people: 1, title: "Young woman", does: "Speaks for young women." },
      { people: 1, title: "Jobs helper", does: "Job news, courses and forms." },
      { people: 1, title: "Sports helper", does: "Runs the youth club." },
      { people: 1, title: "Service helper", does: "Blood, health and emergencies." },
    ],
    note: "Start with the Village Youth Leader and grow to the team of 5. Village teams are not counted in the full plan. The village youth club, for sports and job news, is open to every young person.",
  },
  {
    // The party has no checked count of wards yet, so the page shows none.
    key: "ward", name: "Town and city ward", role: "Closest to city youth", places: { AP: 0, TG: 0 }, one: "ward", many: "wards", holders: "1 leader in every ward",
    jobs: [
      { people: 1, title: "Ward Youth Leader", does: "The first person every young resident calls." },
      { people: 1, title: "Young woman", does: "Safe travel, hostels and work." },
      { people: 1, title: "Jobs helper", does: "Job news, courses and forms." },
      { people: 1, title: "Gig worker", does: "Speaks for riders and drivers." },
      { people: 1, title: "Service helper", does: "Blood, health and emergencies." },
    ],
    note: "Start with the Ward Youth Leader and grow to the team of 5. Ward teams are not counted in the full plan. The ward youth club is open to every young person.",
  },
];

/** The seats of a new Youth Wing team at one level. */
export const youthSeatTitles = (type: UnitType | "ward") =>
  (youthLevels.find((l) => l.key === type)?.jobs ?? []).flatMap((j) => Array.from({ length: j.people }, () => j.seat ?? j.title));

/** The Youth Wing uses the Legal Wing's zones. Each zone has these four people; the Telugu titles are drafts. */
export const youthZoneJobs: { title: string; te: string }[] = [
  { title: "Zone Youth Head", te: "జోన్ యువజన విభాగం అధిపతి" },
  { title: "Employer Link", te: "కంపెనీల సమన్వయకర్త" },
  { title: "Zone Trainer", te: "జోన్ శిక్షకులు" },
  { title: "Zone Woman Leader", te: "జోన్ మహిళా నాయకురాలు" },
];
export const youthZoneSeat = (zone: string, job = youthZoneJobs[0].title) => `${job}, ${zone}`;
export const youthZoneSeats = legalZones.flatMap((z) => youthZoneJobs.map((j) => youthZoneSeat(z.name, j.title)));

export const youthPanels: { title: string; items: [string, string][] }[] = [
  { title: "Rules for everyone in the wing", items: [["Age 18 to 35", "After 35, move to the main party"], ["No money", "Never take money for a job or a post"], ["No false promise", "We help people try, we never promise a job"], ["Peaceful", "No fights, no damage, no forced bandh"], ["Clean life", "No drugs or betting, helmets at every rally"]] },
  { title: "How leaders are chosen and trained", items: [["3-month trial", "Work first, then the full post"], ["A mentor", "A senior party leader guides each new head"], ["Leaders' camp", "2 days of training in each district, every year"], ["Clear way up", "Village, mandal, district, then state"], ["At 35", "A place in the main party for good workers"]] },
  { title: "Every team gets a colour each month", items: [["Green", "Did its activity. Gets praise and more support"], ["Yellow", "Missed 1 month. Its senior calls and helps"], ["Red", "Missed 3 months in a row. A new leader is chosen"]] },
  { title: "The youth year", items: [["January", "National Youth Day on the 12th, sports finals"], ["February to April", "Skill courses and exam help"], ["May and June", "Welcome students who pass out, job fairs"], ["July to September", "Blood donors ready, flood help"], ["October to December", "Cyclone help, leaders' camps"]] },
  { title: "5 numbers checked every month", items: [["Jobs", "People who got a job with our help"], ["Problems", "Answered within 7 days"], ["Villages and wards", "With an active team"], ["Booths", "With 2 youth volunteers"], ["Women", "Share of posts held by women"]] },
  { title: "How it stays strong", items: [["Every week", "The mandal calls its village leaders"], ["Every month", "One useful activity by each team"], ["Every 3 months", "Job fair in each district"], ["Every year", "Best village and ward leaders move up"], ["Always", "Every head has a trained stand-in"]] },
  { title: "Who it works with", items: [["Students Wing", "Sends members who pass out"], ["Women's Wing", "Safety at work and travel"], ["Farmers' Wing", "Young farmers and rural work"], ["Legal Wing", "Checks papers and permissions"], ["NRI Wing", "Truth about jobs abroad"]] },
];
