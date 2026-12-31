import { ethicsZoneSeats } from "./ethics-map";
import { farmersZoneSeats } from "./farmers-map";
import { itZoneSeats } from "./it-map";
import { legalZones, zoneSeat } from "./legal-map";
import { professionalsZoneSeats } from "./professionals-map";
import { researchZoneSeats } from "./research-map";
import { studentsZoneSeats } from "./students-map";
import { tradersZoneSeats } from "./traders-map";
import { trainingZoneSeats } from "./training-map";
import { womenZoneSeats } from "./women-map";
import { workersZoneSeats } from "./workers-map";
import { youthZoneSeats } from "./youth-map";
import type { CommitteeKind, CommitteeStatus, UnitType } from "./types";

/*
 * The party's organisational chart, from the plan agreed with the Founder (December 2026).
 * The control room seeds these committees once; after that they are edited in the chart.
 * A seat written "Member x3" becomes three seats called "Member".
 */

export interface CommitteeTemplate {
  key: string;
  kind: Exclude<CommitteeKind, "area">;
  name: string;
  purpose: string;
  group?: "Functional" | "Community";
  status: CommitteeStatus;
  phase?: string;
  lead?: string;
  seats: string[];
  /** A team inside a wing: that wing's key. Shown on the wing's own chart, not on the Party Chart. */
  under?: string;
  /** NRI Wing country and city committees: the key of the region or country above. */
  parent?: string;
  /** Set on committees added to the plan after the chart first went live. */
  added?: string;
}

export const kindLabels: Record<CommitteeKind, string> = {
  general: "General Body",
  leadership: "Leadership",
  independent: "Independent bodies",
  department: "Departments",
  wing: "Frontal wings",
  area: "Area committees",
};

export const statusLabels: Record<CommitteeStatus, string> = {
  active: "Forming now",
  planned: "Later phase",
  suggested: "Suggested",
};

const wingSeats = ["President", "Vice-President", "General Secretary", "Member x2"];
const deptSeats = ["Head", "Deputy head", "Member x2"];

const LEGAL_PURPOSE = "Lawyers for party leaders and members, on party matters only: elections, court cases, notices, arrests over party work, and false news.";

const IT_PURPOSE = "Volunteers who keep the party's tools, member data and accounts working and safe, and give phone help and training from state to village.";

const FARMERS_PURPOSE = "Stands with land owners, tenant farmers and farm workers: seeds, water, crop prices, crop loss, farm loans and wages.";

const STUDENTS_PURPOSE = "Helps students aged 18 and above with fees, hostels, exams, careers and safety, and trains the next leaders of the party.";

const YOUTH_PURPOSE = "For ages 18 to 35, not studying: jobs, skills, own business, safe work, sports and service, and a team in every village and ward.";

const PROFESSIONALS_PURPOSE = "Doctors, teachers, engineers, IT staff, lawyers, accountants and farm experts: free help in every mandal, and expert advice for the party's policy.";

const WOMENS_PURPOSE = "Safety, rights, self-help groups, work, health and pensions for women, women ready to lead, and a women's team in every village and ward.";

const WORKERS_PURPOSE = "Stands with building, transport, gig, market, factory, shop, home and cleaning workers: pay, government cards, safety at work and help after an accident. It is not a trade union.";

const RESEARCH_PURPOSE = "Finds the facts first, so the party speaks with proof: issue papers, surveys, government records and the cost of each promise.";

const TRAINING_PURPOSE = "The party school: teaches every member and leader the work of their post, from the first lesson to the booth course and the speakers' course.";

const TRADERS_PURPOSE = "Stands with every shop, street vendor, small hotel, service and small factory: licences, tax, loans, safety and fair rules. It never collects money from shops.";

