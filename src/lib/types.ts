/* Record shapes shared by the server and the browser. */

export type MemberKind = "member" | "founder" | "volunteer";
export type VerifyStatus = "pending" | "verified" | "needs_info" | "rejected";
export type FounderStage = "registered" | "affidavit_sent" | "affidavit_received" | "notarised" | "accepted";

export interface Member {
  id: string;
  memberNo: string;
  kind: MemberKind[];
  name: string;
  mobile: string;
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
  consent: { membership: string; updates: string | null; publicListing: string | null };
  status: VerifyStatus;
  statusNote?: string;
  verifiedBy?: string;
  verifiedAt?: string;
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
  role: "founder" | "state_coordinator" | "district_coordinator" | "verification_officer" | "recruitment_panel";
  scopeState?: string;
  scopeDistrict?: string;
  passwordHash: string;
  active: boolean;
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
  notes?: string;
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
