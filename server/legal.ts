import { promises as fs } from "node:fs";
import path from "node:path";
import { currentAdmin, can } from "./auth";
import { newId, sqlClient, type AdminUser } from "./db";
import { isEmergency, legalAccess, waitsFor, type LawyerCard, type LegalCase, type LegalFiling, type LegalPaper } from "@/lib/legal";
import { candidateFor, seePollCall, type LegalCandidate, type LegalPollCall } from "@/lib/legal-elections";

/*
 * Storage for the Legal Wing's cases, filings and proof: their own tables (or .data/legal on your own computer),
 * so that no other page loads them. Nothing here checks who is asking; the views and actions do, with legalAccess.
 */

interface Kinds { case: LegalCase; filing: LegalFiling; lawyer: LawyerCard; paper: LegalPaper; candidate: LegalCandidate; pollcall: LegalPollCall }
type Kind = keyof Kinds;
/** A case as lists need it: without the diary and the proof. */
export type CaseHead = Omit<LegalCase, "diary" | "proof">;

const isId = (s: string) => /^[0-9a-f-]{36}$/.test(s);
const dir = () => path.join(process.env.PVP_DATA_DIR || path.join(process.cwd(), ".data"), "legal");
const fileOf = (kind: Kind, id: string) => path.join(dir(), kind, `${id}.json`);
const proofOf = (id: string) => path.join(dir(), "files", id);

let tableReady = false;
/** Whether cases can be kept: the tables exist (006_pvp_legal.sql has been run). */
export async function legalOn(): Promise<boolean> {
  const client = sqlClient();
  if (!client || tableReady) return true;
  try {
    const s = await client;
    const [r] = await s<{ ok: boolean }[]>`select to_regclass('pvp.legal_files') is not null as ok`;
    return (tableReady = r.ok);
  } catch {
    return false;
  }
}

const kindsReady = new Set<Kind>();
/** Whether the table takes this kind of record yet. Each migration after 006 adds kinds. */
async function kindOn(kind: Kind): Promise<boolean> {
  const client = sqlClient();
  if (!client || kindsReady.has(kind)) return true;
  if (!(await legalOn())) return false;
  try {
    const s = await client;
    const [r] = await s<{ ok: boolean }[]>`select exists (select 1 from pg_constraint where conrelid = 'pvp.legal_records'::regclass and conname = 'legal_records_kind_check' and pg_get_constraintdef(oid) like ${`%'${kind}'%`}) as ok`;
    if (r.ok) kindsReady.add(kind);
    return r.ok;
  } catch {
    return false;
  }
}

/** Whether lawyers' details and ready papers can be kept too (007_pvp_legal_more.sql has been run). */
export const legalMoreOn = () => kindOn("paper");
/** Whether candidates' papers and polling day calls can be kept too (008_pvp_legal_elections.sql has been run). */
export const legalElectionsOn = () => kindOn("pollcall");

export async function getRecord<K extends Kind>(kind: K, id: string): Promise<Kinds[K] | null> {
  if (!isId(id)) return null;
  const client = sqlClient();
  if (!client) return fs.readFile(fileOf(kind, id), "utf8").then((t) => JSON.parse(t) as Kinds[K], () => null);
  const s = await client;
  const [r] = await s<{ data: Kinds[K] }[]>`select data from pvp.legal_records where kind = ${kind} and id = ${id}`;
  return r?.data ?? null;
}

async function listRecords<K extends Kind>(kind: K): Promise<Kinds[K][]> {
  const client = sqlClient();
  if (client) {
    const s = await client;
    return (await s<{ data: Kinds[K] }[]>`select data - 'diary' - 'proof' as data from pvp.legal_records where kind = ${kind}`).map((r) => r.data);
  }
  const names = await fs.readdir(path.join(dir(), kind)).catch(() => [] as string[]);
  return (await Promise.all(names.filter((n) => n.endsWith(".json")).map((n) => getRecord(kind, n.slice(0, -5))))).filter((x) => x !== null);
}
export const listCases = async (): Promise<CaseHead[]> => (await listRecords("case")).sort((a, b) => b.caseNo.localeCompare(a.caseNo));
export const listFilings = () => listRecords("filing");
export const listLawyers = async () => ((await legalMoreOn()) ? listRecords("lawyer") : []);
export const listPapers = () => listRecords("paper");
export const listCandidates = async () => ((await legalElectionsOn()) ? listRecords("candidate") : []);
export const listPollCalls = async () => ((await legalElectionsOn()) ? listRecords("pollcall") : []);

/** Adds a record. One that is already there stays as it is, so that nothing is ever written over. */
export async function addRecord<K extends Kind>(kind: K, data: Kinds[K]) {
  const client = sqlClient();
  if (!client) return (await getRecord(kind, data.id)) ? undefined : insertRecord(kind, data);
  const s = await client;
  await s`insert into pvp.legal_records (id, kind, data) values (${data.id}, ${kind}, ${s.json(data as unknown as Parameters<typeof s.json>[0])}) on conflict (id) do nothing`;
}