export const partyCommittees: CommitteeTemplate[] = [
  // General Body: its office-bearers and the committees that run each session
  {
    key: "gb-presidium", kind: "general", name: "General Body Presidium", status: "active", added: "2026-12-18",
    purpose: "Presides over General Body sessions. The Chairperson is elected by the delegates and is not the party President, so the meeting that can question the leadership is not run by it. The party's General Secretary is Secretary ex officio.",
    seats: ["Chairperson", "Deputy Chairperson", "Secretary (General Secretary, ex officio)"],
  },
  {
    key: "gb-credentials", kind: "general", name: "Credentials Committee", status: "planned", phase: "Per session", added: "2026-12-18",
    purpose: "Checks the list of delegates before each session, so only rightful delegates speak and vote.",
    seats: ["Chair", "Member x2"],
  },
  {
    key: "gb-steering", kind: "general", name: "Steering Committee", status: "planned", phase: "Per session", added: "2026-12-18",
    purpose: "Sets the agenda, the timetable and the speakers for each session.",
    seats: ["Convenor", "Member x4"],
  },
  {
    key: "gb-resolutions", kind: "general", name: "Resolutions Committee", status: "planned", phase: "Per session", added: "2026-12-18",
    purpose: "Collects and drafts the resolutions, constitution changes and manifesto points put to the vote.",
    seats: ["Chair", "Member x4"],
  },
  // Leadership
  {
    key: "founding-committee", kind: "leadership", name: "Founding Committee", status: "active", phase: "Now",
    purpose: "The Founder and the 10 core-team leaders. Runs the party until the first internal elections, then becomes the National Executive.",
    seats: [
      "President", "General Secretary", "Treasurer", "Vice-President (second state)", "Organisation Coordinator, Andhra Pradesh",
      "Organisation Coordinator, Telangana", "Media Head and Spokesperson", "Social Media and Technology Lead", "Youth and Students Lead",
      "Women's Wing Lead", "Farmers and Policy Lead",
    ],
  },
  {
    key: "political-affairs", kind: "leadership", name: "Political Affairs Committee", status: "active", phase: "Now",
    purpose: "Senior leaders who decide strategy, alliances and big political calls. The Founder keeps a permanent seat here, whoever is President.",
    seats: ["Founder (permanent seat)", "President", "Vice-President", "General Secretary", "Treasurer", "Member x3"],
  },
  // Independent bodies: answer to the General Body, not the President
  {
    key: "ethics", kind: "independent", name: "Ethics and Discipline Committee", status: "active",
    purpose: "Hears complaints against any member or leader, including the President. Can suspend or expel.",
    seats: ["Chair (retired judge or senior lawyer)", "Member x2", "Outside citizen x2", "Reserve member x2"],
  },
  {
    key: "internal-election", kind: "independent", name: "Internal Election Authority", status: "active",
    purpose: "Runs elections inside the party at every level on a fixed calendar and publishes the results.",
    seats: ["Chief Election Officer", "Member x2"],
  },
  {
    key: "party-election-commission", kind: "independent", name: "Party Election Commission", status: "active",
    purpose: "The party's side of public elections: nominations, Forms A and B for candidates, expense accounts, filings and complaints to the Election Commission of India.",
    seats: ["Chair", "Legal member", "Member x2"],
  },
  {
    key: "finance-audit", kind: "independent", name: "Finance and Audit Committee", status: "active",
    purpose: "Checks the Treasurer's accounts every quarter and publishes the yearly audited statement.",
    seats: ["Chair (chartered accountant)", "Member x2"],
  },
  {
    key: "candidate-screening", kind: "independent", name: "Candidate Screening Committee", status: "planned", phase: "Per election",
    purpose: "Checks criminal record, assets and party work before any ticket, and makes a shortlist.",
    seats: ["Chair", "Member x4"],
  },
  {
    key: "appeals-tribunal", kind: "independent", name: "Appeals Tribunal", status: "active",
    purpose: "Hears appeals against the Ethics Committee and both election bodies.",
    seats: ["Presiding member", "Member x2"],
  },
  {
    key: "promise-tracker", kind: "independent", name: "Promise Tracker Commission", status: "suggested",
    purpose: "Tracks the party's promises and its elected representatives, and publishes a yearly report card.",
    seats: ["Chair", "Member x2"],
  },
  {
    key: "integrity-officer", kind: "independent", name: "Integrity Officer", status: "active",
    purpose: "A confidential channel to report corruption or misuse of party funds, with identity protected.",
    seats: ["Integrity Officer"],
  },
  // Departments
  { key: "central-office", kind: "department", name: "Central Office", status: "active", lead: "General Secretary", purpose: "Meetings, records, Election Commission paperwork, party constitution.", seats: deptSeats },
  { key: "finance", kind: "department", name: "Finance", status: "active", lead: "Treasurer", purpose: "Bank account, receipts, donor records, contribution reports.", seats: deptSeats },
  { key: "organisation", kind: "department", name: "Organisation and Membership", status: "active", lead: "Organisation Coordinators", purpose: "Builds committees at every level, enrols and verifies members.", seats: ["Head, Andhra Pradesh", "Head, Telangana", "Member x2"] },
  { key: "election-management", kind: "department", name: "Election Management", status: "active", lead: "General Secretary", purpose: "Voter lists, booth mapping, polling agents, war room in election season.", seats: deptSeats },
  { key: "it-team", kind: "department", name: "Social Media and Technology (IT) Team", status: "active", lead: "Social Media and Technology Lead", purpose: "Website, membership system, member data and the party's pages.", seats: deptSeats },
  { key: "research", kind: "department", name: "Research Team", status: "active", lead: "Farmers and Policy Lead", purpose: RESEARCH_PURPOSE, seats: ["Head", "Deputy head", "Quality Checker", "Library in-charge", "Requests in-charge", "Telugu papers writer", "Field Network in-charge", "Women's Voice in-charge", "Survey privacy in-charge"] },
  {
    key: "leaders-outreach", kind: "department", name: "Leaders Outreach Team", status: "active", lead: "Organisation Coordinators", added: "2026-12-24",
    purpose: "Finds and personally invites respected, capable people from every field to join. They join as members first; the leadership places them by their skills. No post is promised.",
    seats: ["Head", "Deputy head", "Outreach coordinator, Andhra Pradesh", "Outreach coordinator, Telangana", "Background check member", "Member x2"],
  },
  {
    key: "programmes", kind: "department", name: "Programmes and Events Team", status: "active", lead: "General Secretary", added: "2026-12-24",
    purpose: "Plans and runs meetings, public meetings, padayatras and programmes: venue, police permission, stage, sound, volunteers, safety and travel.",
    seats: ["Head", "Deputy head", "Venue and permissions", "Stage, sound and screens", "Volunteers and crowd safety", "Travel and hospitality", "Stage anchor x2"],
  },
  { key: "training", kind: "department", name: "Training Team", status: "active", lead: "Vice-President", purpose: TRAINING_PURPOSE, seats: ["Head", "Deputy head", "Course Calendar in-charge", "Training records in-charge", "Wing Trainers Link in-charge", "Women leaders' training in-charge", "New Posts in-charge", "Class feedback in-charge"] },
  // Frontal wings: functional
  { key: "wing-media", kind: "wing", group: "Functional", name: "Media and Communications Wing", status: "active", lead: "Media Head and Spokesperson", purpose: "Spokesperson panel, press statements, TV debates.", seats: ["President", "Chief Spokesperson", "Spokesperson x3"] },
  { key: "wing-social", kind: "wing", group: "Functional", name: "Social Media Wing", status: "active", lead: "Social Media and Technology Lead", purpose: "Volunteers who post and share in every district, and spread the Fact Check Wing's answers to fake news.", seats: wingSeats },
  { key: "wing-it", kind: "wing", group: "Functional", name: "IT Wing", status: "active", lead: "Social Media and Technology Lead", purpose: IT_PURPOSE, seats: ["President", "Vice-President", "General Secretary", "Volunteers in-charge", "Keys in-charge"] },
  {
    key: "wing-fact-check", kind: "wing", group: "Functional", name: "Fact Check Wing", status: "active", lead: "Media Head and Spokesperson", added: "2026-12-24",
    purpose: "Checks every party post, speech and figure before it goes out, and answers false news about the party with proof.",
    seats: ["President", "Chief fact-checker", "Fact-checker x3"],
  },
  { key: "wing-legal", kind: "wing", group: "Functional", name: "Legal Wing", status: "active", purpose: LEGAL_PURPOSE, seats: ["President", "Vice-President", "General Secretary", "Legal Fund in-charge"] },
  { key: "wing-grievance", kind: "wing", group: "Functional", name: "Public Grievance Wing", status: "active", lead: "Vice-President", purpose: "Runs the grievance portal and follows up on citizen complaints in the field.", seats: wingSeats },
  // Frontal wings: community
  { key: "wing-youth", kind: "wing", group: "Community", name: "Youth Wing", status: "active", lead: "Youth and Students Lead", purpose: YOUTH_PURPOSE, seats: ["President", "Vice-President", "General Secretary", "Village teams in-charge", "Town teams in-charge", "Women youth in-charge", "Students link in-charge"] },
  { key: "wing-students", kind: "wing", group: "Community", name: "Students Wing", status: "active", lead: "Youth and Students Lead", purpose: STUDENTS_PURPOSE, seats: ["President", "Vice-President", "General Secretary", "College teams in-charge", "Women students in-charge", "Former students in-charge"] },
  { key: "wing-women", kind: "wing", group: "Community", name: "Women's Wing", status: "active", lead: "Women's Wing Lead", purpose: WOMENS_PURPOSE, seats: ["President", "Vice-President", "General Secretary", "Women in other wings in-charge", "Village teams in-charge", "Town teams in-charge", "Booth women in-charge", "All communities in-charge", "Leader training in-charge", "Elected women in-charge"] },
  { key: "wing-farmers", kind: "wing", group: "Community", name: "Farmers' Wing (Rythu)", status: "active", lead: "Farmers and Policy Lead", purpose: FARMERS_PURPOSE, seats: ["President", "Vice-President", "General Secretary", "Village teams in-charge", "Women farmers in-charge"] },
  { key: "wing-workers", kind: "wing", group: "Community", name: "Workers' Wing", status: "active", purpose: WORKERS_PURPOSE, seats: ["President", "Vice-President", "General Secretary", "Women workers in-charge", "Young workers in-charge", "Leader training in-charge", "Village teams in-charge", "Town teams in-charge", "Work groups in-charge", "All communities in-charge", "Unions link", "Voters and booths in-charge"] },
  { key: "wing-social-justice", kind: "wing", group: "Community", name: "Social Justice Wing", status: "planned", phase: "Phase 2", purpose: "SC, ST, BC and minority communities.", seats: wingSeats },
  { key: "wing-professionals", kind: "wing", group: "Community", name: "Professionals' Wing", status: "active", purpose: PROFESSIONALS_PURPOSE, seats: ["President", "Vice-President", "General Secretary", "Members in-charge", "Village service in-charge", "Town circles in-charge", "Women professionals in-charge", "Retired experts in-charge", "Young professionals in-charge"] },
  // Founder, 25 Dec 2026: the Professionals and NRI Wing becomes two wings.
  { key: "wing-nri", kind: "wing", group: "Community", name: "NRI Wing", status: "planned", phase: "Phase 2", added: "2026-12-25", purpose: "Telugu people living abroad: support networks, help in trouble, expert advice and links back home.", seats: wingSeats },
  { key: "wing-seniors", kind: "wing", group: "Community", name: "Senior Citizens' Wing", status: "planned", phase: "Phase 3", purpose: "Pensioners and elders.", seats: wingSeats },
  { key: "wing-fishermen", kind: "wing", group: "Community", name: "Fishermen's Wing", status: "suggested", purpose: "Fishing families along the coast and lakes.", seats: wingSeats },
  { key: "wing-weavers", kind: "wing", group: "Community", name: "Weavers and Artisans Wing", status: "suggested", purpose: "Handloom weavers, potters and craft workers.", seats: wingSeats },
  { key: "wing-traders", kind: "wing", group: "Community", name: "Traders and Small Business Wing", status: "active", purpose: TRADERS_PURPOSE, seats: ["President", "Vice-President", "General Secretary", "Women in business in-charge", "Young traders in-charge", "Leader training in-charge", "Village teams in-charge", "Town teams in-charge", "Market groups in-charge", "All communities in-charge", "Associations link", "Voters and booths in-charge"] },
  { key: "wing-ex-servicemen", kind: "wing", group: "Community", name: "Ex-Servicemen's Wing", status: "suggested", purpose: "Retired soldiers and police.", seats: wingSeats },
  { key: "wing-divyang", kind: "wing", group: "Community", name: "Divyang Wing", status: "suggested", purpose: "People with disabilities and their families.", seats: wingSeats },
  { key: "wing-culture", kind: "wing", group: "Community", name: "Culture and Sports Wing", status: "suggested", purpose: "Artists, folk performers, sports clubs and youth groups.", seats: wingSeats },
];

/*
 * The social media teams (Founder's ask, 25 Dec 2026). They are shown on their own pages, not in the Party Chart.
 * The Social Media and Technology (IT) Team, a department, runs the main party's accounts with its teams.
 * The Social Media Wing runs the accounts from state to village.
 */
