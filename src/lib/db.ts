import "server-only";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";

/*
 * Data store.
 * Demo/development: a JSON file at .data/db.json (never committed).
 * Production: replace these functions with Supabase queries (see supabase/schema.sql).
 * All callers go through this module, so the swap touches one file.
 */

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

interface DB {
  members: Member[];
  applications: Application[];
  messages: Message[];
  otps: Otp[];
  audit: AuditEntry[];
  admins: AdminUser[];
  counters: { member: number; application: number; grievance?: number };
  units: OrgUnit[];
  events: PartyEvent[];
  tasks: VolunteerTask[];
  grievances: Grievance[];
  posts: Post[];
  settings: SiteSettings;
  chat: ChatMessage[]; // local file store only; Postgres uses table pvp.chat
}

const empty = (): DB => ({
  members: [], applications: [], messages: [], otps: [], audit: [], admins: [],
  counters: { member: 0, application: 0, grievance: 0 },
  units: [], events: [], tasks: [], grievances: [], posts: [], settings: {}, chat: [],
});
const collections = Object.keys(empty()) as (keyof DB)[];

interface Store {
  tx<T>(fn: (db: DB) => T | Promise<T>): Promise<T>;
  read<T>(fn: (db: DB) => T): Promise<T>;
}

/* ---------- Local file store: development and single-server pilots ---------- */
function fileStore(): Store {
  const dir = process.env.PVP_DATA_DIR || path.join(process.cwd(), ".data");
  const file = path.join(dir, "db.json");
  let queue: Promise<unknown> = Promise.resolve();
  const load = async (): Promise<DB> => {
    try {
      return { ...empty(), ...(JSON.parse(await fs.readFile(file, "utf8")) as DB) };
    } catch {
      return empty();
    }
  };
  const save = async (db: DB) => {
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(file + ".tmp", JSON.stringify(db, null, 2), { mode: 0o600 });
    await fs.rename(file + ".tmp", file);
  };
  return {
    tx(fn) {
      const run = queue.then(async () => {
        const db = await load();
        const result = await fn(db);
        await save(db);
        return result;
      });
      queue = run.catch(() => undefined);
      return run;
    },
    async read(fn) {
      await queue.catch(() => undefined);
      return fn(await load());
    },
  };
}

/* ---------- Postgres store (Supabase, Mumbai): production ----------
 * Each collection is one JSONB row in table pvp_store. Writes lock the rows
 * inside a database transaction, so many servers can write safely at once.
 * Suits the launch phase (tens of thousands of records). */
function pgStore(url: string): Store {
  type Sql = import("postgres").Sql;
  let client: Promise<Sql> | null = null;
  const sql = () =>
    (client ??= import("postgres").then(({ default: postgres }) =>
      postgres(url, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10, ssl: url.includes("localhost") || url.includes("127.0.0.1") ? false : "require" }),
    ));
  const toDb = (rows: { collection: string; data: unknown }[]) => {
    const db = empty() as unknown as Record<string, unknown>;
    for (const r of rows) if (collections.includes(r.collection as keyof DB)) db[r.collection] = r.data;
    return db as unknown as DB;
  };
  return {
    async tx(fn) {
      const s = await sql();
      return (await s.begin(async (t) => {
        const rows = await t<{ collection: string; data: unknown }[]>`select collection, data from pvp.store order by collection for update`;
        const db = toDb(rows);
        const before = new Map(collections.map((c) => [c, JSON.stringify(db[c])]));
        const result = await fn(db);
        for (const c of collections) {
          if (JSON.stringify(db[c]) === before.get(c)) continue;
          const data = t.json(db[c] as Parameters<typeof t.json>[0]);
          await t`insert into pvp.store (collection, data, updated_at) values (${c}, ${data}, now())
                  on conflict (collection) do update set data = excluded.data, updated_at = now()`;
        }
        return result;
      })) as Awaited<ReturnType<typeof fn>>;
    },
    async read(fn) {
      const s = await sql();
      return fn(toDb(await s<{ collection: string; data: unknown }[]>`select collection, data from pvp.store`));
    },
  };
}

const g = globalThis as unknown as { __pvpStore?: Store; __pvpSql?: Promise<import("postgres").Sql> };

/** Direct SQL client for high-volume tables (team chat). Null when using the local file store. */
export function sqlClient(): Promise<import("postgres").Sql> | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  return (g.__pvpSql ??= import("postgres").then(({ default: postgres }) =>
    postgres(url, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10, ssl: url.includes("localhost") || url.includes("127.0.0.1") ? false : "require" }),
  ));
}
// While Vercel builds the site, pages are rendered with empty data and filled in
// at run time (they revalidate every minute), so a build never waits on the database.
const building = () => process.env.NEXT_PHASE === "phase-production-build";
const buildStore: Store = {
  tx: () => Promise.reject(new Error("No database writes during build")),
  read: async (fn) => fn(empty()),
};

function store(): Store {
  if (building()) return buildStore;
  if (g.__pvpStore) return g.__pvpStore;
  const url = process.env.DATABASE_URL;
  if (!url && process.env.VERCEL && !process.env.PVP_DATA_DIR)
    throw new Error("DATABASE_URL is not set. On Vercel, data must be stored in Supabase.");
  return (g.__pvpStore = url ? pgStore(url) : fileStore());
}

/** Serialised read-modify-write so concurrent requests never clobber each other. */
export function tx<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  return store().tx(fn);
}

export async function read<T>(fn: (db: DB) => T): Promise<T> {
  return store().read(fn);
}

export const now = () => new Date().toISOString();
export const newId = () => crypto.randomUUID();

export function referralCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  const bytes = crypto.randomBytes(6);
  for (const b of bytes) s += alphabet[b % alphabet.length];
  return s;
}

export function audit(db: DB, entry: Omit<AuditEntry, "at">) {
  db.audit.unshift({ at: now(), ...entry });
  if (db.audit.length > 20000) db.audit.length = 20000;
}
