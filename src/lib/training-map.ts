import type { ItLevel } from "./it-map";
import { legalZones } from "./legal-map";
import { states } from "./places";
import type { UnitType } from "./types";

/** The Training Team's organisation map (Founder, 31 Dec 2026). A department, not a wing. A village and a town ward have a Learning Host from the people already there, so no post. */

export const trainingLevels: ItLevel[] = [
  {
    key: "state", name: "State", role: "Runs all training in the state", places: { AP: 1, TG: 1 }, one: "state", many: "states",
    jobs: [
      { people: 1, title: "State Training Head", does: "Leads all training in the state." },
      { people: 1, title: "Deputy and course calendar in-charge", does: "Keeps one course plan for the state." },
      { people: 1, title: "New members' lessons in-charge", does: "Checks that no new member is missed." },
      { people: 1, title: "Booth and election training in-charge", does: "Trains the zone booth trainers." },
      { people: 1, title: "Local leaders' courses in-charge", does: "Courses for the party's committees." },
      { people: 1, title: "Speakers' practice in-charge", does: "Practice for the state's speakers." },
      { people: 1, title: "Women leaders' courses in-charge", does: "Guides the women trainers." },
      { people: 1, title: "Lessons and languages in-charge", does: "Lessons in Telugu, and in Urdu where needed." },
      { people: 1, title: "Tests and training records in-charge", does: "Checks the records of every district." },
      { people: 1, title: "Future leaders in-charge", does: "Finds a guide for each hard worker." },
      { people: 1, title: "Class visits in-charge", does: "Visits classes without telling first." },
    ],
    note: "The Research and Training Secretary of the State Committee speaks there for both this team and the Research Team. That post is already in the Party Chart and is not counted here.",
  },
  {
    key: "district", name: "District", role: "Plans the monthly classes", places: { AP: states.AP.districts.length, TG: states.TG.districts.length }, one: "district", many: "districts",
    jobs: [
      { people: 1, title: "District Training in-charge", does: "Plans the monthly classes with every wing." },
      { people: 1, title: "District New Members Trainer", does: "Teaches the people who give the first lesson." },
      { people: 1, title: "District Booth Trainer", does: "The voter list and booth work." },
      { people: 1, title: "District Leaders and Speaking Trainer", does: "Teams, meetings and speeches." },
      { people: 1, title: "District Women Leaders' Trainer", does: "A woman, for the women's classes." },
      { people: 1, title: "Phone lessons and records in-charge", does: "Sends the lessons and keeps the list of who finished." },
      { people: 1, title: "Future Leaders Guide", does: "Guides 10 hard workers." },
    ],
  },
  {
    key: "constituency", name: "Constituency", role: "Trains every booth team", places: { AP: 175, TG: 119 }, one: "constituency", many: "constituencies",
    jobs: [
      { people: 1, title: "Constituency Training Coordinator", does: "Plans the classes and guides the mandal trainers." },
      { people: 1, title: "Constituency Booth Trainer", does: "Sees that every booth team finishes the booth course." },
      { people: 1, title: "Constituency Woman Trainer", does: "Classes for women, near home and by day." },
      { people: 1, title: "Town Trainer", does: "Evening and Sunday classes in the town wards." },
    ],
    note: "Start with 10 constituencies, then the rest.",
  },
  {
    key: "mandal", name: "Mandal", role: "Teaches in the villages", places: { AP: 671, TG: 587 }, one: "mandal", many: "mandals",
    jobs: [
      { people: 1, title: "Mandal Trainer", does: "Teaches the first lesson and guides the village hosts." },
      { people: 1, title: "Mandal Woman Trainer", does: "Classes for women, in self-help groups and near home." },
    ],
    note: "Together they go to every village in turn. If one is ill, the other can still teach.",
  },
];

/** The seats of a new team at one level; none where the team has no post. */
export const trainingSeatTitles = (type: UnitType) =>
  (trainingLevels.find((l) => l.key === type)?.jobs ?? []).flatMap((j) => Array.from({ length: j.people }, () => j.seat ?? j.title));

