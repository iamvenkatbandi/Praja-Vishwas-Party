import type { AdminUser } from "./types";

/** Who can do what in the control room. Shared so the browser hides what the server would refuse. */
export type Role = AdminUser["role"];

/** The parts of a staff account the browser may see. */
export type Me = Pick<AdminUser, "id" | "name" | "email" | "role" | "scopeState" | "scopeDistrict" | "scopeZone" | "scopeConstituency">;
type U = Pick<AdminUser, "role">;

export const roleLabels: Record<Role, string> = {
  founder: "Founder",
  state_coordinator: "State coordinator",
  district_coordinator: "District coordinator",
  verification_officer: "Verification officer",
  recruitment_panel: "Recruitment panel",
  fact_checker: "Fact checker",
  researcher: "Researcher",
  script_writer: "Script writer",
  training_team: "Training Team (courses)",
  legal_head: "Legal head",
  lawyer: "Lawyer",
  legal_helpline: "Legal helpline",
  legal_fund: "Legal Fund in-charge",
  main_social_lead: "IT Team lead (main posts)",
  main_social_team: "IT Team member (main posts)",
  social_lead: "Social media lead",
  social_team: "Social media team member",
  social_district: "Social media district coordinator",
  social_place: "Social media constituency lead",
  farmers_president: "Farmers' Wing President",
  farmers_state: "State Farmers Head",
  farmers_helpline: "Farmer helpline in-charge",
  farmers_district: "District Farmers Head",
  farmers_place: "Farmers Coordinator (constituency)",
  farmers_family: "Family support in-charge",
  students_president: "Students Wing President",
  students_state: "State Students Head",
  students_helpline: "Student helpline in-charge",
  students_district: "District Students Head",
  students_place: "Students Coordinator (constituency)",
  students_care: "Student safety and care in-charge",
  youth_president: "Youth Wing President",
  youth_state: "State Youth Head",
  youth_helpline: "Youth helpline in-charge",
  youth_district: "District Youth Head",
  youth_place: "Youth Coordinator (constituency)",
  youth_care: "Youth private help in-charge",
  professionals_president: "Professionals' Wing President",
  professionals_state: "State Professionals Head",
  professionals_helpline: "Expert help desk in-charge",
  professionals_district: "District Professionals Head",
  professionals_place: "Professionals Coordinator (constituency)",
  women_president: "Women's Wing President",
  women_state: "State Women's Head",
  women_helpline: "Women's Wing help desk in-charge",
  women_district: "District Women's Head",
  women_place: "Women's Coordinator (constituency)",
  women_safety: "Safety in-charge (private help)",
  workers_president: "Workers' Wing President",
  workers_state: "State Workers' Head",
  workers_helpline: "Workers' help desk in-charge",
  workers_district: "District Workers' Head",
  workers_place: "Workers' Coordinator (constituency)",
  traders_president: "Traders' Wing President",
  traders_state: "State Traders' Head",
  traders_helpline: "Traders' help desk in-charge",
  traders_district: "District Traders' Head",
  traders_place: "Traders' Coordinator (constituency)",
};

/** The Legal Wing's own logins. */
const legalRoles: Role[] = ["legal_head", "lawyer", "legal_helpline"];
/** The logins of the Social Media Wing, and of the IT Team for the main party's posts. */
export const socialRoles: Role[] = ["main_social_lead", "main_social_team", "social_lead", "social_team", "social_district", "social_place"];
/** The logins of the Farmers' Wing. Mandal and village leaders have none. */
export const farmersRoles: Role[] = ["farmers_president", "farmers_state", "farmers_helpline", "farmers_district", "farmers_place", "farmers_family"];
/** The logins of the Students Wing. College, mandal and village leaders have none. */
export const studentsRoles: Role[] = ["students_president", "students_state", "students_helpline", "students_district", "students_place", "students_care"];
/** The logins of the Youth Wing. Mandal, village, ward and booth leaders have none. */
export const youthRoles: Role[] = ["youth_president", "youth_state", "youth_helpline", "youth_district", "youth_place", "youth_care"];
/** The logins of the Professionals' Wing. Mandal leaders, circles, experts and village contacts have none. */
export const professionalsRoles: Role[] = ["professionals_president", "professionals_state", "professionals_helpline", "professionals_district", "professionals_place"];
/** The logins of the Women's Wing. Mandal, village, ward and booth leaders have none. */
export const womenRoles: Role[] = ["women_president", "women_state", "women_helpline", "women_district", "women_place", "women_safety"];
/** The logins of the Workers' Wing. Mandal, village, ward and work group leaders have none. */
export const workersRoles: Role[] = ["workers_president", "workers_state", "workers_helpline", "workers_district", "workers_place"];
/** The logins of the Traders' Wing. Mandal, village, ward and market group leaders have none. */
export const tradersRoles: Role[] = ["traders_president", "traders_state", "traders_helpline", "traders_district", "traders_place"];
/** The page that opens after signing in. */
export const homeOf = (role: Role) => (socialRoles.includes(role) ? "/admin/social-media-wing" : farmersRoles.includes(role) ? "/admin/farmers-wing" : studentsRoles.includes(role) ? "/admin/students-wing" : youthRoles.includes(role) ? "/admin/youth-wing" : professionalsRoles.includes(role) ? "/admin/professionals-wing" : womenRoles.includes(role) ? "/admin/womens-wing" : workersRoles.includes(role) ? "/admin/workers-wing" : tradersRoles.includes(role) ? "/admin/traders-wing" : role === "training_team" ? "/admin/courses" : "/admin");
/** Roles for one kind of desk work. They never see members, the party chart or complaints. */
const deskOnly: Role[] = ["recruitment_panel", "fact_checker", "researcher", "script_writer", "training_team", ...legalRoles, "legal_fund", ...socialRoles, ...farmersRoles, ...studentsRoles, ...youthRoles, ...professionalsRoles, ...womenRoles, ...workersRoles, ...tradersRoles];
const leaders: Role[] = ["founder", "state_coordinator"];