export const SOCIAL_WING = "wing-social";
export const IT_TEAM = "it-team";
/** What a team gets from the body it is in. */
export const teamOf = {
  "wing-legal": { kind: "wing", group: "Functional", under: "wing-legal", lead: "Legal Wing President" },
  "wing-it": { kind: "wing", group: "Functional", under: "wing-it", lead: "IT Wing President" },
  "wing-farmers": { kind: "wing", group: "Community", under: "wing-farmers", lead: "Farmers' Wing President" },
  "wing-students": { kind: "wing", group: "Community", under: "wing-students", lead: "Students Wing President" },
  "wing-youth": { kind: "wing", group: "Community", under: "wing-youth", lead: "Youth Wing President" },
  "wing-professionals": { kind: "wing", group: "Community", under: "wing-professionals", lead: "Professionals' Wing President" },
  "wing-women": { kind: "wing", group: "Community", under: "wing-women", lead: "Women's Wing President" },
  "wing-workers": { kind: "wing", group: "Community", under: "wing-workers", lead: "Workers' Wing President" },
  "wing-traders": { kind: "wing", group: "Community", under: "wing-traders", lead: "Traders and Small Business Wing President" },
  ethics: { kind: "independent", group: undefined, under: "ethics", lead: "Ethics Committee Chair" },
  research: { kind: "department", group: undefined, under: "research", lead: "Research Team Head" },
  training: { kind: "department", group: undefined, under: "training", lead: "Training Team Head" },
  [IT_TEAM]: { kind: "department", group: undefined, under: IT_TEAM, lead: "Social Media and Technology Lead" },
  [SOCIAL_WING]: { kind: "wing", group: "Functional", under: SOCIAL_WING, lead: "Social Media Wing President" },
} as const;
export const NRI_WING = "wing-nri";
export const LEGAL_WING = "wing-legal";
export const LEGAL_ZONES = "legal-zones";
/** The volunteers' wing. IT_TEAM above is the department. */
export const IT_WING = "wing-it";
export const IT_ZONES = "it-zones";
export const FARMERS_WING = "wing-farmers";
export const FARMERS_ZONES = "farmers-zones";
export const STUDENTS_WING = "wing-students";
export const STUDENTS_ZONES = "students-zones";
export const YOUTH_WING = "wing-youth";
export const YOUTH_ZONES = "youth-zones";
export const PROFESSIONALS_WING = "wing-professionals";
export const PROFESSIONALS_ZONES = "professionals-zones";
export const WOMENS_WING = "wing-women";
export const WOMENS_ZONES = "women-zones";
export const WORKERS_WING = "wing-workers";
export const WORKERS_ZONES = "workers-zones";
export const TRADERS_WING = "wing-traders";
export const TRADERS_ZONES = "traders-zones";
/** An independent body, not a wing: only the Founder adds or changes its people, at every level. */
export const ETHICS = "ethics";
export const ETHICS_ZONES = "ethics-zones";
/** Two departments with their own maps from the main team to the mandal. */
export const RESEARCH = "research";
export const RESEARCH_ZONES = "research-zones";
export const TRAINING = "training";
export const TRAINING_ZONES = "training-zones";
/** The page with the teams of the IT Team or of a wing that has its own map; undefined for every other committee. */
export const socialPage = (c: { key?: string; under?: string; unitId?: string }) =>
  c.under === NRI_WING || (!c.unitId && c.key === NRI_WING) ? { href: "/admin/nri-wing", name: "NRI Wing" }
  : c.under === IT_TEAM || (!c.unitId && c.key === IT_TEAM) ? { href: "/admin/it-team", name: "Social Media and Technology (IT) Team" }
  : c.under === LEGAL_WING || c.key === LEGAL_WING ? { href: "/admin/legal-wing/map", name: "Legal Wing" }
  : c.under === IT_WING || c.key === IT_WING ? { href: "/admin/it-wing", name: "IT Wing" }
  : c.under === FARMERS_WING || c.key === FARMERS_WING ? { href: "/admin/farmers-wing/map", name: "Farmers' Wing" }
  : c.under === STUDENTS_WING || c.key === STUDENTS_WING ? { href: "/admin/students-wing/map", name: "Students Wing" }
  : c.under === YOUTH_WING || c.key === YOUTH_WING ? { href: "/admin/youth-wing/map", name: "Youth Wing" }
  : c.under === PROFESSIONALS_WING || c.key === PROFESSIONALS_WING ? { href: "/admin/professionals-wing/map", name: "Professionals' Wing" }
  : c.under === WOMENS_WING || c.key === WOMENS_WING ? { href: "/admin/womens-wing/map", name: "Women's Wing" }
  : c.under === WORKERS_WING || c.key === WORKERS_WING ? { href: "/admin/workers-wing/map", name: "Workers' Wing" }
  : c.under === TRADERS_WING || c.key === TRADERS_WING ? { href: "/admin/traders-wing/map", name: "Traders and Small Business Wing" }
  : c.under === ETHICS || c.key === ETHICS ? { href: "/admin/ethics-committee", name: "Ethics and Discipline Committee" }
  : c.under === RESEARCH || c.key === RESEARCH ? { href: "/admin/research-team", name: "Research Team" }
  : c.under === TRAINING || c.key === TRAINING ? { href: "/admin/training-team", name: "Training Team" }
  : c.under === SOCIAL_WING || c.key === SOCIAL_WING ? { href: "/admin/social-media-wing/map", name: "Social Media Wing" }
  : undefined;
const socialTeam = (key: string, name: string, purpose: string, seats: string[], phase?: string, body: keyof typeof teamOf = IT_TEAM): CommitteeTemplate => ({
  key, ...teamOf[body], name, purpose, seats, phase, status: phase ? "planned" : "active", added: "2026-12-25",
});
export const socialTeams: CommitteeTemplate[] = [
  socialTeam("social-content", "Content and Scripts Team", "Keeps the daily posting calendar and writes every post, caption and video script in Telugu and English.",
    ["Head", "Content planner", "Telugu writer x2", "English writer"]),
  socialTeam("social-design", "Design Team", "Makes the posters, carousels, cards and video covers in the party's own design.",
    ["Head", "Graphic designer x2"]),
  socialTeam("social-video", "Video and Reels Team", "Films and edits reels and videos with the wing's on-screen presenters, and adds the captions.",
    ["Head", "Video editor x2", "Camera and sound"]),
  socialTeam("social-channels", "Channels and Publishing Team", "Runs the party's official pages: posts on time on each one and keeps the logins safe.",
    ["Head", "Instagram and Facebook manager", "YouTube manager", "X manager", "WhatsApp and Telegram manager", "Account security in-charge"]),
  socialTeam("social-replies", "Community and Replies Team", "Answers comments and messages, sends people who want to join to the Join page, and sends complaints to the Grievance desk.",
    ["Head", "Reply team member x3"]),
  socialTeam("social-listening", "Listening and Reports Team", "Watches what people say about the party, passes false news to the Fact Check Wing, and reports every week which posts worked.",
    ["Head", "Listening member x2", "Reports analyst"], "Phase 2"),
  socialTeam("social-network", "District Volunteers Team", "Finds, trains and guides the social media volunteers and in-charges in every district.",
    ["Head", "Volunteers coordinator, Andhra Pradesh", "Volunteers coordinator, Telangana", "Volunteer trainer"], "Phase 2", SOCIAL_WING),
];
partyCommittees.push(...socialTeams);

/*
 * The Legal Wing's teams (Founder's map, 26 Dec 2026), shown on the Legal Wing page, not in the Party Chart.
 * The jobs from state to mandal are in src/lib/legal-map.ts.
 */
const legalTeam = (key: string, name: string, purpose: string, seats: string[]): CommitteeTemplate => ({
  key, ...teamOf["wing-legal"], name, purpose, seats, status: "active", added: "2026-12-26",
});
export const legalTeams: CommitteeTemplate[] = [
  legalTeam("legal-advisers", "Advisers' Panel", "Retired judges or senior lawyers who guide the President on big cases.", ["Adviser x5"]),
  legalTeam("legal-election", "Election Law Team", "Checks every candidate's papers, and handles election complaints and cases.", ["Head", "Election Commission lawyer", "Nominations lawyer"]),
  legalTeam("legal-court", "Court Cases Team", "The party's cases in the High Courts and the Supreme Court.", ["Head", "Supreme Court lawyer, Delhi", "High Court coordinator"]),
  legalTeam("legal-papers", "Papers and Notices Team", "Party registration, agreements, replies to notices, and yearly accounts and election expense reports filed on time.", ["Head", "Registration lawyer", "Notices lawyer", "Accounts and filing lawyer"]),
  legalTeam("legal-emergency", "Emergency Help Team", "Arrests, false cases and attacks on members over party work.", ["Head", "Arrest and bail lawyer", "Member safety lawyer"]),
  legalTeam("legal-advice", "Advice and Training Team", "Advises leaders on speeches, permissions and rules, and trains the wing's lawyers.", ["Head", "Leaders' adviser", "Trainer"]),
  legalTeam("legal-cyber", "Cyber and Defamation Team", "Acts on fake videos and false news about the party's leaders.", ["Head", "Cyber crime lawyer", "Defamation lawyer"]),
  legalTeam(LEGAL_ZONES, "Zone Legal Heads", "Each guides the districts of one zone and checks their work.", legalZones.map((z) => zoneSeat(z.name))),
];
partyCommittees.push(...legalTeams);

