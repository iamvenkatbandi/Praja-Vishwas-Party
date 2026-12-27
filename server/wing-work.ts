import { promises as fs } from "node:fs";
import path from "node:path";
import { newId, sqlClient } from "./db";
import { proofType } from "./legal";
import type { BuyingCentre, FarmCase, FarmTeam, VillageMeeting } from "@/lib/farmers";
import type { College, StudentCase, StudentDate, VoterHelp } from "@/lib/students";
import type { JobAgent, JobFair, YouthCase, YouthHelper, YouthJob, YouthTeam } from "@/lib/youth";
import type { CouncilHelp, ProCase, ProExpert, ProTeam, ServiceDay } from "@/lib/professionals";
import type { WomanLeader, WomenCase, WomenMeeting, WomenTeam } from "@/lib/women";
import type { HelpDay, JointOrder, MoneyComplaint, PaperReminder, TraderCase, TradersTeam } from "@/lib/traders";
import type { CardCamp, WorkerCase, WorkersTeam } from "@/lib/workers";
import type { PassWing, PassedCase } from "@/lib/wing-pass";
import type { WingCase, WingSetting } from "@/lib/wing-work";

/*
 * Storage for the working pages of the community wings: their own tables (or .data/wings on your own computer),
 * so that no other page loads them. Nothing here checks who is asking; the views and actions of each wing do.
 */

interface Kinds {
  farmers: { case: FarmCase; centre: BuyingCentre; meeting: VillageMeeting; team: FarmTeam; setting: WingSetting; passed: PassedCase };
  students: { case: StudentCase; date: StudentDate; college: College; voters: VoterHelp; setting: WingSetting; passed: PassedCase };
  youth: { case: YouthCase; job: YouthJob; fair: JobFair; agent: JobAgent; helper: YouthHelper; team: YouthTeam; setting: WingSetting; passed: PassedCase };
  professionals: { case: ProCase; day: ServiceDay; expert: ProExpert; voters: CouncilHelp; team: ProTeam; setting: WingSetting; passed: PassedCase };
  women: { case: WomenCase; meeting: WomenMeeting; leader: WomanLeader; team: WomenTeam; setting: WingSetting; passed: PassedCase };
  workers: { case: WorkerCase; camp: CardCamp; team: WorkersTeam; setting: WingSetting; passed: PassedCase };
  traders: { case: TraderCase; money: MoneyComplaint; day: HelpDay; reminder: PaperReminder; team: TradersTeam; order: JointOrder; setting: WingSetting; passed: PassedCase };
}
export type Wing = keyof Kinds;
type Kind<W extends Wing> = keyof Kinds[W] & string;

const isId = (s: string) => /^[\w-]{1,60}$/.test(s);
const dir = () => path.join(process.env.PVP_DATA_DIR || path.join(process.cwd(), ".data"), "wings");
const fileOf = (wing: string, kind: string, id: string) => path.join(dir(), wing, kind, `${id}.json`);
const bytesOf = (id: string) => path.join(dir(), "files", id);

const ready = new Set<string>();
/**
 * Whether a wing's work can be kept: the tables exist (012_pvp_wings.sql has been run), and for the Professionals',
 * Women's, Workers' and Traders' Wings they accept their records too (013_pvp_wings_more.sql).
 */
export async function wingsOn(wing: Wing = "farmers"): Promise<boolean> {
  const need = wing === "professionals" || wing === "women" || wing === "workers" || wing === "traders" ? wing : "tables";
  const client = sqlClient();
  if (!client || ready.has(need)) return true;
  try {
    const s = await client;
    const [r] = need === "tables"
      ? await s<{ ok: boolean }[]>`select to_regclass('pvp.wing_files') is not null as ok`
      : await s<{ ok: boolean }[]>`select exists (select 1 from pg_constraint where conrelid = to_regclass('pvp.wing_records') and contype = 'c' and pg_get_constraintdef(oid) like ${`%'${need}'%`}) as ok`;
    if (r.ok) ready.add(need);
    return r.ok;
  } catch {
    return false;
  }
}

