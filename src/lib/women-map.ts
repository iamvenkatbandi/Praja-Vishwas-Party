import type { ItLevel } from "./it-map";
import { legalZones } from "./legal-map";
import { states } from "./places";
import type { UnitType } from "./types";

/**
 * The Women's Wing's organisation map (Founder, 27 Dec 2026). Every post is held by a woman.
 * Below the constituency it has two sides: the mandal with its villages, and the wards of towns and cities.
 * Women farmers, students, youth and professionals keep their posts in their own wings.
 */
export const womenLevels: ItLevel[] = [
  {
    key: "state", name: "State", role: "Guides every district", places: { AP: 1, TG: 1 }, one: "state", many: "states",
    jobs: [
      { people: 1, title: "State Women's Head", does: "Leads the wing in the state. She is the Women's Wing person on the state committee." },
      { people: 1, title: "Deputy Head", does: "Helps the State Head and tracks districts with no team." },
      { people: 1, title: "Safety in-charge", does: "Guides every safety contact." },
      { people: 1, title: "Rights and law in-charge", does: "Law classes and free legal aid." },
      { people: 1, title: "Group loans in-charge", does: "Loan problems of self-help groups." },
      { people: 1, title: "Work and business in-charge", does: "Jobs, fair pay and small shops." },
      { people: 1, title: "Health in-charge", does: "Health camps for women." },
      { people: 1, title: "Girls' education in-charge", does: "Girls who left school or college." },
      { people: 1, title: "Single women and elders in-charge", does: "Pensions and support." },
      { people: 1, title: "Home needs in-charge", does: "Water, ration and prices." },
      { people: 1, title: "Women candidates in-charge", does: "Keeps the list of women ready to contest." },
      { people: 1, title: "Help desk in-charge", does: "Gives each call a number." },
      { people: 1, title: "Voters and booths in-charge", does: "Women's names on the voter list, and booth women." },
    ],
  },
  {
    key: "district", name: "District", role: "Goes with a woman when she needs help", places: { AP: states.AP.districts.length, TG: states.TG.districts.length }, one: "district", many: "districts",
    jobs: [
      { people: 1, title: "District Women's Head", does: "Leads the district. She is the Women's Wing person on the district committee." },
      { people: 1, title: "Safety in-charge", does: "Goes with a woman to the police or hospital, if she wants." },
      { people: 1, title: "Rights and law in-charge", does: "Links women to free legal aid." },
      { people: 1, title: "Group loans in-charge", does: "Meets banks about problems of self-help groups." },
      { people: 1, title: "Work and business in-charge", does: "Training, jobs and markets." },
      { people: 1, title: "Health and girls in-charge", does: "Health camps, and girls back to school." },
      { people: 1, title: "Single women and elders in-charge", does: "Pension papers." },
      { people: 1, title: "Women candidates in-charge", does: "Finds and trains women leaders." },
      { people: 1, title: "Teams in-charge", does: "Village and ward teams." },
      { people: 1, title: "Voters and booths in-charge", does: "Booth women and the voter list." },
    ],
  },
  {
    key: "constituency", name: "Constituency", role: "Teams in villages, wards and booths", places: { AP: 175, TG: 119 }, one: "constituency", many: "constituencies",
    jobs: [
      { people: 1, title: "Women's Coordinator", does: "Leads the constituency. She is the Women's Wing person on its committee." },
      { people: 1, title: "Safety in-charge", does: "The first senior person to call." },
      { people: 1, title: "Village teams in-charge", does: "Visits every mandal, every month." },
      { people: 1, title: "Town teams in-charge", does: "Starts teams in the wards." },
      { people: 1, title: "Women candidates in-charge", does: "Keeps 3 women ready to contest." },
      { people: 1, title: "Booth women in-charge", does: "Finds 2 women for every booth team." },
    ],
  },
  {
    key: "mandal", name: "Mandal", role: "A trained woman close to every village", places: { AP: 671, TG: 587 }, one: "mandal", many: "mandals",
    jobs: [
      { people: 1, title: "Mandal Women's Leader", does: "Guides the village leaders. She is the Women's Wing person on the mandal committee." },
      { people: 1, title: "Mandal Safety and Help Contact", does: "Trained to listen in private and to guide." },
    ],
  },
  {
    key: "village", name: "Village", role: "A safe place to talk", places: { AP: 15431, TG: 10735 }, one: "village", many: "villages", holders: "village leaders",
    jobs: [
      { people: 1, title: "Village Women's Leader", does: "Runs the monthly women's meeting." },
      { people: 1, title: "Safety helper", does: "Listens in private and calls for help." },
      { people: 1, title: "Groups helper", does: "Loan and savings problems. Never collects money." },
      { people: 1, title: "Health and pension helper", does: "Check-ups, papers and pensions." },
      { people: 1, title: "Young woman", does: "Links with the Youth and Students Wings." },
    ],
    note: "Start with the Village Women's Leader and grow to the team of 5. Each helper keeps in touch with 10 homes. Village teams are not counted in the full plan. The monthly meeting takes 1 hour and is open to every woman, member or not.",
  },
  {
    // The party has no checked count of wards yet, so the page shows none.
    key: "ward", name: "Town and city ward", role: "Near home, at a time that suits working women", places: { AP: 0, TG: 0 }, one: "ward", many: "wards", holders: "1 leader in every ward",
    jobs: [
      { people: 1, title: "Ward Women's Leader", does: "Runs the monthly women's meeting." },
      { people: 1, title: "Safety helper", does: "Listens in private and calls for help." },
      { people: 1, title: "Home needs helper", does: "Water, ration and drains." },
      { people: 1, title: "Working woman", does: "A home helper, shop worker or office worker who speaks for working women." },
      { people: 1, title: "Young woman", does: "Links with the Youth and Students Wings." },
    ],
    note: "Start with the Ward Women's Leader and grow to the team of 5. Ward teams are not counted in the full plan. They meet in the evening or on Sunday, in a colony, basti or apartment, and start work groups in shops, offices and hospitals.",
  },
];

