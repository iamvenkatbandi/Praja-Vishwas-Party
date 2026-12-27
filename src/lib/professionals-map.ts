import type { ItLevel } from "./it-map";
import { legalZones } from "./legal-map";
import { states } from "./places";
import type { UnitType } from "./types";

/**
 * The Professionals' Wing's organisation map (Founder, 27 Dec 2026): doctors, teachers, engineers, IT staff, lawyers, accountants and farm experts.
 * Below the constituency it has two sides: the mandal with its villages, and the professional circles of towns and cities. Party cases stay with the Legal Wing.
 */
export const professionalsLevels: ItLevel[] = [
  {
    key: "state", name: "State", role: "Meets the professional associations", places: { AP: 1, TG: 1 }, one: "state", many: "states",
    jobs: [
      { people: 1, title: "State Professionals Head", does: "Leads the wing in the state and meets doctors', teachers' and engineers' associations." },
      { people: 1, title: "Deputy Head", does: "Helps the State Head and tracks districts with no team." },
      { people: 1, title: "Health in-charge", does: "Doctors, dentists, nurses and pharmacists." },
      { people: 1, title: "Education in-charge", does: "Private school teachers and lecturers." },
      { people: 1, title: "Engineers and IT in-charge", does: "Works, water and technology." },
      { people: 1, title: "Law and accounts in-charge", does: "Rights, tax and loans." },
      { people: 1, title: "Women professionals in-charge", does: "Guides the woman leader in every district." },
      { people: 1, title: "Farm experts in-charge", does: "Crop, soil and animal doctors." },
      { people: 1, title: "Policy notes in-charge", does: "One expert note every month, checked by the Research Team." },
      { people: 1, title: "Expert help desk in-charge", does: "Finds the right expert for a problem." },
      { people: 1, title: "Council voters in-charge", does: "Graduate and teacher voters of the council (MLC) elections." },
      { people: 1, title: "Emergency experts in-charge", does: "Doctors and engineers for floods and cyclones." },
    ],
  },
  {
    key: "district", name: "District", role: "Keeps the list of experts", places: { AP: states.AP.districts.length, TG: states.TG.districts.length }, one: "district", many: "districts",
    jobs: [
      { people: 1, title: "District Professionals Head", does: "A private doctor, lecturer, engineer or retired officer who leads the district." },
      { people: 1, title: "Health in-charge", does: "Keeps the list of doctors who give time." },
      { people: 1, title: "Education in-charge", does: "Study and career guidance." },
      { people: 1, title: "Engineers and IT in-charge", does: "Checks roads, water and buildings." },
      { people: 1, title: "Law and accounts in-charge", does: "Law classes, tax and loan help." },
      { people: 1, title: "Woman leader", does: "Brings in women professionals." },
      { people: 1, title: "Service Days in-charge", does: "One plan for the Service Days of all mandals." },
      { people: 1, title: "Council voters in-charge", does: "Helps graduates and teachers register to vote." },
      { people: 1, title: "Emergency experts in-charge", does: "Keeps a ready list of doctors and engineers." },
    ],
  },
  {
    key: "constituency", name: "Constituency", role: "Service Days and towns", places: { AP: 175, TG: 119 }, one: "constituency", many: "constituencies",
    jobs: [
      { people: 1, title: "Professionals Coordinator", does: "Sits in the constituency committee." },
      { people: 1, title: "Service Day in-charge", does: "Fixes the date, the place and the experts." },
      { people: 1, title: "Town circles in-charge", does: "Starts the circles in the towns and guides the Ward Contacts." },
      { people: 1, title: "Council voters in-charge", does: "Helps graduates and teachers register to vote." },
      { people: 1, title: "Woman leader", does: "Brings women to posts and to Service Days." },
    ],
  },
  {
    key: "mandal", name: "Mandal", role: "A free Service Day every month", places: { AP: 671, TG: 587 }, one: "mandal", many: "mandals",
    jobs: [
      { people: 1, title: "Mandal Professionals Coordinator", does: "A private teacher, nurse, engineer or retired officer who runs the Service Day." },
      { people: 1, title: "Village contacts in-charge", does: "Calls each village contact." },
    ],
    note: "On the Service Day, experts give free help to every person, member or not. At election time it is held only if the Legal Wing says yes.",
  },
  {
    key: "village", name: "Village", role: "Brings the village's problems to the experts", places: { AP: 15431, TG: 10735 }, one: "village", many: "villages", holders: "village contacts",
    jobs: [
      { people: 1, title: "Village Expert Contact", does: "An educated local person who writes down each problem and tells the mandal." },
      { people: 1, title: "Health helper", does: "Brings patients to the Service Day." },
      { people: 1, title: "Study helper", does: "Guides students and parents." },
    ],
    note: "Start with the Village Expert Contact and grow to the team of 3. Village contacts are not counted in the full plan. People can also ask a doctor or lawyer by phone, in one fixed hour every week.",
  },
  {
    // The number of circles depends on the town, so the page shows no target.
    key: "circle", name: "Town and city circle", role: "Where most professionals live", places: { AP: 0, TG: 0 }, one: "circle", many: "circles", holders: "10 or more members in each circle",
    jobs: [
      { people: 1, title: "Circle Leader", does: "Chosen by the circle. Takes it to one village Service Day a month." },
      { people: 9, title: "Circle members", seat: "Circle member", does: "Each one gives 2 hours a week and guides 2 students or young people." },
    ],
    note: "A town can have a doctors' circle, a teachers' circle, an engineers and IT circle, and a law and accounts circle. They meet after work, near big offices and hospitals. Circle members are not counted in the full plan. Add a seat when a circle grows past 10.",
  },
];