/**
 * Moves a problem to another wing with its files, and leaves a line with its number in the first one. `change` makes the record of
 * the new wing from the old one, or answers with an error, and then nothing moves.
 */
export async function moveCase(from: PassWing, to: PassWing, id: string, by: string, change: (c: WingCase) => string | WingCase): Promise<{ error: string } | { record: WingCase }> {
  const gone = { error: "This record was not found." };
  if (!isId(id)) return gone;
  const lineOf = (c: WingCase): PassedCase => ({ id: c.id, caseNo: c.caseNo, to, state: c.state, district: c.district, constituency: c.constituency, at: c.updatedAt, by });
  const client = sqlClient();
  if (client) {
    const s = await client;
    return (await s.begin(async (t) => {
      const json = (x: unknown) => t.json(x as Parameters<typeof t.json>[0]);
      const [r] = await t<{ data: WingCase }[]>`select data from pvp.wing_records where wing = ${from} and kind = 'case' and id = ${id} for update`;
      if (!r) return gone;
      const record = change(r.data);
      if (typeof record === "string") return { error: record };
      await t`update pvp.wing_records set wing = ${to}, data = ${json(record)}, updated_at = now() where wing = ${from} and kind = 'case' and id = ${id}`;
      await t`update pvp.wing_files set wing = ${to} where wing = ${from} and record_id = ${id}`;
      // It may have been in the new wing before.
      await t`delete from pvp.wing_records where wing = ${to} and kind = 'passed' and id = ${id}`;
      await t`insert into pvp.wing_records (id, wing, kind, data) values (${id}, ${from}, 'passed', ${json(lineOf(record))}) on conflict (wing, kind, id) do update set data = excluded.data, updated_at = now()`;
      return { record };
    })) as { error: string } | { record: WingCase };
  }
  const old = await fs.readFile(fileOf(from, "case", id), "utf8").then((x) => JSON.parse(x) as WingCase, () => null);
  if (!old) return gone;
  const record = change(old);
  if (typeof record === "string") return { error: record };
  const save = async (wing: string, kind: string, data: object) => {
    await fs.mkdir(path.join(dir(), wing, kind), { recursive: true });
    await fs.writeFile(fileOf(wing, kind, id), JSON.stringify(data, null, 2), { mode: 0o600 });
  };
  // The files of every wing are in one folder here, so they stay where they are.
  await save(to, "case", record);
  await fs.rm(fileOf(to, "passed", id), { force: true });
  await save(from, "passed", lineOf(record));
  await fs.rm(fileOf(from, "case", id), { force: true });
  return { record };
}