/** The seats of a new Women's Wing team at one level. */
export const womenSeatTitles = (type: UnitType | "ward") =>
  (womenLevels.find((l) => l.key === type)?.jobs ?? []).flatMap((j) => Array.from({ length: j.people }, () => j.seat ?? j.title));

/** The Women's Wing uses the Legal Wing's zones. Each zone has these five women; the Telugu titles are drafts. */
export const womenZoneJobs: { title: string; te: string }[] = [
  { title: "Zone Women's Head", te: "జోన్ మహిళా విభాగం అధిపతి" },
  { title: "Zone Women's Trainer", te: "జోన్ మహిళా విభాగం శిక్షకురాలు" },
  { title: "Zone Counsellor", te: "జోన్ కౌన్సెలర్" },
  { title: "Women Candidates' Guide", te: "మహిళా అభ్యర్థుల మార్గదర్శి" },
  { title: "Zone Woman Lawyer", te: "జోన్ మహిళా న్యాయవాది" },
];
export const womenZoneSeat = (zone: string, job = womenZoneJobs[0].title) => `${job}, ${zone}`;
export const womenZoneSeats = legalZones.flatMap((z) => womenZoneJobs.map((j) => womenZoneSeat(z.name, j.title)));

export const womenPanels: { title: string; items: [string, string][] }[] = [
  { title: "When a woman asks for help", items: [["1. In danger", "Call 112 at once"], ["2. Listen", "One trained woman, in private"], ["3. Guide", "181 women's helpline, open day and night"], ["4. Go with her", "Police, hospital or One Stop Centre, if she wants"], ["5. Call back", "After 2 days, and after 1 month"]] },
  { title: "Rules for everyone in the wing", items: [["She does her own work", "No husband or relative acts in her place"], ["Private", "Names never go in WhatsApp groups, and are shared only if she agrees"], ["No forced compromise", "The woman decides what to do next"], ["No money", "Never collect savings, loans or fees"], ["Groups stay free", "No party work in self-help group meetings"]] },
  { title: "Who can join", items: [["Can join", "Any woman aged 18 or above, including members of self-help groups and retired government staff"], ["Check first with the Legal Wing", "Anganwadi and ASHA workers, paid staff of self-help groups, and women on a government contract"], ["Cannot join", "Serving state and central government staff, including government teachers"], ["Help is for all", "Member or not. Never ask for a vote in return"]] },
  { title: "How women leaders are made", items: [["3-month trial", "Work first, then the full post"], ["Leaders' course", "Speaking, rights, phone and money skills"], ["Akka guide", "Each leader guides 1 new woman"], ["Trained stand-in", "Ready when she is ill or has a baby"], ["Yearly meet", "The best teams are honoured in each state"]] },
  { title: "From village leader to MLA", items: [["1. Find", "3 active women in each constituency"], ["2. Train", "Speaking, budgets and election rules"], ["3. Work", "1 year of work in her area"], ["4. Local seat", "Ward, mandal or town elections"], ["5. Assembly", "Her name goes to the Candidate Screening Committee"]] },
  { title: "Every woman voter counts", items: [["Check", "Is her name on the voter list?"], ["After marriage", "She moves her name to the new address"], ["New voters", "Women who turn 18 fill the form themselves"], ["Voting day", "She knows her booth and which ID to carry"], ["Her own choice", "Nobody tells her whom to vote for"]] },
  { title: "Every mandal gets a colour each month", items: [["Green", "Most villages held their meeting. Gets praise and more support"], ["Yellow", "Few villages met. The constituency calls and helps"], ["Red", "No meeting for 3 months. A new leader is chosen"]] },
  { title: "Easy for women to take part", items: [["Weekly phone hour", "One fixed hour to ask a lawyer or doctor"], ["Travel in pairs", "Nobody goes to a meeting alone"], ["Children welcome", "One helper looks after them"], ["Daytime", "Meetings end before dark in villages"], ["No cost", "Travel money for women on party work"]] },
  { title: "5 numbers checked every month", items: [["Villages and wards", "With an active leader"], ["Meetings", "Held this month"], ["Help calls", "Answered, without names"], ["Booths", "With 2 women"], ["Women leaders", "Ready to contest"]] },
  { title: "Who it works with", items: [["Public Grievance Wing", "Follows up pensions, water and ration"], ["Legal Wing", "Party cases of women members"], ["Professionals' Wing", "Doctors and lawyers for camps"], ["IT Wing", "Private help with online abuse"], ["Programmes and Events Team", "Safe meetings and travel"]] },
];
