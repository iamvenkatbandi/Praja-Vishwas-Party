import type { ItLevel } from "./it-map";
import { legalZones } from "./legal-map";
import { states } from "./places";
import type { UnitType } from "./types";

/**
 * The Workers' Wing's organisation map (Founder, 27 Dec 2026). It is not a trade union.
 * Below the constituency it has two sides: the mandal with its villages, and the work groups of towns, at labour addas, stands, yards and colonies.
 * Farm workers' pay stays with the Farmers' Wing, and jobs and skills for workers under 35 with the Youth Wing.
 */
export const workersLevels: ItLevel[] = [
  {
    key: "state", name: "State", role: "Guides every district", places: { AP: 1, TG: 1 }, one: "state", many: "states",
    jobs: [
      { people: 1, title: "State Workers' Head", does: "Leads the wing in the state and sits in the party's state committee." },
      { people: 1, title: "Deputy Head", does: "Helps the State Head and tracks districts with no team." },
      { people: 1, title: "Building workers in-charge", does: "Card camps and labour addas." },
      { people: 1, title: "Drivers and gig in-charge", does: "Stands and delivery points." },
      { people: 1, title: "Loaders and markets in-charge", does: "Market yards and warehouses." },
      { people: 1, title: "Factories and mines in-charge", does: "Private and contract staff." },
      { people: 1, title: "Homes, shops and cleaning in-charge", does: "Pay, leave and safety kit." },
      { people: 1, title: "Women workers in-charge", does: "Beedi, tailoring and home work." },
      { people: 1, title: "Pay and rights in-charge", does: "Unpaid wage cases." },
      { people: 1, title: "Cards and benefits in-charge", does: "Tracks every card camp." },
      { people: 1, title: "Accident help in-charge", does: "Follows every claim until it is settled." },
      { people: 1, title: "Migrant workers in-charge", does: "Links with other states." },
      { people: 1, title: "Laws and demands in-charge", does: "Workers' problems become party demands." },
      { people: 1, title: "Help desk in-charge", does: "Gives each call a number." },
    ],
  },
  {
    key: "district", name: "District", role: "Goes to the labour office with the worker", places: { AP: states.AP.districts.length, TG: states.TG.districts.length }, one: "district", many: "districts",
    jobs: [
      { people: 1, title: "District Workers' Head", does: "Leads the district and sits in the party's district committee." },
      { people: 1, title: "Building workers in-charge", does: "Cards, addas and work sites." },
      { people: 1, title: "Drivers and gig in-charge", does: "Autos, lorries and riders." },
      { people: 1, title: "Factories and markets in-charge", does: "Factories, mines and market yards." },
      { people: 1, title: "Women workers in-charge", does: "Homes, shops and beedi." },
      { people: 1, title: "Migrant workers in-charge", does: "Workers who go away and who come here." },
      { people: 1, title: "Pay and rights in-charge", does: "Goes to the labour office with the worker." },
      { people: 1, title: "Cards and benefits in-charge", does: "A card camp in each mandal." },
      { people: 1, title: "Accident help in-charge", does: "Reaches the family the same day." },
      { people: 1, title: "Health and family in-charge", does: "Health checks with doctors." },
      { people: 1, title: "Teams in-charge", does: "Village, ward and work groups." },
    ],
  },
  {
    key: "constituency", name: "Constituency", role: "Teams in villages, wards and work places", places: { AP: 175, TG: 119 }, one: "constituency", many: "constituencies",
    jobs: [
      { people: 1, title: "Workers' Coordinator", does: "Leads the constituency and sits in its committee." },
      { people: 1, title: "Cards and benefits in-charge", does: "Runs the card camps." },
      { people: 1, title: "Pay and accident help in-charge", does: "The first senior person to call." },
      { people: 1, title: "Village teams in-charge", does: "Visits every mandal, every month." },
      { people: 1, title: "Town teams in-charge", does: "Finds a leader for every ward." },
      { people: 1, title: "Work groups in-charge", does: "Visits addas, stands and yards." },
      { people: 1, title: "Women workers in-charge", does: "Finds women leaders." },
    ],
  },
  {
    key: "mandal", name: "Mandal", role: "Help with cards, pay and accidents", places: { AP: 671, TG: 587 }, one: "mandal", many: "mandals",
    jobs: [
      { people: 1, title: "Mandal Workers' Leader", does: "Guides the village leaders and sits in the mandal committee." },
      { people: 1, title: "Mandal Cards and Claims Contact", does: "Checks papers before they are sent. The worker keeps every original." },
    ],
  },
  {
    key: "village", name: "Village", role: "Help near home", places: { AP: 15431, TG: 10735 }, one: "village", many: "villages", holders: "village leaders",
    jobs: [
      { people: 1, title: "Village Workers' Leader", does: "Runs the monthly workers' meeting." },
      { people: 1, title: "Cards helper", does: "Helps with cards and renewals." },
      { people: 1, title: "Pay and accident helper", does: "Writes down the problem and calls the mandal." },
      { people: 1, title: "Woman worker", does: "Speaks for women who work." },
      { people: 1, title: "Migrant families helper", does: "Keeps in touch with those who went away." },
    ],
    note: "Start with the Village Workers' Leader and grow to the team of 5. Each helper keeps in touch with 10 workers' homes. Village teams are not counted in the full plan. The monthly meeting takes 1 hour, after work, and is open to every worker. Farm workers' pay stays with the Farmers' Wing.",
  },
  {
    // The number of work groups depends on the town, so the page shows no target.
    key: "group", name: "Work group", role: "Where workers already gather", places: { AP: 0, TG: 0 }, one: "work group", many: "work groups", holders: "10 or more workers in each group",
    jobs: [
      { people: 1, title: "Work Group Leader", does: "Holds a 30-minute meeting once a month, on a fixed day." },
      { people: 1, title: "Cards helper", does: "Helps with cards and renewals." },
      { people: 1, title: "Pay helper", does: "Writes down the names, days and amount due." },
      { people: 1, title: "Accident helper", does: "Calls 108 and tells the family and the district." },
      { people: 1, title: "Woman worker", does: "Speaks for women who work." },
    ],
    note: "A group meets at a labour adda, an auto or lorry stand, a market yard, a factory area, a delivery point or a colony. These 5 people run it, and are not counted in the full plan. A group above 50 workers becomes 2 groups. Once a month all group leaders of a town sit together at the Town Workers' Table.",
  },
];