/*
 * The IT Wing's teams (Founder's map, 26 Dec 2026), shown on the IT Wing page, not in the Party Chart.
 * The jobs from state to village are in src/lib/it-map.ts.
 */
const itWingTeam = (key: string, name: string, purpose: string, seats: string[]): CommitteeTemplate => ({
  key, ...teamOf["wing-it"], name, purpose, seats, status: "active", added: "2026-12-26",
});
export const itWingTeams: CommitteeTemplate[] = [
  itWingTeam("it-advisers", "IT Advisers' Panel", "Senior IT experts who guide the President on big decisions.", ["Adviser x3"]),
  itWingTeam("it-apps", "Apps and Website Team", "Helps the IT Team build and test the website, the join form and the control room.", ["Head", "App developer", "Tester"]),
  itWingTeam("it-data", "Member Data Team", "Keeps member lists correct and private.", ["Head", "Data checker", "Privacy in-charge"]),
  itWingTeam("it-cyber", "Cyber Safety Team", "Protects the party's accounts, leaders' phones and the website.", ["Head", "Account safety expert", "Quick response expert"]),
  itWingTeam("it-helpdesk", "Help Desk Team", "Phone help in Telugu for leaders and members.", ["Head", "Help desk manager", "Telugu guides writer"]),
  itWingTeam("it-training", "Digital Training Team", "Teaches every level to use the party's tools.", ["Head", "Trainer", "Lesson maker"]),
  itWingTeam("it-election", "Election Tech Team", "Booth team lists and polling day reports.", ["Head", "Booth data in-charge", "Polling day in-charge"]),
  itWingTeam("it-reports", "Reports and AI Team", "Shows leaders the numbers every week, and checks fake AI videos for the Fact Check Wing.", ["Head", "Reports maker", "AI expert"]),
  itWingTeam(IT_ZONES, "Zone IT Heads", "Each guides the districts of one zone and checks their work.", itZoneSeats),
];
partyCommittees.push(...itWingTeams);

/*
 * The Farmers' Wing's teams (Founder's map, 26 Dec 2026), shown on the Farmers' Wing page, not in the Party Chart.
 * The jobs from state to village are in src/lib/farmers-map.ts.
 */
const farmersTeam = (key: string, name: string, purpose: string, seats: string[]): CommitteeTemplate => ({
  key, ...teamOf["wing-farmers"], name, purpose, seats, status: "active", added: "2026-12-26",
});
export const farmersTeams: CommitteeTemplate[] = [
  farmersTeam("farmers-advisers", "Farmers' Advisers' Panel", "Experts in crops, water and farm loans who guide the President.", ["Adviser x3"]),
  farmersTeam("farmers-crops", "Crops and Seeds Team", "Good seeds, fertiliser on time and crop advice.", ["Head", "Crop expert", "Seeds in-charge"]),
  farmersTeam("farmers-water", "Water and Power Team", "Canals, tanks, borewells and farm power.", ["Head", "Canals and tanks in-charge", "Borewells and power in-charge"]),
  farmersTeam("farmers-markets", "Prices and Markets Team", "A fair price and quick payment for the crop.", ["Head", "Buying centres in-charge", "Market yards in-charge"]),
  farmersTeam("farmers-tenants", "Tenants and Farm Workers Team", "Tenant proof, fair wages and work safety.", ["Head", "Tenant farmers in-charge", "Farm workers in-charge"]),
  farmersTeam("farmers-loss", "Crop Loss and Loans Team", "Crop damage, insurance and bank loans.", ["Head", "Crop loss in-charge", "Bank loans in-charge"]),
  farmersTeam("farmers-dairy", "Dairy and Fruits Team", "Milk, animals, fruits and vegetables.", ["Head", "Dairy in-charge", "Fruits in-charge"]),
  farmersTeam("farmers-families", "Family Support Team", "Stands by farm families in deep trouble.", ["Head", "Family care in-charge", "Trained counsellor"]),
  farmersTeam("farmers-training", "Farm Training Team", "Farm lessons, weather and price alerts.", ["Head", "Farm trainer", "Alerts in-charge"]),
  farmersTeam(FARMERS_ZONES, "Zone Farmers Heads and Lead Crop Farmers", "Each head guides the districts of one zone. Three expert farmers in each zone share what works for its main crops.", farmersZoneSeats),
];
partyCommittees.push(...farmersTeams);

/*
 * The Students Wing's teams (Founder's map, 26 Dec 2026), shown on the Students Wing page, not in the Party Chart.
 * The jobs from state to college and village are in src/lib/students-map.ts.
 */
const studentsTeam = (key: string, name: string, purpose: string, seats: string[]): CommitteeTemplate => ({
  key, ...teamOf["wing-students"], name, purpose, seats, status: "active", added: "2026-12-26",
});
export const studentsTeams: CommitteeTemplate[] = [
  studentsTeam("students-advisers", "Students' Advisers' Panel", "A teacher, a lawyer and a counsellor who guide the President.", ["Adviser x3"]),
  studentsTeam("students-fees", "Fees and Scholarships Team", "Late fee money and scholarship forms.", ["Head", "Fee dues in-charge", "Scholarships in-charge"]),
  studentsTeam("students-hostels", "Hostels and Buses Team", "Food, water, rooms and bus passes.", ["Head", "Hostels in-charge", "Buses in-charge"]),
  studentsTeam("students-exams", "Exams and Admissions Team", "Results, rechecks and seats.", ["Head", "Exams in-charge", "Admissions in-charge"]),
  studentsTeam("students-careers", "Careers and Skills Team", "Internships, skills and exam coaching.", ["Head", "Internships in-charge", "Coaching in-charge"]),
  studentsTeam("students-safety", "Safety and Care Team", "Help with ragging, harassment and exam stress, kept private.", ["Head", "Safety in-charge", "Trained counsellor"]),
  studentsTeam("students-talent", "Sports, Arts and Debates Team", "Finds and shows student talent.", ["Head", "Sports in-charge", "Arts and debates in-charge"]),
  studentsTeam("students-training", "Leadership Training Team", "Trains the next leaders of the party.", ["Head", "Trainer", "Campus elections in-charge"]),
  studentsTeam("students-voters", "New Voters Team", "Helps every student aged 18 or above get on the voter list.", ["Head", "Voter forms in-charge", "Voter awareness in-charge"]),
  studentsTeam(STUDENTS_ZONES, "Zone Students Heads, University Coordinators and Course Leads", "Each head guides the districts of one zone. The University Coordinator links its universities, and three Course Leads speak for each kind of course.", studentsZoneSeats),
];
partyCommittees.push(...studentsTeams);

/*
 * The Youth Wing's teams (Founder's map, 26 Dec 2026), shown on the Youth Wing page, not in the Party Chart.
 * The jobs from state to village and ward are in src/lib/youth-map.ts.
 */
const youthTeam = (key: string, name: string, purpose: string, seats: string[]): CommitteeTemplate => ({
  key, ...teamOf["wing-youth"], name, purpose, seats, status: "active", added: "2026-12-26",
});
export const youthTeams: CommitteeTemplate[] = [
  youthTeam("youth-advisers", "Youth Advisers' Panel", "An employer, a banker and a sports coach who guide the President.", ["Adviser x3"]),
  youthTeam("youth-jobs", "Jobs Team", "Job news, resumes and job fairs.", ["Head", "Job news in-charge", "Job fairs in-charge"]),
  youthTeam("youth-skills", "Skills and Exams Team", "Skill courses and government job exams.", ["Head", "Skills in-charge", "Exam coaching in-charge"]),
  youthTeam("youth-business", "Own Business Team", "Loans, schemes and advice to start a business.", ["Head", "Loans in-charge", "Business guide"]),
  youthTeam("youth-workers", "Gig and Private Staff Team", "Delivery riders, drivers, shop and office staff.", ["Head", "Gig workers in-charge", "Private staff in-charge"]),
  youthTeam("youth-safe-jobs", "Safe Jobs Team", "Stops fake job agents and fake jobs abroad.", ["Head", "Fake jobs in-charge", "Jobs abroad in-charge"]),
  youthTeam("youth-sports", "Sports and No Drugs Team", "Village sports, away from drugs and betting.", ["Head", "Sports in-charge", "No drugs in-charge"]),
  youthTeam("youth-service", "Service and Emergency Team", "Blood donors, flood and cyclone help.", ["Head", "Blood donors in-charge", "Emergency in-charge"]),
  youthTeam("youth-leadership", "Leadership and Booth Team", "Trains leaders and booth volunteers.", ["Head", "Trainer", "Booth youth in-charge"]),
  youthTeam("youth-elections", "Local Elections Team", "Prepares young people for village and ward elections.", ["Head", "Candidates in-charge", "Local issues in-charge"]),
  youthTeam(YOUTH_ZONES, "Zone Youth Heads, Employer Links, Trainers and Woman Leaders", "Each head guides the districts of one zone. The Employer Link asks its companies for jobs, the Zone Trainer trains the district leaders, and the Zone Woman Leader guides the district women.", youthZoneSeats),
];
partyCommittees.push(...youthTeams);

