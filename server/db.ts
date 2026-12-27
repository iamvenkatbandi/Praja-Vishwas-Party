import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

/*
 * Data store.
 * Demo/development: a JSON file at .data/db.json (never committed).
 * Production: replace these functions with Supabase queries (see supabase/schema.sql).
 * All callers go through this module, so the swap touches one file.
 */

import type { Member, Application, Message, Otp, AuditEntry, AdminUser, OrgUnit, PartyEvent, VolunteerTask, Grievance, Post, SiteSettings, ChatMessage, Committee, Letter, AppForm, AppSubmission, VideoProject, VolunteerApplication, SkillsProfile, FactCheck, WorkReport, Research, Script } from "@/lib/types";

export * from "@/lib/types";

export interface DB {
  members: Member[];
  applications: Application[];
  messages: Message[];
  otps: Otp[];
  audit: AuditEntry[];
  admins: AdminUser[];
  counters: { member: number; application: number; grievance?: number; letter?: number; submission?: number; volunteer?: number; skills?: number; fact?: number; research?: number; script?: number; legal?: number; legalCandidate?: number; pollCall?: number; social?: number; socialNews?: number; socialReply?: number; farmers?: number; students?: number; youth?: number; professionals?: number; women?: number; workers?: number; traders?: number };
  units: OrgUnit[];
  committees: Committee[];
  events: PartyEvent[];
  tasks: VolunteerTask[];
  grievances: Grievance[];
  posts: Post[];
  settings: SiteSettings;
  letters: Letter[];
  appForms: AppForm[];
  appSubmissions: AppSubmission[];
  volunteerApps: VolunteerApplication[];
  skillsProfiles: SkillsProfile[];
  factChecks: FactCheck[];
  research: Research[];
  scripts: Script[];
  workReports: WorkReport[];
  videos: VideoProject[];
  chat: ChatMessage[]; // local file store only; Postgres uses table pvp.chat
}

const empty = (): DB => ({
  members: [], applications: [], messages: [], otps: [], audit: [], admins: [],
  counters: { member: 0, application: 0, grievance: 0 },
  units: [], committees: [], events: [], tasks: [], grievances: [], posts: [], letters: [], appForms: [], appSubmissions: [], volunteerApps: [], skillsProfiles: [], factChecks: [], research: [], scripts: [], workReports: [], videos: [], settings: {}, chat: [],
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
function store(): Store {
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