/** The seats of a new Workers' Wing team at one level. */
export const workersSeatTitles = (type: UnitType | "group") =>
  (workersLevels.find((l) => l.key === type)?.jobs ?? []).flatMap((j) => Array.from({ length: j.people }, () => j.seat ?? j.title));

/** The Workers' Wing uses the Legal Wing's zones. Each zone has these five people; the Telugu titles are drafts. */
export const workersZoneJobs: { title: string; te: string }[] = [
  { title: "Zone Workers' Head", te: "జోన్ కార్మిక విభాగం అధిపతి" },
  { title: "Zone Workers' Trainer", te: "జోన్ కార్మిక విభాగం శిక్షకులు" },
  { title: "Zone Labour Lawyer", te: "జోన్ కార్మిక న్యాయవాది" },
  { title: "Zone Safety Guide", te: "జోన్ పని భద్రత మార్గదర్శి" },
  { title: "Zone Women Workers' Leader", te: "జోన్ మహిళా కార్మిక నాయకురాలు" },
];
export const workersZoneSeat = (zone: string, job = workersZoneJobs[0].title) => `${job}, ${zone}`;
export const workersZoneSeats = legalZones.flatMap((z) => workersZoneJobs.map((j) => workersZoneSeat(z.name, j.title)));

export const workersPanels: { title: string; items: [string, string][] }[] = [
  { title: "Rules for everyone in the wing", items: [["Not a union", "No strikes called, no union fees. Every worker is free to join any union"], ["No money", "Never take money or a share of a claim"], ["Papers stay with the worker", "Never keep a card, passbook or phone"], ["Private", "A name is not shared unless the worker agrees"], ["No threats", "Never threaten an employer or take money from one"], ["Election time", "No card camps, no gifts, and no names collected for benefits"]] },
  { title: "Who can join", items: [["Can join", "Any worker aged 18 or above: daily wage, building, home and shop workers, drivers, riders, loaders and private factory staff, union member or not, and retired government staff"], ["Check first with the Legal Wing", "Contract staff in government offices, municipal, mine and bus company staff, Anganwadi and ASHA workers"], ["Cannot join", "Serving state and central government staff"], ["Help is for all", "Member or not. Never ask for a vote in return"]] },
  { title: "When there is an accident", items: [["First hour", "Call 108. Tell the family"], ["First day", "Our person meets the family"], ["First week", "Collect the hospital, police and work papers"], ["First month", "Help the family send the claim"], ["Until it is settled", "One named person calls the family. The government decides the claim"]] },
  { title: "When wages are not paid", items: [["1. Write it down", "Names, days worked and the amount due"], ["2. Ask", "Speak to the employer politely, only if the workers agree"], ["3. Labour office", "The district goes with the workers"], ["4. Free legal aid", "Government legal aid: call 15100"]] },
  { title: "Simple tools that protect a worker", items: [["Work diary", "Days worked and pay. It is useful proof"], ["Safety pair", "2 workers look out for each other"], ["Papers photo", "The worker keeps a photo of the cards on their own phone"], ["Weekly phone hour", "One fixed hour to ask a labour lawyer"], ["Rights card", "One small card in simple Telugu"]] },
  { title: "Numbers every leader should know", items: [["112", "Any emergency"], ["108", "Ambulance"], ["14434", "e-Shram help desk"], ["15100", "Free legal aid"], ["1098", "Children made to work"]] },
  { title: "How worker leaders are made", items: [["3-month trial", "Work first, then the full post"], ["Leaders' course", "Speaking, rights and phone skills"], ["Guide", "Each leader trains 1 new worker"], ["Trained stand-in", "Ready when the leader is away for work"], ["Yearly meet", "The best groups are honoured on May Day"]] },
  { title: "How work groups grow", items: [["1. Start small", "10 towns, with the 2 biggest kinds of work in each"], ["2. Fixed day", "The same day and place every month"], ["3. Bring one", "Each active worker invites 1 more"], ["4. Split", "A group above 50 becomes 2 groups"], ["5. Next towns", "Copy what worked"]] },
  { title: "From the labour adda to the Assembly", items: [["1. Find", "Active workers in each group"], ["2. Trial", "3 months of real work"], ["3. Train", "Speaking, rights and phone skills"], ["4. Local seat", "Village, ward or town elections"], ["5. Assembly", "The name goes to the Candidate Screening Committee"]] },
  { title: "Every mandal and town gets a colour each month", items: [["Green", "Most teams held their meeting. Gets praise and more support"], ["Yellow", "Few teams met. The constituency calls and helps"], ["Red", "No meeting for 3 months. A new leader is chosen"]] },
  { title: "5 numbers checked every month", items: [["Teams", "Villages, wards and work groups that are active"], ["Meetings", "Held this month"], ["Cards", "Workers helped to get one"], ["Cases", "Pay and accident cases closed"], ["Women", "Women in posts"]] },
  { title: "Who it works with", items: [["Public Grievance Wing", "Pensions and ration"], ["Legal Wing", "Checks rules and hard cases"], ["NRI Wing", "Workers who live abroad"], ["Professionals' Wing", "Doctors for health camps"], ["Programmes and Events Team", "Card camps and May Day"]] },
];