/*
 * The Professionals' Wing's teams (Founder's map, 27 Dec 2026), shown on the Professionals' Wing page, not in the Party Chart.
 * The jobs from state to village and town circle are in src/lib/professionals-map.ts.
 */
const professionalsTeam = (key: string, name: string, purpose: string, seats: string[]): CommitteeTemplate => ({
  key, ...teamOf["wing-professionals"], name, purpose, seats, status: "active", added: "2026-12-27",
});
export const professionalsTeams: CommitteeTemplate[] = [
  professionalsTeam("professionals-advisers", "Professionals' Advisers' Panel", "Three senior experts who guide the President.", ["Adviser x3"]),
  professionalsTeam("professionals-health", "Doctors and Health Team", "Doctors, dentists, nurses and pharmacists.", ["Head", "Doctors in-charge", "Nurses in-charge"]),
  professionalsTeam("professionals-teachers", "Teachers Team", "Private school and college teachers.", ["Head", "Schools in-charge", "Lecturers in-charge"]),
  professionalsTeam("professionals-engineers", "Engineers Team", "Roads, water, power and safe buildings.", ["Head", "Engineers in-charge", "Architects in-charge"]),
  professionalsTeam("professionals-tech", "IT and Tech Staff Team", "Software and tech company staff. The party's own apps and data stay with the IT Wing.", ["Head", "IT staff in-charge", "New tech in-charge"]),
  professionalsTeam("professionals-lawyers", "Lawyers Team", "Explains rights in simple Telugu. Party cases stay with the Legal Wing.", ["Head", "Law classes in-charge", "Legal aid link"]),
  professionalsTeam("professionals-accounts", "Accounts and Money Team", "Tax, bank loans and insurance.", ["Head", "Tax in-charge", "Loans guide"]),
  professionalsTeam("professionals-farm", "Farm Experts Team", "Crop, soil and animal doctors.", ["Head", "Crops in-charge", "Animals in-charge"]),
  professionalsTeam("professionals-policy", "Ideas and Policy Team", "Expert notes for the party's policy, checked by the Research Team.", ["Head", "Policy notes in-charge", "Budget in-charge"]),
  professionalsTeam("professionals-service", "Service Days Team", "Free expert help in every mandal, once a month.", ["Head", "Camps in-charge", "Permission in-charge"]),
  professionalsTeam("professionals-emergency", "Emergency Experts Team", "Doctors and engineers who help in floods and cyclones.", ["Head", "Medical in-charge", "Repairs in-charge"]),
  professionalsTeam("professionals-voters", "Graduate and Teacher Voters Team", "Council (MLC) elections: explains to graduates and teachers how to register and vote.", ["Head", "Graduates in-charge", "Teachers in-charge"]),
  professionalsTeam(PROFESSIONALS_ZONES, "Zone Professionals Heads, Expert Links, Trainers and Council Elections in-charges", "Each head guides the districts of one zone. The Expert Link sends a specialist where one is needed, the trainer trains the district and mandal posts, and the Council Elections in-charge plans for the graduate and teacher seats.", professionalsZoneSeats),
];
partyCommittees.push(...professionalsTeams);

/*
 * The Women's Wing's teams (Founder's map, 27 Dec 2026), shown on the Women's Wing page, not in the Party Chart.
 * The jobs from state to village and ward are in src/lib/women-map.ts.
 */
const womensTeam = (key: string, name: string, purpose: string, seats: string[]): CommitteeTemplate => ({
  key, ...teamOf["wing-women"], name, purpose, seats, status: "active", added: "2026-12-27",
});
export const womensTeams: CommitteeTemplate[] = [
  womensTeam("women-advisers", "Women's Advisers' Panel", "Three women who guide the President: a lawyer, a doctor and a social worker.", ["Adviser x3"]),
  womensTeam("women-safety", "Safety and Dignity Team", "Private help when a woman is in trouble. Names are shared only if she agrees.", ["Head", "Safety in-charge", "Counselling link"]),
  womensTeam("women-rights", "Women's Rights and Law Team", "Explains rights in simple Telugu and links to free legal aid. Party cases stay with the Legal Wing.", ["Head", "Law classes in-charge", "Legal aid link"]),
  womensTeam("women-groups", "Self-Help Groups Team", "Loans, interest and cheating by lenders. It never collects money.", ["Head", "Group loans guide", "Savings guide"]),
  womensTeam("women-business", "Women's Business Team", "Small shops, tailoring, food and crafts.", ["Head", "Business guide", "Markets in-charge"]),
  womensTeam("women-work", "Working Women Team", "Fair pay and safe travel.", ["Head", "Workplaces in-charge", "Home workers in-charge"]),
  womensTeam("women-health", "Health and Mothers Team", "Check-ups, food and care for mothers.", ["Head", "Health camps in-charge", "Mothers in-charge"]),
  womensTeam("women-girls", "Girls' Education Team", "Keeps girls in school and college. For girls below 18, it speaks with the parents.", ["Head", "School return in-charge", "Parents link"]),
  womensTeam("women-single", "Single Women and Elders Team", "Widows, women living alone and older women.", ["Head", "Pensions link", "Support in-charge"]),
  womensTeam("women-home", "Home Needs Team", "Water, ration, gas, toilets and prices.", ["Head", "Water in-charge", "Ration in-charge"]),
  womensTeam("women-candidates", "Women Candidates Team", "Prepares women to contest and lead. The Candidate Screening Committee still decides who contests.", ["Head", "Training in-charge", "Reserved seats guide"]),
  womensTeam("women-voters", "Women Voters and Booths Team", "Women's names on the voter list, and two women in every booth team.", ["Head", "Voter list in-charge", "Booth training in-charge"]),
  womensTeam("women-stories", "Songs and Stories Team", "Songs, drama and true stories, told only with permission.", ["Head", "Culture in-charge", "Stories in-charge"]),
  womensTeam(WOMENS_ZONES, "Zone Women's Heads, Trainers, Counsellors, Candidates' Guides and Woman Lawyers", "Each head guides the districts of one zone. The trainer trains the district and mandal leaders, the counsellor helps in hard cases, the guide trains women who want to contest, and the lawyer explains rights.", womenZoneSeats),
];
partyCommittees.push(...womensTeams);

/*
 * The Workers' Wing's teams (Founder's map, 27 Dec 2026), shown on the Workers' Wing page, not in the Party Chart:
 * eight for kinds of work, then six that help every worker. The jobs from state to village and work group are in src/lib/workers-map.ts.
 */