/** The seats of a new Professionals' Wing team at one level. */
export const professionalsSeatTitles = (type: UnitType | "circle") =>
  (professionalsLevels.find((l) => l.key === type)?.jobs ?? []).flatMap((j) => Array.from({ length: j.people }, () => j.seat ?? j.title));

/** The Professionals' Wing uses the Legal Wing's zones. Each zone has these four people; the Telugu titles are drafts. */
export const professionalsZoneJobs: { title: string; te: string }[] = [
  { title: "Zone Professionals Head", te: "జోన్ వృత్తి నిపుణుల విభాగం అధిపతి" },
  { title: "Expert Link", te: "నిపుణుల సమన్వయకర్త" },
  { title: "Zone Professionals Trainer", te: "జోన్ వృత్తి నిపుణుల శిక్షకులు" },
  { title: "Council Elections in-charge", te: "శాసనమండలి ఎన్నికల ఇన్‌చార్జి" },
];
export const professionalsZoneSeat = (zone: string, job = professionalsZoneJobs[0].title) => `${job}, ${zone}`;
export const professionalsZoneSeats = legalZones.flatMap((z) => professionalsZoneJobs.map((j) => professionalsZoneSeat(z.name, j.title)));

export const professionalsPanels: { title: string; items: [string, string][] }[] = [
  { title: "Rules for everyone in the wing", items: [["No serving government staff", "They cannot join a party. Retired staff can"], ["Free help", "Never take money at a Service Day"], ["Not for business", "Never use the party to find clients or patients"], ["Private", "Health and money details are never shared"], ["No vote asked", "Help is for all, member or not"]] },
  { title: "Who can join", items: [["Can join", "Private doctors, nurses, teachers and engineers, IT staff, lawyers, accountants, farm experts and retired government staff"], ["Check first with the Legal Wing", "Staff of aided schools, universities, public sector companies and banks, and people on a government contract"], ["Cannot join", "Serving state and central government staff, including government doctors and teachers"], ["Below 35", "Can be a member here and in the Youth Wing, with a post in only one"]] },
  { title: "No problem gets lost", items: [["1. Write it", "Every problem gets a number"], ["2. Find the expert", "Within 2 days"], ["3. Reply", "Within 7 days"], ["4. Call back", "After 1 month: is it solved?"], ["5. Report", "Common problems go to the party's policy"]] },
  { title: "How people are chosen and trained", items: [["Proof first", "Degree and job checked"], ["3-month trial", "Work first, then the full post"], ["1 day of training", "Rules, privacy and how to speak simply"], ["Clear way up", "Village, mandal, district, then state"], ["Yearly meet", "The best teams are honoured in each state"]] },
  { title: "Every mandal gets a colour each month", items: [["Green", "Held its Service Day. Gets praise and more support"], ["Yellow", "Missed 1 month. The district calls and helps"], ["Red", "Missed 3 months in a row. A new person is chosen"]] },
  { title: "How it stays strong", items: [["2 hours a week", "A small, fixed time that busy people can keep"], ["Every month", "One Service Day in each mandal"], ["Every 3 months", "Experts give the party new ideas"], ["Every year", "Best contacts move up to a post"], ["Always", "Every head has a trained stand-in"]] },
  { title: "5 numbers checked every month", items: [["Members", "Job and degree checked"], ["Service Days", "Mandals that held one"], ["People helped", "Problem solved or sent on"], ["Villages", "With an active contact"], ["Women", "Share of posts held by women"]] },
  { title: "Special days in the year", items: [["12 May", "Nurses Day"], ["1 July", "Doctors' Day and Chartered Accountants' Day"], ["5 September", "Teachers' Day"], ["15 September", "Engineers' Day"], ["3 December", "Advocates' Day"]] },
  { title: "Who it works with", items: [["Legal Wing", "Keeps all party cases. This wing only explains rights"], ["Research Team", "Checks the expert notes and writes the policy"], ["Public Grievance Wing", "Follows up problems with offices"], ["Farmers' Wing", "Asks the farm experts for advice"], ["IT Wing", "Runs the party's apps and data"]] },
];
