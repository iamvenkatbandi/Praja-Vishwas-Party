import type { ItLevel } from "./it-map";
import { legalZones } from "./legal-map";
import { states } from "./places";
import type { UnitType } from "./types";

/** The Research Team's organisation map (Founder, 31 Dec 2026). A department, not a wing. A village and a town ward have a helper from the people already there, so no post. */

export const researchLevels: ItLevel[] = [
  {
    key: "state", name: "State", role: "Runs the research work in the state", places: { AP: 1, TG: 1 }, one: "state", many: "states",
    jobs: [
      { people: 1, title: "State Research Head", does: "Leads the research work in the state." },
      { people: 1, title: "Farming and water researcher", does: "Crops, prices and canals." },
      { people: 1, title: "Jobs and education researcher", does: "Vacant posts, schools and colleges." },
      { people: 1, title: "Health and welfare researcher", does: "Hospitals, pensions and rations." },
      { people: 1, title: "Budget and records researcher", does: "Budget papers and RTI." },
      { people: 1, title: "Numbers in-charge", does: "Keeps the numbers of each district in one place." },
      { people: 1, title: "Surveys in-charge", does: "Plans the state surveys." },
      { people: 1, title: "District teams in-charge", does: "Tracks the districts with no research team." },
      { people: 1, title: "Telugu notes writer", does: "A short note every week, in simple Telugu." },
      { people: 1, title: "Assembly and bills researcher", does: "Facts for each Assembly session." },
      { people: 1, title: "Young researchers in-charge", does: "Links with colleges. Students are 18 or older." },
    ],
    note: "The Research and Training Secretary of the State Committee speaks there for both this team and the Training Team. That post is already in the Party Chart and is not counted here.",
  },
  {
    key: "district", name: "District", role: "Keeps the District Fact Book", places: { AP: states.AP.districts.length, TG: states.TG.districts.length }, one: "district", many: "districts",
    jobs: [
      { people: 1, title: "District Research Head", does: "Keeps the District Fact Book up to date." },
      { people: 1, title: "Records and RTI in-charge", does: "Collects papers from the Collector's office." },
      { people: 1, title: "Data and maps in-charge", does: "Puts the mandal numbers in one table." },
      { people: 1, title: "District Survey Leader", does: "Trains and sends the survey teams." },
      { people: 1, title: "Local Problems Researcher", does: "Studies one big local problem each month." },
      { people: 1, title: "Young Researchers Guide", does: "Guides 5 to 10 students or teachers." },
    ],
  },
  {
    key: "constituency", name: "Constituency", role: "Keeps the Constituency Fact Book", places: { AP: 175, TG: 119 }, one: "constituency", many: "constituencies",
    jobs: [
      { people: 1, title: "Constituency Research Coordinator", does: "Keeps the Constituency Fact Book: water, crops, jobs, schools, hospitals, roads and old promises." },
      { people: 1, title: "Constituency Survey Leader", does: "Leads the home surveys." },
      { people: 1, title: "News and Records Watcher", does: "Saves local news, tenders and government orders." },
      { people: 1, title: "Women's Voice Researcher", does: "A woman who listens to women, in private." },
    ],
    note: "Start with 10 constituencies, then the rest.",
  },
  {
    key: "mandal", name: "Mandal", role: "Goes and sees", places: { AP: 671, TG: 587 }, one: "mandal", many: "mandals",
    jobs: [
      { people: 1, title: "Field Researcher (woman)", does: "Talks to women at home, in self-help groups and at Anganwadis." },
      { people: 1, title: "Field Researcher (man)", does: "Visits fields, shops, schools and offices." },
    ],
    note: "Together they visit 4 villages a month and send photos, prices and problems.",
  },
];

/** The seats of a new team at one level; none where the team has no post. */
export const researchSeatTitles = (type: UnitType) =>
  (researchLevels.find((l) => l.key === type)?.jobs ?? []).flatMap((j) => Array.from({ length: j.people }, () => j.seat ?? j.title));