/** The team uses the Legal Wing's zones. Each zone has these four people; the Telugu titles are drafts. */
export const trainingZoneJobs: { title: string; te: string }[] = [
  { title: "Zone Training Head", te: "జోన్ శిక్షణ అధిపతి" },
  { title: "Zone Trainers' Trainer", te: "జోన్ శిక్షకుల శిక్షకులు" },
  { title: "Zone Booth and Election Trainer", te: "జోన్ బూత్, ఎన్నికల శిక్షకులు" },
  { title: "Zone Women's Classes Trainer", te: "జోన్ మహిళా తరగతుల శిక్షకురాలు" },
];
export const trainingZoneSeat = (zone: string, job = trainingZoneJobs[0].title) => `${job}, ${zone}`;
export const trainingZoneSeats = legalZones.flatMap((z) => trainingZoneJobs.map((j) => trainingZoneSeat(z.name, j.title)));

export const trainingPanels: { title: string; items: [string, string][] }[] = [
  { title: "The 7 courses", items: [["First lesson: 1 hour", "Every new member, within 30 days of joining"], ["Booth course: 1 day", "The Booth President and 5 volunteers, when the team is formed"], ["Village and ward leaders: 1 day", "Within 60 days of getting a post"], ["Leaders' course: 2 days", "Mandal, constituency and district leaders, within 60 days of a post"], ["Speakers' course: 2 days", "Spokespersons and presenters, with the Media Wing"], ["Candidates' course: 3 days", "Candidates after the party picks them, and people who won a seat"], ["Trainers' course: 3 days", "Every trainer, in this team and in the wings, before the first class"]] },
  { title: "How a new lesson is made", items: [["1. Ask", "A wing or a village says what is needed"], ["2. Facts", "The Research Team checks every number"], ["3. Write", "Simple words, pictures and a voice version"], ["4. Check", "The Legal Wing or the Ethics Committee, if it is about rules"], ["5. Try", "Taught in 2 villages and 1 ward, then corrected"], ["6. Send", "To every level, with a date on it"]] },
  { title: "Rules for every class", items: [["Free for all", "No fee, and no gifts to a trainer"], ["Adults only", "Members aged 18 and above"], ["Respect", "No bad words about any caste, religion or person"], ["Safe for women", "A woman trainer, and home before dark"], ["No false promise", "A certificate is not a degree, a post or a ticket"]] },
  { title: "Habits that keep it strong", items: [["Top leaders learn first", "The President and main leaders take each course before others"], ["Learn, then lead", "A new leader finishes the course within 60 days"], ["Each one teach one", "Every trained person teaches one more"], ["Watch the class", "Each trainer is watched once in 3 months"], ["30-day look", "A month later we ask: did you use what you learnt?"], ["Mock voting day", "Every booth team practises the full day once"], ["Learn from mistakes", "After each election or big event, a new lesson"], ["Trained stand-in", "Every head has one, so work never stops"]] },
  { title: "When something goes wrong", items: [["A person does not pass", "Teach the weak part again. The test can be taken as many times as needed"], ["A leader never comes", "Two reminders, then a talk with the leader's in-charge"], ["Someone cannot read", "Spoken lesson and spoken test, with the same certificate"], ["A lesson has a mistake", "Stop it the same day, correct it and tell everyone who took it"], ["A trainer insults someone", "The trainer's classes stop, and the case goes to the Ethics Committee"]] },
  { title: "At election time", items: [["Booths first", "Long courses stop. Every trainer helps the booth teams"], ["Voting day practice", "Each booth team practises the full day once"], ["Latest rules only", "The Legal Wing checks the lesson again after the dates are announced"], ["Clean money", "Finance records the cost of every class"]] },
  { title: "5 numbers checked every month", items: [["New members", "Took the first lesson within 30 days"], ["Booth teams", "Finished the booth course"], ["Leaders", "Trained within 60 days of a new post"], ["Women", "Share of women in the classes"], ["Useful", "People who say the class helped them"]] },
  { title: "What goes to someone else", items: [["Each wing", "Its own subject, taught by its own trainers. They learn how to teach here"], ["Research Team", "Checked facts, and how to do a survey"], ["Ethics Committee", "The code of conduct lesson"], ["IT Wing", "How to use the party's tools"], ["Media Wing", "Voice and camera practice"]] },
];