/** The records of one wing. */
export function wingStore<W extends Wing>(wing: W) {
  type K = Kind<W>;
  let queue: Promise<unknown> = Promise.resolve();

  async function get<T extends K>(kind: T, id: string): Promise<Kinds[W][T] | null> {
    if (!isId(id)) return null;
    const client = sqlClient();
    if (!client) return fs.readFile(fileOf(wing, kind, id), "utf8").then((t) => JSON.parse(t) as Kinds[W][T], () => null);
    const s = await client;
    const [r] = await s<{ data: Kinds[W][T] }[]>`select data from pvp.wing_records where wing = ${wing} and kind = ${kind} and id = ${id}`;
    return r?.data ?? null;
  }

  /** Every record of one kind, without the diary and the list of files, which only the page of one record shows. */
  async function list<T extends K>(kind: T): Promise<Omit<Kinds[W][T], "diary" | "files">[]> {
    const client = sqlClient();
    if (client) {
      const s = await client;
      return (await s<{ data: Kinds[W][T] }[]>`select data - 'diary' - 'files' as data from pvp.wing_records where wing = ${wing} and kind = ${kind}`).map((r) => r.data);
    }
    const names = await fs.readdir(path.join(dir(), wing, kind)).catch(() => [] as string[]);
    return (await Promise.all(names.filter((n) => n.endsWith(".json")).map((n) => get(kind, n.slice(0, -5))))).filter((x) => x !== null);
  }

  /** Writes a record, over the old one if there is one. To change a record that others may change too, use `update`. */
  async function put<T extends K>(kind: T, data: Kinds[W][T] & { id: string }) {
    const client = sqlClient();
    if (client) {
      const s = await client;
      const json = s.json(data as unknown as Parameters<typeof s.json>[0]);
      await s`insert into pvp.wing_records (id, wing, kind, data) values (${data.id}, ${wing}, ${kind}, ${json}) on conflict (wing, kind, id) do update set data = excluded.data, updated_at = now()`;
      return;
    }
    await fs.mkdir(path.join(dir(), wing, kind), { recursive: true });
    await fs.writeFile(fileOf(wing, kind, data.id), JSON.stringify(data, null, 2), { mode: 0o600 });
  }

  /** Changes one record while it is locked. `change` edits it in place, or answers with an error, and then nothing is saved. */
  async function update<T extends K>(kind: T, id: string, change: (r: Kinds[W][T]) => string | void): Promise<{ error: string } | { record: Kinds[W][T] }> {
    const gone = { error: "This record was not found." };
    if (!isId(id)) return gone;
    const client = sqlClient();
    if (client) {
      const s = await client;
      return (await s.begin(async (t) => {
        const [r] = await t<{ data: Kinds[W][T] }[]>`select data from pvp.wing_records where wing = ${wing} and kind = ${kind} and id = ${id} for update`;
        if (!r) return gone;
        const error = change(r.data);
        if (error) return { error };
        await t`update pvp.wing_records set data = ${t.json(r.data as unknown as Parameters<typeof t.json>[0])}, updated_at = now() where wing = ${wing} and kind = ${kind} and id = ${id}`;
        return { record: r.data };
      })) as { error: string } | { record: Kinds[W][T] };
    }
    const run = queue.then(async () => {
      const record = await get(kind, id);
      if (!record) return gone;
      const error = change(record);
      if (error) return { error };
      await put(kind, record as Kinds[W][T] & { id: string });
      return { record };
    });
    queue = run.catch(() => undefined);
    return run;
  }

  async function remove(kind: K, id: string) {
    if (!isId(id)) return;
    const client = sqlClient();
    if (!client) return fs.rm(fileOf(wing, kind, id), { force: true });
    const s = await client;
    await s`delete from pvp.wing_records where wing = ${wing} and kind = ${kind} and id = ${id}`;
  }

  /** Keeps a photo or PDF exactly as it came. */
  async function storeFile(recordId: string, type: string, data: Buffer): Promise<string> {
    const id = newId();
    const client = sqlClient();
    if (client) {
      const s = await client;
      await s`insert into pvp.wing_files (id, wing, record_id, type, data) values (${id}, ${wing}, ${recordId}, ${type}, ${data})`;
    } else {
      await fs.mkdir(path.dirname(bytesOf(id)), { recursive: true });
      await fs.writeFile(bytesOf(id), data, { mode: 0o600 });
    }
    return id;
  }

  async function deleteFile(id: string) {
    if (!isId(id)) return;
    const client = sqlClient();
    if (!client) return fs.rm(bytesOf(id), { force: true });
    const s = await client;
    await s`delete from pvp.wing_files where wing = ${wing} and id = ${id}`;
  }

  /** Sends a file. The caller has checked that the person may open its record. */
  async function sendFile(id: string, name: string): Promise<Response> {
    let data: Buffer | null = null;
    if (isId(id)) {
      const client = sqlClient();
      if (client) {
        const s = await client;
        data = (await s<{ data: Buffer }[]>`select data from pvp.wing_files where wing = ${wing} and id = ${id}`)[0]?.data ?? null;
      } else data = await fs.readFile(bytesOf(id)).catch(() => null);
    }
    const type = data && proofType(data);
    if (!data || !type) return Response.json({ error: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
    const ext = type === "application/pdf" ? "pdf" : type === "image/png" ? "png" : "jpg";
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": type,
        // Browsers do not show a PDF inside the sandbox below, so it is downloaded.
        "Content-Disposition": `${ext === "pdf" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(`${name}.${ext}`)}`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    });
  }

  return { get, list, put, update, remove, storeFile, deleteFile, sendFile };
}