/** The team uses the Legal Wing's zones. Each zone has these three people; the Telugu titles are drafts. */
export const researchZoneJobs: { title: string; te: string }[] = [
  { title: "Zone Research Head", te: "జోన్ పరిశోధన అధిపతి" },
  { title: "Zone Survey Trainer", te: "జోన్ సర్వే శిక్షకులు" },
  { title: "Zone Survey Checker", te: "జోన్ సర్వే తనిఖీ అధికారి" },
];
export const researchZoneSeat = (zone: string, job = researchZoneJobs[0].title) => `${job}, ${zone}`;
export const researchZoneSeats = legalZones.flatMap((z) => researchZoneJobs.map((j) => researchZoneSeat(z.name, j.title)));

export const researchPanels: { title: string; items: [string, string][] }[] = [
  { title: "One question, 8 steps", items: [["1. Ask", "A leader or wing sends a question on the Research page"], ["2. Date", "The Requests in-charge gives it a person and a date"], ["3. Find", "Government papers first, then news and studies"], ["4. Go and see", "A field visit, if the papers are not enough"], ["5. Check", "The Quality Checker opens every source again"], ["6. Approve", "The Founder or a State Coordinator says yes"], ["7. Use", "Script writers and leaders take it from the Research page"], ["8. Update", "Old numbers are changed when new ones come"]] },
  { title: "Rules nobody can break", items: [["No source, no number", "Two people open every source"], ["Bad news is not hidden", "The President sees the true result. Nobody is removed for it"], ["No names in a survey", "No phone, Aadhaar or voter number"], ["Public papers only", "No spying, no fake identity, no paid leaks"], ["No gifts, no promises", "A survey never offers money or a scheme"]] },
  { title: "Habits that keep it strong", items: [["The other side", "Before release, one person tries to prove our paper wrong"], ["Sources open", "Every paper we publish shows where each number came from"], ["Mistakes page", "We list our own mistakes and the correct number"], ["90-day look", "A number is checked again every 90 days, or it is not used"], ["Surprise check", "Each month another team re-checks 10 old papers"], ["No-interest paper", "A researcher who gains from a subject does not study it"], ["Trained stand-in", "Every head has one, so work never stops"], ["Did it help?", "After 60 days we ask what the party did with each paper"]] },
  { title: "How fast we answer", items: [["Quick fact", "2 hours, by the Quick Facts Desk"], ["Speech note", "2 days, by the constituency"], ["Issue paper", "10 days, by the subject team"], ["RTI answer", "30 days or more"], ["State survey", "30 days"], ["Manifesto", "6 months"]] },
  { title: "How many homes to ask", items: [["Mandal: 100 homes", "5 booths, 20 homes in each. Shows the problems, not exact percentages"], ["Constituency: 400 homes", "20 booths, 20 homes in each. Within about 6 points, up or down"], ["State: 2,400 homes", "120 booths, 20 homes in each. Within about 2 to 3 points, up or down"], ["By lot", "Booths and homes are picked by lot, so we do not hear only from our own friends"]] },
  { title: "At election time", items: [["Exit polls", "Never made or shared while the ban is on"], ["Opinion polls", "Never shown in the last 48 hours"], ["Surveys", "Never used to sign people up for a scheme"], ["Manifesto", "A reason and a money source for each promise. Not released in the last 48 hours"], ["Voter lists", "Stay with Election Management"]] },
  { title: "5 numbers checked every month", items: [["Answered on time", "Questions finished by their date"], ["Used", "Papers used in a speech or press meet"], ["Mistakes", "Wrong facts found after release"], ["Fact Books", "Constituencies updated in 3 months"], ["Survey checks", "Homes visited a second time"]] },
  { title: "What goes to someone else", items: [["Fact Check Wing", "Checks claims that are already spreading"], ["Professionals' Wing", "Gives expert notes, which this team checks"], ["Public Grievance Wing", "Solves one person's problem. This team counts how many have it"], ["Training Team", "Turns the facts into lessons and teaches them"], ["Election Management", "Voter lists and booth work"]] },
];
