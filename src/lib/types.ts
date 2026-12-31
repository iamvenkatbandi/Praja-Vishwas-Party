/* Record shapes shared by the server and the browser. */
import type { WorkKind } from "@/content/work";
import type { Media, ReleaseKind, Verdict } from "@/content/factcheck";
import type { FindingKind, OccasionKey, ResearchArea, ScriptLang, SpeakerKind } from "@/content/scripts";

export type MemberKind = "member" | "founder" | "volunteer";
export type VerifyStatus = "pending" | "verified" | "needs_info" | "rejected";
export type FounderStage = "registered" | "affidavit_sent" | "affidavit_received" | "notarised" | "accepted";

/** The checks a person goes through before they are a verified member. */
export type CheckStep = "mobile" | "details" | "voterId" | "duplicate";
export interface MemberCheck {
  result: "passed" | "failed";
  by: string;
  at: string;
  note?: string;
  /** Duplicate check: records (ids) already looked at and found to be a different person. */
  cleared?: string[];
}
/** One line of a member's verification history. */
export interface VerifyEvent {
  at: string;
  by: string;
  text: string;
  note?: string;
}

/** A member's photo. The picture itself is kept apart, see server/photos.ts. */
export interface MemberPhoto {
  id: string;
  at: string;
  /** Who accepted or added it. */
  by?: string;
}

export interface Member {
  id: string;
  memberNo: string;
  kind: MemberKind[];
  name: string;
  mobile: string;
  /** true = confirmed by SMS code or by a coordinator; false/missing = not confirmed yet. */
  mobileVerified?: boolean;
  email?: string;
  dob?: string;
  gender?: string;
  state: string;
  district: string;
  constituency?: string;
  village?: string;
  epic?: string;
  language: string;
  occupation?: string;
  skills?: string[];
  hours?: string;
  referredBy?: string;
  referralCode: string;
  consent: { membership: string; updates: string | null; publicListing: string | null; photo?: string | null };
  /** The photo the team has checked, used on the membership card. */
  photo?: MemberPhoto;
  /** A photo sent from the website that waits for a check. */
  photoNew?: MemberPhoto;
  status: VerifyStatus;
  statusNote?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  /** Result of each verification check. Missing = not done yet. */
  checks?: Partial<Record<CheckStep, MemberCheck>>;
  /** Everything done to verify this member, newest first. Missing = decided before the step-by-step process. */
  verifyLog?: VerifyEvent[];
  /** What was asked for (needs_info) or why it was refused (rejected): codes from src/lib/verification.ts. */
  statusReasons?: string[];
  /** The words sent to the member with a request for information. */
  statusAsk?: string;
  /** When the team told the member about the present status, and who did. */
  toldAt?: string;
  toldBy?: string;
  founderStage?: FounderStage;
  unitId?: string; // booth or other organisation unit the member works in
  tags: string[];
  notes: { at: string; by: string; text: string }[];
  source?: string;
  createdAt: string;
  updatedAt: string;
}

export type AppStage = "applied" | "eligibility" | "panel" | "interview" | "background" | "approval" | "onboarded" | "talent_pool" | "rejected";