const workersTeam = (key: string, name: string, purpose: string, seats: string[]): CommitteeTemplate => ({
  key, ...teamOf["wing-workers"], name, purpose, seats, status: "active", added: "2026-12-27",
});
export const workersTeams: CommitteeTemplate[] = [
  workersTeam("workers-advisers", "Workers' Advisers' Panel", "Three people who guide the President: a labour lawyer, a safety expert and a retired labour officer.", ["Adviser x3"]),
  workersTeam("workers-building", "Building Workers Team", "Masons, painters, electricians and helpers.", ["Head", "Worker cards in-charge", "Labour addas in-charge"]),
  workersTeam("workers-drivers", "Drivers Team", "Auto, taxi, lorry and private bus drivers.", ["Head", "Autos and taxis in-charge", "Lorries and buses in-charge"]),
  workersTeam("workers-gig", "Gig and Delivery Team", "Riders and drivers who work through apps: their pay, cards and accidents. The Youth Wing helps with jobs and skills.", ["Head", "Delivery riders in-charge", "App drivers in-charge"]),
  workersTeam("workers-loaders", "Loaders and Markets Team", "Hamalis, market yard and warehouse workers.", ["Head", "Market yards in-charge", "Warehouses in-charge"]),
  workersTeam("workers-factories", "Factories and Mines Team", "Private factory, contract, mine and quarry workers.", ["Head", "Factories in-charge", "Mines and quarries in-charge"]),
  workersTeam("workers-shops", "Homes, Shops and Hotels Team", "Home helpers, shop, hotel and security staff.", ["Head", "Home helpers in-charge", "Shops and hotels in-charge"]),
  workersTeam("workers-cleaning", "Cleaning Workers Team", "Sweepers, waste pickers and drain cleaners.", ["Head", "Safety kit in-charge", "Waste pickers in-charge"]),
  workersTeam("workers-village", "Village and Home Work Team", "Village job scheme, beedi and tailoring workers. Farm workers stay with the Farmers' Wing.", ["Head", "Village jobs in-charge", "Beedi and home work in-charge"]),
  workersTeam("workers-pay", "Pay and Rights Team", "Unpaid wages, low pay and sudden removal.", ["Head", "Unpaid wages in-charge", "Labour office link"]),
  workersTeam("workers-cards", "Cards and Benefits Team", "Government cards, pension, PF and ESI papers. The help is free, and the worker keeps every card.", ["Head", "Card camps in-charge", "PF and ESI guide"]),
  workersTeam("workers-safety", "Safety and Accidents Team", "Safe work, and help to the family after an accident.", ["Head", "Safe work in-charge", "Accident claims in-charge"]),
  workersTeam("workers-migrants", "Migrant Workers Team", "Workers who go to other places or come here.", ["Head", "Going away in-charge", "Coming here in-charge"]),
  workersTeam("workers-health", "Workers' Health and Family Team", "Health checks, and school help for workers' children.", ["Head", "Health checks in-charge", "Children's school link"]),
  workersTeam("workers-laws", "Laws and Demands Team", "Explains the new labour laws, and turns workers' problems into party demands.", ["Head", "Labour laws guide", "Demands in-charge"]),
  workersTeam(WORKERS_ZONES, "Zone Workers' Heads, Trainers, Labour Lawyers, Safety Guides and Women Leaders", "Each head guides the districts of one zone. The trainer trains the district and mandal leaders, the lawyer explains rights in hard cases, the safety guide teaches safe work, and the woman leader guides women workers.", workersZoneSeats),
];
partyCommittees.push(...workersTeams);

/*
 * The Traders and Small Business Wing's teams (Founder's map, 27 Dec 2026), shown on the Traders Wing page, not in the Party Chart:
 * eight for kinds of business, then seven that help every business. The jobs from state to village and market group are in src/lib/traders-map.ts.
 */
const tradersTeam = (key: string, name: string, purpose: string, seats: string[]): CommitteeTemplate => ({
  key, ...teamOf["wing-traders"], name, purpose, seats, status: "active", added: "2026-12-27",
});
export const tradersTeams: CommitteeTemplate[] = [
  tradersTeam("traders-advisers", "Traders' Advisers' Panel", "Three people who guide the President: an accountant, a retired banker and a senior trader.", ["Adviser x3"]),
  tradersTeam("traders-shops", "Shops Team", "Kirana, cloth, mobile, hardware and other shops.", ["Head", "Kirana shops in-charge", "Other shops in-charge"]),
  tradersTeam("traders-vendors", "Street Vendors Team", "Carts, footpath sellers and weekly markets.", ["Head", "Vending places in-charge", "Vendor loans in-charge"]),
  tradersTeam("traders-food", "Hotels and Food Team", "Tiffin centres, small hotels, bakeries and caterers.", ["Head", "Tiffin centres in-charge", "Food licence guide"]),
  tradersTeam("traders-medical", "Medical and Farm Shops Team", "Medical, seed, fertiliser and feed shops.", ["Head", "Medical shops in-charge", "Farm shops in-charge"]),
  tradersTeam("traders-markets", "Markets and Wholesale Team", "Market yard traders and wholesale dealers. Loaders stay with the Workers' Wing.", ["Head", "Market yards in-charge", "Wholesale in-charge"]),
  tradersTeam("traders-factories", "Small Factories Team", "Mills, food units, workshops and packing units.", ["Head", "Industrial areas in-charge", "Village units in-charge"]),
  tradersTeam("traders-services", "Repair and Services Team", "Garages, salons, tailors, printing and repair shops.", ["Head", "Repair shops in-charge", "Service shops in-charge"]),
  tradersTeam("traders-transport", "Transport and Building Team", "Small vehicle owners and building material shops. Drivers stay with the Workers' Wing.", ["Head", "Vehicle owners in-charge", "Building shops in-charge"]),
  tradersTeam("traders-licences", "Licences and Tax Team", "Trade, food and shop papers, and GST. We help people pay tax correctly, never to hide it.", ["Head", "Licences guide", "GST guide"]),
  tradersTeam("traders-loans", "Loans and Schemes Team", "Bank loans, free registration and pension. The bank or the office decides.", ["Head", "Bank link", "Schemes guide"]),
  tradersTeam("traders-payments", "Payments and Fraud Team", "Late payments, and money lost online.", ["Head", "Late payments guide", "Online fraud guide"]),
  tradersTeam("traders-safety", "Shop Safety and Loss Team", "Fire, flood and theft, and insurance papers.", ["Head", "Shop safety in-charge", "Insurance guide"]),
  tradersTeam("traders-online", "Online and Fair Trade Team", "Selling online, and fair rules for small shops.", ["Head", "Online selling guide", "Fair rules in-charge"]),
  tradersTeam("traders-buying", "Buying Together Team", "Small shops order together for a better price. Each shop pays the supplier itself; the party never touches the money.", ["Head", "Joint orders guide", "Local products in-charge"]),
  tradersTeam("traders-demands", "Budget and Demands Team", "What traders ask from the government.", ["Head", "Budget demands in-charge", "Government meetings link"]),
  tradersTeam(TRADERS_ZONES, "Zone Traders' Heads, Trainers, Tax Guides, Loan Guides and Women Leaders", "Each head guides the districts of one zone. The trainer trains the district and mandal leaders, the tax guide is an accountant for hard cases, the loan guide helps make a good loan file, and the woman leader guides women owners.", tradersZoneSeats),
];
partyCommittees.push(...tradersTeams);

/*
 * The Ethics and Discipline Committee's office (Founder's map, 31 Dec 2026), shown on the committee's own page, not in the Party Chart.
 * The office does the work but has no vote. The posts from state to constituency are in src/lib/ethics-map.ts.
 */
const ethicsTeam = (key: string, name: string, purpose: string, seats: string[]): CommitteeTemplate => ({
  key, ...teamOf.ethics, name, purpose, seats, status: "active", added: "2026-12-31",
});
export const ethicsTeams: CommitteeTemplate[] = [
  ethicsTeam("ethics-office", "Ethics Office", "Runs the office, dates and notices. The committee has its own lawyer, not from the Legal Wing.", ["Office Secretary", "Committee Lawyer"]),
  ethicsTeam("ethics-complaints", "Complaints Desk", "Gives every complaint a number and keeps it private.", ["Head", "Complaints in-charge, Andhra Pradesh", "Complaints in-charge, Telangana"]),
  ethicsTeam("ethics-facts", "Fact-Finding Team", "Collects proof from both sides. It never decides the case.", ["Head", "Money cases fact-finder", "Women's cases fact-finder", "Online proof expert"]),
  ethicsTeam("ethics-care", "Care and Safety Team", "Protects the person who complains, and the witnesses.", ["Head", "Witness safety in-charge", "Counselling link"]),
  ethicsTeam("ethics-rules", "Rules and Training Team", "Teaches the party's rules to every leader.", ["Head", "Trainer", "Records and reports in-charge"]),
  ethicsTeam("ethics-settlement", "Settlement Team", "Ends small quarrels by talking, before they grow. Never for money, violence, threats, harassment or hate speech.", ["Head", "Settlement guide, Andhra Pradesh", "Settlement guide, Telangana"]),
  ethicsTeam("ethics-elections", "Election Watch Team", "Acts fast on cash, liquor, threats and hate speech at election time.", ["Head", "Election watch in-charge, Andhra Pradesh", "Election watch in-charge, Telangana"]),
  ethicsTeam(ETHICS_ZONES, "Zone Fact-Finders and Rules Trainers", "Each zone has two Fact-Finders, one woman and one man, who are sent only to cases in other zones. The Rules Trainer trains the leaders of the zone and checks that the complaint posters are up.", ethicsZoneSeats),
];
partyCommittees.push(...ethicsTeams);

/*
 * The Research Team's teams (Founder's map, 31 Dec 2026), shown on the team's own page, not in the Party Chart.
 * Each subject has one researcher for each state. The posts from state to mandal are in src/lib/research-map.ts.
 */