export const can = {
  seeMembers: (u: U) => !deskOnly.includes(u.role),
  verify: (u: U) => ["founder", "state_coordinator", "district_coordinator", "verification_officer"].includes(u.role),
  seeApplicants: (u: U) => ["founder", "state_coordinator", "recruitment_panel"].includes(u.role),
  export: (u: U) => u.role === "founder",
  manageTeam: (u: U) => u.role === "founder",
  seeAudit: (u: U) => u.role === "founder",
  seeMessages: (u: U) => ["founder", "state_coordinator"].includes(u.role),
  fullContact: (u: U) => ["founder", "state_coordinator", "district_coordinator"].includes(u.role),
  // Phase 2
  seeOrg: (u: U) => !deskOnly.includes(u.role),
  editOrg: (u: U) => ["founder", "state_coordinator", "district_coordinator"].includes(u.role),
  /** Party-wide committees in the chart (leadership, independent bodies, departments, wings). */
  editChart: (u: U) => u.role === "founder",
  manageEvents: (u: U) => ["founder", "state_coordinator", "district_coordinator"].includes(u.role),
  manageVolunteers: (u: U) => ["founder", "state_coordinator", "district_coordinator"].includes(u.role),
  /** Find people by skill, from the skills and experience forms of their area. */
  seeSkills: (u: U) => ["founder", "state_coordinator", "district_coordinator"].includes(u.role),
  /** See how active the people of their area are, confirm reported work and record work. */
  seeActivity: (u: U) => ["founder", "state_coordinator", "district_coordinator"].includes(u.role),
  /** Change what is expected of each post, see the control-room team's work and link staff to their member record. */
  manageActivity: (u: U) => u.role === "founder",
  deleteSkills: (u: U) => u.role === "founder",
  grievances: (u: U) => ["founder", "state_coordinator", "district_coordinator", "verification_officer"].includes(u.role),
  /** Mark a member as a founding member. */
  manageForms: (u: U) => u.role === "founder",
  editContent: (u: U) => ["founder", "state_coordinator"].includes(u.role),
  /** Write fact checks and make their pictures. */
  factCheck: (u: U) => ["founder", "state_coordinator", "fact_checker"].includes(u.role),
  /** Approve a fact check for the website, and change or remove a published one. */
  approveFacts: (u: U) => ["founder", "state_coordinator"].includes(u.role),
  /** Write research and send it for approval. */
  doResearch: (u: U) => leaders.includes(u.role) || u.role === "researcher",
  /** Read approved research and ask the Research Team for more. */
  seeResearch: (u: U) => leaders.includes(u.role) || ["researcher", "script_writer"].includes(u.role),
  /** Write scripts and send them for approval. */
  writeScripts: (u: U) => leaders.includes(u.role) || u.role === "script_writer",
  /** Approve research and scripts, and change them after that. */
  approveScripts: (u: U) => leaders.includes(u.role),
  /** Write courses, send their videos and see who is learning. Nobody can give a certificate by hand. */
  courses: (u: U) => u.role === "founder" || u.role === "training_team",
  /** Open a course to members, show it as coming soon, or close it. */
  openCourses: (u: U) => u.role === "founder",
  /** Delete a presentation somebody else made. Everybody in the control room may open, change and save them. */
  deletePresentations: (u: U) => leaders.includes(u.role),
  /** Delete a slide from the Presentation Maker, for everybody. */
  deleteSlides: (u: U) => leaders.includes(u.role),
  /** Open the Legal Wing's work page. Which cases a person sees there is decided case by case, in src/lib/legal.ts. */
  legal: (u: U) => u.role === "founder" || legalRoles.includes(u.role),
  /** Write down a new help call. */
  addLegal: (u: U) => ["founder", "legal_head", "legal_helpline"].includes(u.role),
  /** Open the list of case costs. Of the legal heads, only those of the whole wing: see legalFund in src/lib/legal.ts. */
  legalCosts: (u: U) => ["founder", "legal_head", "legal_fund"].includes(u.role),
  /** See only how many cases there are in their area: no names and no details. */
  legalNumbers: (u: U) => ["state_coordinator", "district_coordinator"].includes(u.role),
  /** Open the Social Media Wing's work page. Which posts and places a person sees there is decided in src/lib/social.ts. */
  social: (u: U) => u.role === "founder" || socialRoles.includes(u.role),
  /** Open the Farmers' Wing's work page. Which records a person sees there is decided one by one, in src/lib/farmers.ts. */
  farmers: (u: U) => u.role === "founder" || farmersRoles.includes(u.role),
  /** Write down a new call to the Farmers' Wing. */
  addFarmers: (u: U) => u.role === "founder" || farmersRoles.includes(u.role),
  /** See only how much work there is in their area: no names and no details. */
  farmersNumbers: (u: U) => ["state_coordinator", "district_coordinator"].includes(u.role),
  /** Open the Students Wing's work page. Which records a person sees there is decided one by one, in src/lib/students.ts. */
  students: (u: U) => u.role === "founder" || studentsRoles.includes(u.role),
  /** See only how much work there is in their area: no names and no details. */
  studentsNumbers: (u: U) => ["state_coordinator", "district_coordinator"].includes(u.role),
  /** Open the Youth Wing's work page. Which records a person sees there is decided one by one, in src/lib/youth.ts. */
  youth: (u: U) => u.role === "founder" || youthRoles.includes(u.role),
  /** See only how much work there is in their area: no names and no details. */
  youthNumbers: (u: U) => ["state_coordinator", "district_coordinator"].includes(u.role),
  /** Open the Professionals' Wing's work page. Which records a person sees there is decided one by one, in src/lib/professionals.ts. */
  professionals: (u: U) => u.role === "founder" || professionalsRoles.includes(u.role),
  /** See only how much work there is in their area: no names and no details. */
  professionalsNumbers: (u: U) => ["state_coordinator", "district_coordinator"].includes(u.role),
  /** Open the Women's Wing's work page. Which records a person sees there is decided one by one, in src/lib/women.ts. */
  women: (u: U) => u.role === "founder" || womenRoles.includes(u.role),
  /** See only how much work there is in their area: no names and no details. */
  womenNumbers: (u: U) => ["state_coordinator", "district_coordinator"].includes(u.role),
  /** Open the Workers' Wing's work page. Which records a person sees there is decided one by one, in src/lib/workers.ts. */
  workers: (u: U) => u.role === "founder" || workersRoles.includes(u.role),
  /** See only how many problems there are in their area: no names and no details. */
  workersNumbers: (u: U) => ["state_coordinator", "district_coordinator"].includes(u.role),
  /** Open the Traders' Wing's work page. Which records a person sees there is decided one by one, in src/lib/traders.ts. */
  traders: (u: U) => u.role === "founder" || tradersRoles.includes(u.role),
  /** See only how many problems there are in their area: no names and no details. */
  tradersNumbers: (u: U) => ["state_coordinator", "district_coordinator"].includes(u.role),
  teamRoom: () => true,
  /** Membership card preview and download: anyone who can see members. */
  memberCards: (u: U) => !deskOnly.includes(u.role),
  /** Write, keep and download letters on the party letterhead. */
  letters: (u: U) => ["founder", "state_coordinator"].includes(u.role),
  /** Write scripts and make videos in the Video studio. */
  makeVideos: (u: U) => u.role === "founder",
  /** Delete a stored letter, and change the contact lines at the foot of the letterhead. */
  manageLetters: (u: U) => u.role === "founder",
};

export function inScope(u: Pick<AdminUser, "role" | "scopeState" | "scopeDistrict">, rec: { state: string; district?: string }) {
  if (u.role === "founder" || u.role === "recruitment_panel") return true;
  if (u.scopeState && rec.state !== u.scopeState) return false;
  if (u.scopeDistrict && rec.district !== u.scopeDistrict) return false;
  return true;
}