export interface Application {
  id: string;
  appNo: string;
  role: string;
  name: string;
  mobile: string;
  mobileVerified?: boolean;
  email?: string;
  state: string;
  district: string;
  epic?: string;
  occupation?: string;
  experience?: string;
  statement: string;
  profileUrl?: string;
  videoUrl?: string;
  declarations: { cases: boolean; party: boolean; truth: boolean };
  stage: AppStage;
  scores: { by: string; at: string; commitment: number; experience: number; communication: number; integrity: number; network: number; comment?: string }[];
  notes: { at: string; by: string; text: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  name: string;
  mobile?: string;
  email?: string;
  topic: string;
  body: string;
  status: "new" | "replied" | "closed";
  createdAt: string;
}

export interface Otp {
  mobile: string;
  hash: string;
  expiresAt: number;
  attempts: number;
  verifiedToken?: string;
}

export interface AuditEntry {
  at: string;
  actor: string;
  action: string;
  target?: string;
  detail?: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: "founder" | "state_coordinator" | "district_coordinator" | "verification_officer" | "recruitment_panel" | "fact_checker" | "researcher" | "script_writer" | "training_team" | "legal_head" | "lawyer" | "legal_helpline" | "legal_fund"
    | "main_social_lead" | "main_social_team" | "social_lead" | "social_team" | "social_district" | "social_place"
    | "farmers_president" | "farmers_state" | "farmers_helpline" | "farmers_district" | "farmers_place" | "farmers_family"
    | "students_president" | "students_state" | "students_helpline" | "students_district" | "students_place" | "students_care"
    | "youth_president" | "youth_state" | "youth_helpline" | "youth_district" | "youth_place" | "youth_care"
    | "professionals_president" | "professionals_state" | "professionals_helpline" | "professionals_district" | "professionals_place"
    | "women_president" | "women_state" | "women_helpline" | "women_district" | "women_place" | "women_safety"
    | "workers_president" | "workers_state" | "workers_helpline" | "workers_district" | "workers_place"
    | "traders_president" | "traders_state" | "traders_helpline" | "traders_district" | "traders_place";
  scopeState?: string;
  /** Legal heads only: a zone of the Legal Wing (its name in src/lib/legal-map.ts). */
  scopeZone?: string;
  scopeDistrict?: string;
  /** Social media constituency leads, and the constituency coordinators of the Farmers', Students, Youth, Professionals', Women's, Workers' and Traders' Wings only: the constituency they work in. */
  scopeConstituency?: string;
  /** The number to call this person on, shown to their own wing. */
  mobile?: string;
  passwordHash: string;
  active: boolean;
  /** This person's own member record, so their control-room work counts as party work. Set by the founder. */
  memberId?: string;
}

/* ---------- Phase 2 ---------- */
export type UnitType = "state" | "district" | "constituency" | "mandal" | "village" | "booth";
export const unitTypes: UnitType[] = ["state", "district", "constituency", "mandal", "village", "booth"];

/** One node of the party organisation: state > district > constituency > mandal/ward > village > booth. */
export interface OrgUnit {
  id: string;
  type: UnitType;
  name: string;
  parentId: string | null;
  state: string;
  district?: string;
  code?: string; // booth number, constituency number, etc.
  inchargeMemberId?: string;
  inchargeName?: string;
  inchargeMobile?: string;
  inchargeSince?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/** A committee in the party chart: a body at the top of the party, or the committee of one area unit. */
export type CommitteeKind = "general" | "leadership" | "independent" | "department" | "wing" | "area";
/** active = formed or being formed now; planned = a later phase; suggested = an idea, not yet agreed. */
export type CommitteeStatus = "active" | "planned" | "suggested";

export interface CommitteeSeat {
  id: string;
  title: string;
  memberId?: string; // a registered member
  memberNo?: string;
  name?: string; // shown name (member's name, or a person who is not a member yet)
  since?: string; // when this person was put in the seat; missing on seats filled before this was kept
  letterId?: string; // appointment letter made when this person was put in the seat
}

export interface Committee {
  id: string;
  kind: CommitteeKind;
  key?: string; // template key from src/lib/org-plan.ts, so the chart is seeded only once
  name: string;
  purpose?: string;
  group?: string; // wings: "Functional" or "Community"
  under?: string; // a team inside a wing: the key of that wing (see socialTeams in src/lib/org-plan.ts)
  parent?: string; // NRI Wing: the key of the region (for a country) or the country (for a city) above it
  unitId?: string; // area unit this committee belongs to; empty = party-wide
  state?: string; // copied from the unit, for scope checks
  district?: string;
  status: CommitteeStatus;
  phase?: string;
  lead?: string; // core-team role that leads it
  seats: CommitteeSeat[];
  order: number;
  createdAt: string;
  updatedAt: string;
}

export type Bilingual = { te: string; en: string };

export interface PartyEvent {
  id: string;
  title: Bilingual;
  body: Bilingual;
  startsAt: string; // ISO
  venue: string;
  state: string;
  district?: string;
  unitId?: string;
  volunteersNeeded: number;
  status: "draft" | "published" | "cancelled";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface VolunteerTask {
  id: string;
  title: string;
  eventId?: string;
  memberId: string;
  memberName: string;
  memberMobile: string;
  state: string;
  district: string;
  due?: string;
  status: "assigned" | "accepted" | "done" | "dropped";
  note?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type GrievanceStatus = "new" | "in_review" | "forwarded" | "resolved" | "closed";
export interface Grievance {
  id: string;
  ticketNo: string; // GRV-000001
  name: string;
  mobile: string;
  mobileVerified?: boolean;
  state: string;
  district: string;
  mandal?: string;
  village?: string;
  category: string;
  description: string;
  language: string;
  status: GrievanceStatus;
  publicUpdate?: string;
  assignedTo?: string;
  passedTo?: string; // the number a wing gave it (FW-00001, ST-00001), when the Grievance desk passed it on
  passedWing?: string; // the name of the wing that has it now: a wing can pass it to another wing with the same number
  notes: { at: string; by: string; text: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface Post {
  id: string;
  slug: string;
  tag: Bilingual;
  title: Bilingual;
  excerpt: Bilingual;
  body: Bilingual; // paragraphs separated by blank lines
  date: string; // YYYY-MM-DD
  status: "draft" | "published";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

/** Site text the founder can change without a developer. Empty = use the built-in text. */
export interface SiteSettings {
  noticeTe?: string;
  noticeEn?: string;
  founderQuoteTe?: string;
  founderQuoteEn?: string;
  /** Built-in launch posts (slugs) that the team deleted in the control room. */
  hiddenPosts?: string[];
  /** Slides (ids in src/content/slides.ts) deleted from the Presentation Maker for the whole team. */
  deletedSlides?: string[];
  /** Party chart committees already added from src/lib/org-plan.ts, so a removed one is not added back. */
  chartKeys?: string[];
  /** One-time changes already made to the live chart (see admin.orgchart). */
  chartFixes?: string[];
  /** Contact lines printed at the foot of every letterhead. Empty = not printed. */
  letterhead?: LetterheadDetails;
  /** Founder's rule: nobody is verified without a voter ID checked on the electoral roll. */
  voterIdRequired?: boolean;
  /** Boxes of the Join and Volunteer forms that the Founder made optional (keys of src/lib/join-boxes.ts). */
  joinOptional?: string[];
  /** Order of the boxes on those forms, where the Founder changed it (joinFields in src/lib/join-boxes.ts). */
  joinOrder?: string[];
  /** Days of work in 30 days expected of each kind of post, where the Founder changed it (keys of src/lib/duties.ts). */
  workDays?: Record<string, number>;
  /** When party work began to be recorded. Nobody is called quiet for the time before it. */
  workSince?: string;
}

export interface LetterheadDetails {
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
}

/** A letter written on the party letterhead in the control room. The PDF is drawn again from this text on each download. */
/** A table on an appointment order: one row per person appointed. Column width is a share (1 narrow to 4 extra wide). */
export interface LetterTable {
  serial: boolean; // add an "S.No." column numbered 1, 2, 3…
  columns: { label: string; width: number }[];
  rows: string[][];
}

/** Telugu text of a letter. Table cells are shared; only the column names have their own Telugu. */
/** A letterhead's own header lines, in English and Telugu, for a wing, department or appointed person. */
export interface LetterHead {
  kind: "unit" | "person";
  committeeId: string;
  seatId?: string;
  en: string[];
  te: string[];
}

export interface LetterTe {
  title?: string;
  to?: string;
  subject?: string;
  body?: string;
  after?: string;
  closing?: string;
  signName?: string;
  signTitle?: string;
  columns?: string[];
}

export interface Letter {
  id: string;
  /** letter = ordinary letter; appointment = appointment order with a table of people and positions. Missing = letter. */
  kind?: "letter" | "appointment";
  refNo: string; // PVP/2026/0001
  title?: string; // heading in the middle of the page, e.g. APPOINTMENT ORDER
  table?: LetterTable;
  after?: string; // text under the table
  /** The Telugu version. An empty field falls back to the English one when the Telugu PDF is made. */
  te?: LetterTe;
  /** Printed under the party name: a wing or department, or an appointed person. Empty = the party's own letterhead. */
  head?: LetterHead;
  /** Made automatically when someone was put in a Party chart seat. */
  source?: { committeeId: string; seatId: string };
  date: string; // YYYY-MM-DD
  to: string; // address block, several lines
  subject: string;
  body: string; // paragraphs separated by blank lines
  closing: string; // "Yours sincerely,"
  signName: string;
  signTitle: string;
  createdBy: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

/** One spoken line of a video: the Telugu that is read out and shown, and an optional English caption. */
export interface VideoLine {
  id: string;
  te: string;
  en: string;
}

/** What a video looks like, apart from its lines. */
export interface VideoSettings {
  /** masked = masked man clips; studio = studio man whose lips are moved to the voice; own = the user's own picture or clip. */
  presenter: "masked" | "studio" | "own";
  format: "vertical" | "square";
  voice: string;
  /** Own footage that is real, not AI-made. Changes the wording of the label. */
  realFootage?: boolean;
  /** Who made the video, written inside the file. */
  madeBy: string;
  endCard: boolean;
  endTitle: string;
  endText: string;
  endAction: string;
}

/** A video script in the Video studio. Sound and picture stay in the browser of the person making it. */
export interface VideoProject extends VideoSettings {
  id: string;
  title: string;
  lines: VideoLine[];
  /** Every time a video was made from this script (a record of AI-made material, as the ECI asks parties to keep). */
  exports: { at: string; by: string; seconds: number; label: string }[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  room: string;
  by: string;
  byName: string;
  byRole: string;
  body: string;
  at: string;
}

/* ---------- Skills and experience form ---------- */
/** One filled skills and experience form (/skills). Lists hold keys from src/content/skills.ts. */
export interface SkillsProfile {
  id: string;
  refNo: string; // SKL-00001
  group: "leader" | "member" | "karyakarta";
  name: string;
  mobile: string;
  mobileVerified: boolean;
  /** The membership number the person typed, whether or not it matches. */
  typedMemberNo?: string;
  /** The member this form belongs to. Set only when number and mobile match, or when the team confirmed it. */
  memberId?: string;
  email?: string;
  age: string;
  state: string;
  district: string;
  constituency?: string;
  mandal?: string;
  village?: string;
  position?: string;
  education?: string;
  occupation?: string;
  languages: string[];
  skills: string[];
  otherSkills?: string;
  interests: string[];
  years: string;
  areas: string[];
  details?: string;
  abilities: string[];
  hours: string;
  consentAt: string;
  updates: boolean;
  status: "new" | "reviewed";
  notes: { at: string; by: string; text: string }[];
  createdAt: string;
  updatedAt: string;
}

/* ---------- Application forms built in the control room ---------- */
export type FormFieldType = "text" | "textarea" | "email" | "phone" | "number" | "date" | "url" | "select" | "radio" | "checkboxes";

export interface FormField {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  /** Short help line under the question. */
  help?: string;
  /** Choices for select, radio and checkboxes. */
  options?: string[];
}

/** An application form the team builds for any role. Each has its own public link while published. */
export interface AppForm {
  id: string;
  /** Random part of the public link: /apply/<slug>. */
  slug: string;
  title: string;
  description?: string;
  fields: FormField[];
  /** draft = not on the website yet; published = taking applications; closed = turned off. */
  status: "draft" | "published" | "closed";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  closedAt?: string;
}

/** One person's application. Questions are copied in, so later edits to the form never change it. */
export interface AppSubmission {
  id: string;
  formId: string;
  refNo: string;
  formTitle: string;
  answers: { fieldId: string; label: string; type: FormFieldType; value: string | string[] }[];
  consentAt: string;
  /** online = sent through the link; paper = a filled paper form typed in by staff. Missing = online. */
  source?: "online" | "paper";
  /** What the applicant agreed to, printed on the PDF. Missing = the standard text of the application forms. */
  declaration?: string;
  /** Printed as a skills and experience form: other headings, and no selection boxes. */
  skillsForm?: boolean;
  /** Staff member who typed in a paper application. */
  enteredBy?: string;
  status: "new" | "reviewed" | "shortlisted" | "selected" | "rejected";
  notes: { at: string; by: string; text: string }[];
  createdAt: string;
  updatedAt: string;
}

/**
 * A volunteer application, kept as it was sent, in the same shape as the position applications so it gets
 * the same PDF, status and notes. The living record of the person is their Member entry.
 */
export interface VolunteerApplication extends AppSubmission {
  memberId: string;
  state: string;
  district: string;
  /** Used only if the person was already a member: added to their record when the team accepts them as a volunteer. */
  skills?: string[];
  hours?: string;
}

/* ---------- Fact Check Wing ---------- */
/** draft = being written; ready = waiting for a party leader to approve; published = on the website. */
export type FactStatus = "draft" | "ready" | "published";

/** A proof: its name, its web address, and in one sentence what it shows. */
export interface FactSource extends Bilingual { url: string; shows: Bilingual }

/** The parts of a release that the person writes. An empty language shows the other one in its place. */
export interface FactFields {
  kind: ReleaseKind;
  media: Media; // what was checked; not shown for plain information
  verdict: Verdict; // not shown for plain information
  title: Bilingual;
  claim: Bilingual;
  truth: Bilingual; // the short answer, also on the picture
  points: Bilingual; // information: one fact on each line
  body: Bilingual; // the full explanation, like a news post
  seenOn: Bilingual;
  sources: FactSource[];
  date: string; // YYYY-MM-DD
  /** What was corrected after publishing. Shown on the page. */
  correction: Bilingual;
  /** For the team only: never sent to the website. */
  claimUrl: string;
  notes: string;
}

export interface FactCheck extends FactFields {
  id: string;
  refNo: string; // FC-00001, also the address of its page
  status: FactStatus;
  correctedAt?: string;
  createdBy: string;
  approvedBy?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/* ---------- Research Team and script writers ---------- */
/** asked = wanted by a script writer; working = being researched; review = waiting for approval; ready = may be used in scripts. */
export type ResearchStatus = "asked" | "working" | "review" | "ready";

/** One thing that was found out, with where it comes from. Scripts use findings one by one. */
export interface Finding {
  id: string;
  kind: FindingKind;
  text: Bilingual;
  source: string;
  url: string;
  asOf: string; // the period or date it is true for, as written: "2025-26", "March 2026"
  checked: boolean; // the researcher opened the source and compared it
}

/** A question the press or opponents may ask, with the answer. */
export interface LikelyQuestion { q: string; a: string }

export interface ResearchFields {
  title: string;
  question: string; // what the party needs to know
  area: ResearchArea;
  place: string;
  due: string; // YYYY-MM-DD or empty
  summary: Bilingual; // the answer in short
  findings: Finding[];
  questions: LikelyQuestion[];
  notes: string; // for the Research Team only
}

export interface Research extends ResearchFields {
  id: string;
  refNo: string; // RS-00001
  status: ResearchStatus;
  askedBy?: string;
  askedById?: string;
  scriptId?: string; // the script it was asked for
  createdBy: string;
  approvedBy?: string;
  createdAt: string;
  updatedAt: string;
}

/** A finding as it was when it went into a script, so that a later change in the research is noticed. */
export interface UsedFinding extends Pick<Finding, "text" | "source" | "url" | "asOf"> {
  researchId: string;
  findingId: string;
  refNo: string;
}

export interface ScriptSection {
  id: string;
  heading: Bilingual;
  hint: string; // advice to the writer; never printed
  minutes: number;
  text: Bilingual;
  uses: UsedFinding[];
}

export type ScriptStatus = "draft" | "ready" | "approved";

export interface ScriptFields {
  title: string;
  occasion: OccasionKey;
  speakerKind: SpeakerKind;
  speaker: string;
  place: string;
  audience: string;
  message: string; // the core message, in one sentence
  avoid: string; // what the speaker will not talk about
  date: string; // YYYY-MM-DD or empty
  lang: ScriptLang;
  sections: ScriptSection[];
  questions: LikelyQuestion[];
  notes: string; // for the team only; never printed
}

export interface Script extends ScriptFields {
  id: string;
  refNo: string; // SC-00001
  status: ScriptStatus;
  createdBy: string;
  approvedBy?: string;
  createdAt: string;
  updatedAt: string;
}

/* ---------- Party work ---------- */
/** One piece of party work by one member: reported by the member, or recorded by a coordinator. Counts only once confirmed. */
export interface WorkReport {
  id: string;
  memberId: string;
  kind: WorkKind;
  date: string; // YYYY-MM-DD, the day the work was done
  place?: string;
  note?: string;
  eventId?: string;
  source: "member" | "team";
  status: "waiting" | "confirmed" | "declined";
  /** Why it was not counted. The member can see it. */
  reason?: string;
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
}