export async function insertRecord<K extends Kind>(kind: K, data: Kinds[K]) {
  const client = sqlClient();
  if (client) {
    const s = await client;
    await s`insert into pvp.legal_records (id, kind, data) values (${data.id}, ${kind}, ${s.json(data as unknown as Parameters<typeof s.json>[0])})`;
    return;
  }
  await fs.mkdir(path.join(dir(), kind), { recursive: true });
  await fs.writeFile(fileOf(kind, data.id), JSON.stringify(data, null, 2), { mode: 0o600 });
}

let queue: Promise<unknown> = Promise.resolve();
/** Changes one record while it is locked. `change` edits it in place, or answers with an error, and then nothing is saved. */
export async function updateRecord<K extends Kind>(kind: K, id: string, change: (r: Kinds[K]) => string | void): Promise<{ error: string } | { record: Kinds[K] }> {
  const gone = { error: "This record was not found." };
  if (!isId(id)) return gone;
  const client = sqlClient();
  if (client) {
    const s = await client;
    return (await s.begin(async (t) => {
      const [r] = await t<{ data: Kinds[K] }[]>`select data from pvp.legal_records where kind = ${kind} and id = ${id} for update`;
      if (!r) return gone;
      const error = change(r.data);
      if (error) return { error };
      await t`update pvp.legal_records set data = ${t.json(r.data as unknown as Parameters<typeof t.json>[0])}, updated_at = now() where id = ${id}`;
      return { record: r.data };
    })) as { error: string } | { record: Kinds[K] };
  }
  const run = queue.then(async () => {
    const record = await getRecord(kind, id);
    if (!record) return gone;
    const error = change(record);
    if (error) return { error };
    await insertRecord(kind, record);
    return { record };
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function deleteRecord(kind: "filing" | "paper" | "candidate", id: string) {
  if (!isId(id)) return;
  const client = sqlClient();
  if (!client) return fs.rm(fileOf(kind, id), { force: true });
  const s = await client;
  await s`delete from pvp.legal_records where kind = ${kind} and id = ${id}`;
}

/** How much waits for this person: emergencies, new calls, answers, late dates, candidates' papers and polling day calls. For the Legal Fund in-charge: costs to approve. */
export async function legalWaiting(u: AdminUser): Promise<number> {
  if ((!can.legal(u) && u.role !== "legal_fund") || !(await legalOn())) return 0;
  if (u.role === "legal_fund") return (await listCases()).flatMap((c) => c.costs ?? []).filter((x) => x.status === "asked").length;
  const [cases, candidates, calls] = await Promise.all([listCases(), listCandidates(), listPollCalls()]);
  return cases.filter((c) => legalAccess(u, c) && (isEmergency(c) || waitsFor({ ...c, hasResult: !!c.result }))).length
    + candidates.filter((c) => candidateFor(u, c)).length + calls.filter((c) => !c.doneAt && seePollCall(u, c)).length;
}

/* ---------- proof ---------- */

export const MAX_PROOF = 4 * 1024 * 1024;
export const proofType = (b: Buffer) =>
  b.length > 8 && b.readUInt32BE(0) === 0x89504e47 ? "image/png" : b.length > 3 && b.readUIntBE(0, 3) === 0xffd8ff ? "image/jpeg" : b.subarray(0, 5).toString("latin1") === "%PDF-" ? "application/pdf" : null;

/** Keeps the file exactly as it came, because it is proof: nothing is made smaller or taken out. */
export async function storeProof(caseId: string, type: string, data: Buffer): Promise<string> {
  const id = newId();
  const client = sqlClient();
  if (client) {
    const s = await client;
    await s`insert into pvp.legal_files (id, case_id, type, data) values (${id}, ${caseId}, ${type}, ${data})`;
  } else {
    await fs.mkdir(path.dirname(proofOf(id)), { recursive: true });
    await fs.writeFile(proofOf(id), data, { mode: 0o600 });
  }
  return id;
}

export async function deleteProof(id?: string) {
  if (!id || !isId(id)) return;
  const client = sqlClient();
  if (!client) return fs.rm(proofOf(id), { force: true });
  const s = await client;
  await s`delete from pvp.legal_files where id = ${id}`;
}

/** GET /api/admin/legal-files/:case/:proof. Only for people who may read the whole case. */
export async function GET(_: Request, caseId: string, proofId: string) {
  const u = await currentAdmin();
  if (!u) return Response.json({ error: "signed_out" }, { status: 401 });
  const c = can.legal(u) && (await legalOn()) ? await getRecord("case", caseId) : null;
  const p = c && legalAccess(u, c) === "full" ? c.proof.find((x) => x.id === proofId) : undefined;
  let data: Buffer | null = null;
  if (p?.fileId) {
    const client = sqlClient();
    if (client) {
      const s = await client;
      data = (await s<{ data: Buffer }[]>`select data from pvp.legal_files where id = ${p.fileId}`)[0]?.data ?? null;
    } else data = await fs.readFile(proofOf(p.fileId)).catch(() => null);
  }
  const type = data && proofType(data);
  if (!c || !p || !data || !type) return Response.json({ error: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  const ext = type === "application/pdf" ? "pdf" : type === "image/png" ? "png" : "jpg";
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": type,
      // Browsers do not show a PDF inside the sandbox below, so it is downloaded.
      "Content-Disposition": `${ext === "pdf" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(`${c.caseNo} ${p.title}.${ext}`)}`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