const researchTeam = (key: string, name: string, purpose: string, seats: string[]): CommitteeTemplate => ({
  key, ...teamOf.research, name, purpose, seats, status: "active", added: "2026-12-31",
});
const subjectSeats = ["Head", "Researcher, Andhra Pradesh", "Researcher, Telangana"];
export const researchTeams: CommitteeTemplate[] = [
  researchTeam("research-advisers", "Research Advisers", "Senior people who guide the team and read its big papers.", ["Adviser (economist)", "Adviser (farm scientist)", "Adviser (doctor)", "Adviser (teacher)", "Adviser (retired officer)"]),
  researchTeam("research-farming", "Farming and Water", "Crop prices, crop loss, canals and tanks.", subjectSeats),
  researchTeam("research-jobs", "Jobs and Industry", "Vacant posts, factories and skills.", subjectSeats),
  researchTeam("research-education", "Education", "Schools, colleges, fees and results.", subjectSeats),
  researchTeam("research-health", "Health", "Hospitals, doctors and medicine costs.", subjectSeats),
  researchTeam("research-women", "Women and Welfare", "Pensions, rations and safety of women.", subjectSeats),
  researchTeam("research-roads", "Roads, Power and Towns", "Roads, bills, drains and drinking water.", subjectSeats),
  researchTeam("research-budget", "Budget and Debt", "Where the money comes from and goes.", subjectSeats),
  researchTeam("research-law", "Law and Clean Rule", "Police, courts, land and corruption.", subjectSeats),
  researchTeam("research-tribal", "Tribal and Backward Areas", "Places and people that others forget.", subjectSeats),
  researchTeam("research-weather", "Weather and Disasters", "Floods, cyclones, drought and heat.", subjectSeats),
  researchTeam("research-data", "Data Team", "Government numbers, made into simple tables and maps.", ["Head", "Tables and maps in-charge", "District numbers in-charge"]),
  researchTeam("research-survey", "Survey Team", "Asks people in a fair way, and keeps names out.", ["Head", "Survey questions in-charge", "Survey sample in-charge"]),
  researchTeam("research-records", "Records and RTI Team", "Gets papers the government has not shown.", ["Head", "RTI in-charge, Andhra Pradesh", "RTI in-charge, Telangana"]),
  researchTeam("research-manifesto", "Manifesto Team", "Turns facts into promises we can pay for.", ["Head", "Cost of promises in-charge", "People's ideas in-charge"]),
  researchTeam("research-elections", "Elections Study Team", "Old results, and what other parties promised. Public papers only.", ["Head", "Past results in-charge", "Other parties' promises in-charge"]),
  researchTeam("research-quick", "Quick Facts Desk", "Facts for press meets, speeches and TV debates.", ["Head", "Morning note in-charge", "Speech and debate in-charge"]),
  researchTeam("research-bills", "Assembly and Bills Team", "Reads each new bill and tells us who gains or loses.", ["Head", "Bills in-charge, Andhra Pradesh", "Bills in-charge, Telangana"]),
  researchTeam("research-young", "Young Researchers Team", "Students aged 18 and above learn research for 3 months.", ["Head", "Colleges in-charge", "Guides in-charge"]),
  researchTeam(RESEARCH_ZONES, "Zone Research Heads, Survey Trainers and Survey Checkers", "Each head guides the districts of one zone and studies its own problems. The trainer teaches people how to ask fairly. The checker goes back to 1 in every 10 homes.", researchZoneSeats),
];
partyCommittees.push(...researchTeams);

/*
 * The Training Team's teams (Founder's map, 31 Dec 2026), shown on the team's own page, not in the Party Chart.
 * The posts from state to mandal are in src/lib/training-map.ts.
 */
const trainingTeam = (key: string, name: string, purpose: string, seats: string[]): CommitteeTemplate => ({
  key, ...teamOf.training, name, purpose, seats, status: "active", added: "2026-12-31",
});
export const trainingTeams: CommitteeTemplate[] = [
  trainingTeam("training-advisers", "Training Advisers", "Senior people who guide the team and read its new lessons.", ["Adviser (retired teacher)", "Adviser (retired election officer)", "Adviser (lawyer)"]),
  trainingTeam("training-members", "New Members Team", "The first lesson: who we are and what we stand for.", ["Head", "First lesson in-charge", "Values and history guide"]),
  trainingTeam("training-booth", "Booth and Election Team", "Every booth team knows its work before voting day.", ["Head", "Booth work trainer", "Voter list trainer"]),
  trainingTeam("training-leaders", "Local Leaders Team", "Village to district leaders learn to run a team.", ["Head", "Team work trainer", "Meetings and accounts trainer"]),
  trainingTeam("training-candidates", "Candidates and Winners Team", "Prepares people for local bodies and the Assembly. The Candidate Screening Committee still decides who contests.", ["Head", "Local bodies trainer", "Assembly and budget trainer"]),
  trainingTeam("training-speakers", "Speakers Team", "Clear, polite and true words, on stage and on TV.", ["Head", "Public speaking trainer", "TV debate trainer"]),
  trainingTeam("training-lessons", "Lessons and Books Team", "Short lessons in simple Telugu and English.", ["Head", "Telugu lesson writer", "Pictures and slides maker"]),
  trainingTeam("training-video", "Video and Phone Lessons Team", "5-minute lessons that open on any phone.", ["Head", "Video lessons in-charge", "Online classes in-charge"]),
  trainingTeam("training-trainers", "Trainers and Tests Team", "Makes good trainers and checks what people learnt.", ["Head", "Trainers' trainer", "Tests in-charge"]),
  trainingTeam("training-future", "Future Leaders Team", "Finds hard workers and gives each one a guide. No post is promised.", ["Head", "Future leaders' guides in-charge", "Young leaders in-charge"]),
  trainingTeam("training-access", "Lessons for All Team", "Urdu lessons, and help for those who cannot read or see.", ["Head", "Urdu lesson writer", "Easy access in-charge"]),
  trainingTeam(TRAINING_ZONES, "Zone Training Heads and Trainers", "Each head guides the districts of one zone and finds a free or low-cost hall. The Trainers' Trainer teaches the trainers and watches them teach. The other two prepare the booth trainers and the women trainers.", trainingZoneSeats),
];
partyCommittees.push(...trainingTeams);

/*
 * The NRI Wing's teams and regions (Founder's plan, 25 Dec 2026). Shown on the NRI Wing page, not in the Party Chart.
 * Region Head → Country Committees → City Committees. A small country has a Country Contact seat on its region, and a small city a City Coordinator seat on its country.
 */
const nriPart = (key: string, name: string, purpose: string, seats: string[]): CommitteeTemplate => ({
  key, kind: "wing", group: "Community", under: NRI_WING, lead: "NRI Wing President", name, purpose, seats, status: "active", added: "2026-12-25",
});
export const nriTeams: CommitteeTemplate[] = [
  nriPart("nri-membership", "Membership Team", "Joins and checks new members living abroad.", ["Head", "Member x2"]),
  nriPart("nri-help", "Help Team", "Helps NRIs in trouble and their families back home.", ["Head", "Member x2"]),
  nriPart("nri-media", "Media and Events Team", "Online news, meetings and leaders' visits.", ["Head", "Member x2"]),
  nriPart("nri-money", "Money and Legal Team", "Keeps all money within the law: only from Indian citizens, only into the party's Indian bank account.", ["Head", "Member x2"]),
];
/** Seats of an NRI Wing country committee and city committee (Founder's plan, 25 Dec 2026). */
export const countrySeats = ["Country Convener", "Secretary", "Membership in-charge", "Help in-charge", "Media and Events in-charge"];
export const citySeats = ["City Coordinator", "Secretary", "Membership in-charge", "Help in-charge", "Events in-charge"];
/** A region or committee that may not appoint anyone now. The Gulf is on hold until a lawyer advises (Founder, 25 Dec 2026). */
export const ON_HOLD = "On hold";
export const NRI_GULF = "nri-gulf";
const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const nriCountryKey = (country: string) => `nri-country-${slug(country)}`;
export const nriCityKey = (city: string) => `nri-city-${slug(city)}`;
export const nriCountry = (country: string, region: string): CommitteeTemplate => ({
  ...nriPart(nriCountryKey(country), `${country} Committee`, `Leads the party's members and cities in ${country}.`, countrySeats), parent: region, lead: "Region Head",
});
export const nriCity = (city: string, country: string): CommitteeTemplate => ({
  ...nriPart(nriCityKey(city), `${city} City Committee`, `The party's members living in ${city}.`, citySeats), parent: country, lead: "Country Convener",
});
/** Countries with a committee from the start, and their cities with a committee. The Founder opened the Gulf on 25 Dec 2026 after being told of the legal risk. */
export const nriPlaces: Record<string, Record<string, string[]>> = {
  [NRI_GULF]: { UAE: ["Dubai", "Abu Dhabi", "Sharjah"], "Saudi Arabia": ["Riyadh", "Jeddah", "Dammam"], Qatar: ["Doha"], Kuwait: ["Kuwait City"], Oman: ["Muscat"], Bahrain: ["Manama"] },
  "nri-america": { USA: ["New Jersey", "New York", "Washington DC", "Atlanta", "Charlotte", "Chicago", "Detroit", "Dallas", "Houston", "Austin", "Phoenix", "Bay Area", "Los Angeles", "Seattle"], Canada: ["Toronto"] },
  "nri-europe": { "United Kingdom": ["London", "Manchester"], Ireland: ["Dublin"], Germany: ["Frankfurt", "Munich", "Berlin"], Netherlands: ["Amsterdam"], France: ["Paris"] },
  "nri-asia": { Australia: ["Sydney", "Melbourne", "Brisbane"], "New Zealand": ["Auckland"], Singapore: ["Singapore"], Malaysia: ["Kuala Lumpur"], "Hong Kong": ["Hong Kong"], Japan: ["Tokyo"] },
  "nri-africa": { "South Africa": ["Johannesburg", "Durban"], Kenya: ["Nairobi"], Nigeria: ["Lagos"], Mauritius: ["Port Louis"] },
};
export const nriRegions: CommitteeTemplate[] = [
  nriPart(NRI_GULF, "Gulf Region", "UAE, Saudi Arabia, Qatar, Kuwait, Oman and Bahrain. Take care: these countries ban political parties.", ["Region Head"]),
  nriPart("nri-america", "America Region", "United States and Canada.", ["Region Head"]),
  nriPart("nri-europe", "Europe Region", "United Kingdom, Ireland and the rest of Europe.", ["Region Head"]),
  nriPart("nri-asia", "Australia and Asia Region", "Australia, New Zealand, Singapore, Malaysia and the rest of Asia.", ["Region Head"]),
  nriPart("nri-africa", "Africa and Others Region", "South Africa, Kenya, Nigeria, Mauritius and other countries.", ["Region Head"]),
];
export const nriCountries: CommitteeTemplate[] = Object.entries(nriPlaces).flatMap(([region, countries]) =>
  Object.entries(countries).flatMap(([country, cities]) =>
    [nriCountry(country, region), ...cities.map((city) => nriCity(city, nriCountryKey(country)))].map((c) => (region === NRI_GULF ? { ...c, added: "2026-12-25b" } : c)),
  ),
);
partyCommittees.push(...nriTeams, ...nriRegions, ...nriCountries);

/** Who sits in the General Body. Delegates are counted here, not given seats in the chart. */
export const generalBodyMembers = [
  { who: "Ex-officio delegates", detail: "National Executive (Founding Committee for now), state committee office-bearers, district presidents, and the party's MPs and MLAs" },
  { who: "Elected delegates", detail: "One per assembly constituency, elected by the members there (294 across AP and Telangana)" },
  { who: "Wing delegates", detail: "The state president of every frontal wing" },
  { who: "Nominated delegates", detail: "Up to 10% more, named by the leadership to bring in women and groups who are not yet well represented" },
  { who: "Special invitees", detail: "Experts and observers who may speak but not vote" },
];

/** The committee every area unit gets, by level. */
export const areaSeats: Record<UnitType, string[]> = {
  state: [
    "State President", "Vice-President x2", "General Secretary x2", "Treasurer", "Organisation Secretary", "Media Secretary",
    "IT and Social Media Secretary", "Research and Training Secretary", "Youth Wing President", "Women's Wing President",
    "Farmers' Wing President", "Legal Wing President", "Grievance Wing President", "Executive member x4",
  ],
  district: [
    "District President", "Vice-President", "General Secretary", "Treasurer", "Organisation Secretary", "Media Secretary",
    "IT and Social Media Secretary", "Youth Wing President", "Women's Wing President", "Farmers' Wing President", "Executive member x4",
  ],
  constituency: [
    "Constituency In-charge", "General Secretary", "Treasurer", "Media and Social Media", "Youth Wing", "Women's Wing", "Farmers' Wing", "Member x4",
  ],
  mandal: ["Mandal President", "General Secretary", "Treasurer", "Youth Wing", "Women's Wing", "Member x4"],
  village: ["Village President", "Secretary", "Member x3"],
  booth: ["Booth President", "Booth volunteer x5"],
};

export const areaCommitteeName: Record<UnitType, string> = {
  state: "State Committee",
  district: "District Committee",
  constituency: "Constituency Committee",
  mandal: "Mandal Committee",
  village: "Village Committee",
  booth: "Booth Committee",
};

/** Wings that can also be formed under a state, district or constituency. */
export const localWingKeys = ["wing-youth", "wing-students", "wing-women", "wing-farmers", "wing-workers", "wing-traders", "wing-social", "wing-professionals", "wing-legal", "wing-it", "wing-grievance", "wing-media", "wing-fact-check"];

/** "Member x3" → ["Member", "Member", "Member"]. */
export function expandSeats(seats: string[]): string[] {
  return seats.flatMap((s) => {
    const m = s.match(/^(.*) x(\d+)$/);
    return m ? Array.from({ length: Number(m[2]) }, () => m[1]) : [s];
  });
}

/*
 * Spokespersons and on-screen presenters (Founder's ask, 24 Dec 2026).
 * Spokespersons speak for their wing or department on TV, in the press and at events, only on lines approved by the
 * Media Head. On-screen presenters front the party's videos, live streams and programmes. Presenters go only where a
 * wing or department makes regular video. These seats are added to new committees and, once, to existing ones.
 */
export const mediaSeats: Record<string, string[]> = {
  "wing-media": ["On-screen presenter x2"],
  "wing-social": ["On-screen presenter x2"],
  "wing-legal": ["Spokesperson (legal matters)"],
  "wing-it": ["Spokesperson"],
  "wing-grievance": ["Spokesperson"],
  "wing-youth": ["Spokesperson", "On-screen presenter"],
  "wing-students": ["Spokesperson", "On-screen presenter"],
  "wing-women": ["Spokesperson", "On-screen presenter"],
  "wing-farmers": ["Spokesperson", "On-screen presenter"],
  "wing-workers": ["Spokesperson", "On-screen presenter"],
  "wing-social-justice": ["Spokesperson"],
  "wing-professionals": ["Spokesperson", "On-screen presenter"],
  "wing-nri": ["Spokesperson"],
  "wing-seniors": ["Spokesperson"],
  "wing-fishermen": ["Spokesperson"],
  "wing-weavers": ["Spokesperson"],
  "wing-traders": ["Spokesperson", "On-screen presenter"],
  "wing-ex-servicemen": ["Spokesperson"],
  "wing-divyang": ["Spokesperson"],
  "wing-culture": ["Spokesperson", "On-screen presenter"],
  research: ["Spokesperson (policy)"],
  "election-management": ["Spokesperson (election matters)"],
  training: ["On-screen presenter (training videos)"],
  "wing-fact-check": ["Spokesperson (fact checks)", "On-screen presenter"],
};

/** Area committees that get their own spokespersons and presenters. */
export const areaMediaSeats: Partial<Record<UnitType, string[]>> = {
  state: ["Spokesperson x2", "On-screen presenter"],
  district: ["Spokesperson"],
};

for (const t of partyCommittees) if (mediaSeats[t.key]) t.seats = [...t.seats, ...mediaSeats[t.key]];
for (const [type, extra] of Object.entries(areaMediaSeats)) areaSeats[type as UnitType] = [...areaSeats[type as UnitType], ...extra!];

/** The media seats a committee should have: by its template key, or for an area committee by its unit's level. */
export function mediaSeatsFor(key: string | undefined, unitType?: UnitType): string[] {
  if (key === "area") return unitType ? expandSeats(areaMediaSeats[unitType] || []) : [];
  return expandSeats((key && mediaSeats[key]) || []);
}

/*
 * Seats added with the four teams of 24 Dec 2026 (Founder's ask). On-screen presenters stay in their own wings and
 * departments; the Media and Communications Wing is their home team, which picks, coaches and schedules them all.
 * Every state and district committee gets someone for leader outreach and for programmes. Added to new committees
 * and, once, to existing ones.
 */
export const teamSeats: Record<string, string[]> = {
  "wing-media": ["Presenters' coordinator", "Voice and camera coach"],
};
export const areaTeamSeats: Partial<Record<UnitType, string[]>> = {
  state: ["Leaders outreach in-charge", "Programmes in-charge"],
  district: ["Leaders outreach in-charge", "Programmes in-charge"],
};

for (const t of partyCommittees) if (teamSeats[t.key]) t.seats = [...t.seats, ...teamSeats[t.key]];
for (const [type, extra] of Object.entries(areaTeamSeats)) areaSeats[type as UnitType] = [...areaSeats[type as UnitType], ...extra!];

/** The 24 Dec 2026 team seats a committee should have, like mediaSeatsFor. */
export function teamSeatsFor(key: string | undefined, unitType?: UnitType): string[] {
  if (key === "area") return unitType ? expandSeats(areaTeamSeats[unitType] || []) : [];
  return expandSeats((key && teamSeats[key]) || []);
}
