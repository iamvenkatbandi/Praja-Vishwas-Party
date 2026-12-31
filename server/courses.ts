import { promises as fs } from "node:fs";
import path from "node:path";
import { sqlClient } from "./db";
import type { Bi, Course } from "@/lib/courses";
import type { Locale } from "@/lib/locales";
import { firstCourses } from "./courses-first";

/*
 * Where the party school is kept: courses, how far each member has come, and certificates.
 * Own tables (014_pvp_courses.sql), or .data/courses.json on your own computer.
 */

export interface Heard { key: string; at: number }
export interface LessonProgress {
  /** How far each language's film was heard without a gap, in seconds. */
  heard: Partial<Record<Locale, Heard>>;
  /** The whole film was heard. */
  listened?: string;
  /** The questions are answered too: the next lesson opens. */
  done?: string;
}
/** The film that is playing now. Only the newest one counts, so two phones cannot listen for one member. */
export interface Play {
  id: string;
  lesson: string;
  lang: Locale;
  key: string;
  seconds: number;
  /** The last time the phone reported, and seconds left over from slow reports (ms, s). */
  beat: number;
  spare: number;
  /** Where the member must still press "I am listening". */
  checks: number[];
}
export interface Progress {
  lessons: Record<string, LessonProgress>;
  play?: Play;
  /** The test being written: question ids, and the order in which the options were shown. */
  test?: { id: string; qs: { id: string; order: number[] }[] };
  tests: number;
  score?: number;
  passed?: string;
  started: string;
}
export interface Certificate { no: string; courseId: string; memberId: string; title: Bi; lessons: number; issuedAt: string }

interface Local { courses: Record<string, Course>; progress: Record<string, Progress>; certificates: Certificate[] }
const file = () => path.join(process.env.PVP_DATA_DIR || path.join(process.cwd(), ".data"), "courses.json");
const pkey = (courseId: string, memberId: string) => `${courseId}|${memberId}`;
const loadLocal = (): Promise<Local> => fs.readFile(file(), "utf8").then((t) => JSON.parse(t) as Local, () => ({ courses: {}, progress: {}, certificates: [] }));
let queue: Promise<unknown> = Promise.resolve();
function local<T>(fn: (d: Local) => T): Promise<T> {
  const run = queue.then(async () => {
    const d = await loadLocal();
    const out = fn(d);
    await fs.mkdir(path.dirname(file()), { recursive: true });
    await fs.writeFile(file(), JSON.stringify(d), { mode: 0o600 });
    return out;
  });
  queue = run.catch(() => undefined);
  return run;
}

let tableReady = false;
/** Whether the party school can be used: its tables exist (014_pvp_courses.sql has been run). */
export async function coursesOn(): Promise<boolean> {
  const client = sqlClient();
  if (!client || tableReady) return true;
  try {
    const s = await client;
    const [r] = await s<{ ok: boolean }[]>`select to_regclass('pvp.course_certificates') is not null as ok`;
    return (tableReady = r.ok);
  } catch {
    return false;
  }
}

/* ---------- courses ---------- */

export async function listCourses(): Promise<Course[]> {
  const client = sqlClient();
  const all = client ? (await (await client)<{ data: Course }[]>`select data from pvp.courses`).map((r) => r.data) : Object.values((await loadLocal()).courses);
  return all.sort((a, b) => a.level - b.level || a.order - b.order);
}

export async function getCourse(id: string): Promise<Course | null> {
  const client = sqlClient();
  if (!client) return (await loadLocal()).courses[id] ?? null;
  const s = await client;
  const [r] = await s<{ data: Course }[]>`select data from pvp.courses where id = ${id}`;
  return r?.data ?? null;
}

export async function addCourses(list: Course[]) {
  const client = sqlClient();
  if (!client) return local((d) => list.forEach((c) => (d.courses[c.id] ??= c)));
  const s = await client;
  for (const c of list) await s`insert into pvp.courses (id, data) values (${c.id}, ${s.json(c as never)}) on conflict (id) do nothing`;
}

/** The first look at an empty party school puts the planned courses there, as drafts. */
export async function coursesWithFirst(): Promise<Course[]> {
  const all = await listCourses();
  if (all.length) return all;
  await addCourses(firstCourses());
  return listCourses();
}

/** Changes a course. What `fn` returns is an error; then nothing is saved. */
export async function changeCourse(id: string, fn: (c: Course) => string | void): Promise<string | undefined> {
  const run = (c: Course | undefined) => (c ? fn(c) || undefined : "This course is not there any more.");
  const client = sqlClient();
  if (!client)
    return local((d) => {
      const c = structuredClone(d.courses[id]);
      const error = run(c);
      if (!error) d.courses[id] = c;
      return error;
    });
  const s = await client;
  return (await s.begin(async (t) => {
    const [r] = await t<{ data: Course }[]>`select data from pvp.courses where id = ${id} for update`;
    const error = run(r?.data);
    if (!error) await t`update pvp.courses set data = ${t.json(r.data as never)}, updated_at = now() where id = ${id}`;
    return error;
  })) as string | undefined;
}

/** Deletes a course that nobody has started. */
export async function removeCourse(id: string): Promise<boolean> {
  const client = sqlClient();
  if (!client)
    return local((d) => {
      if (Object.keys(d.progress).some((k) => k.startsWith(`${id}|`))) return false;
      return delete d.courses[id];
    });
  const s = await client;
  return (await s`delete from pvp.courses where id = ${id} and not exists (select 1 from pvp.course_progress where course_id = ${id})`).count === 1;
}

/* ---------- progress ---------- */

/** Everything one member has learnt, by course. */
export async function progressOf(memberId: string): Promise<Record<string, Progress>> {
  const client = sqlClient();
  if (!client) return Object.fromEntries(Object.entries((await loadLocal()).progress).filter(([k]) => k.endsWith(`|${memberId}`)).map(([k, p]) => [k.split("|")[0], p]));
  const s = await client;
  const rows = await s<{ id: string; data: Progress }[]>`select course_id as id, data from pvp.course_progress where member_id = ${memberId}`;
  return Object.fromEntries(rows.map((r) => [r.id, r.data]));
}

/** Changes a member's progress in one course, one request at a time. With `begin`, starts the course when it is new. */
export async function changeProgress<T>(courseId: string, memberId: string, fn: (p: Progress) => T, begin = false): Promise<T | null> {
  const fresh = (): Progress => ({ lessons: {}, tests: 0, started: new Date().toISOString() });
  const client = sqlClient();
  if (!client)
    return local((d) => {
      const k = pkey(courseId, memberId);
      if (!d.progress[k] && !begin) return null;
      return fn((d.progress[k] ??= fresh()));
    });
  const s = await client;
  return (await s.begin(async (t) => {
    if (begin) await t`insert into pvp.course_progress (course_id, member_id, data) values (${courseId}, ${memberId}, ${t.json(fresh() as never)}) on conflict do nothing`;
    const [r] = await t<{ data: Progress }[]>`select data from pvp.course_progress where course_id = ${courseId} and member_id = ${memberId} for update`;
    if (!r) return null;
    const out = fn(r.data);
    await t`update pvp.course_progress set data = ${t.json(r.data as never)}, updated_at = now() where course_id = ${courseId} and member_id = ${memberId}`;
    return out;
  })) as T | null;
}

/** The people on a course, newest first. */
export async function learnersOf(courseId: string): Promise<{ memberId: string; data: Progress; at: string }[]> {
  const client = sqlClient();
  if (!client)
    return Object.entries((await loadLocal()).progress).filter(([k]) => k.startsWith(`${courseId}|`)).map(([k, data]) => ({ memberId: k.split("|")[1], data, at: data.passed || data.started }));
  const s = await client;
  const rows = await s<{ memberId: string; data: Progress; at: Date }[]>`
    select member_id as "memberId", data - 'play' - 'test' as data, updated_at as at from pvp.course_progress where course_id = ${courseId} order by updated_at desc limit 500`;
  return rows.map((r) => ({ ...r, at: r.at.toISOString() }));
}

/** How many started, passed and hold the certificate of each course. */
export async function countLearners(): Promise<Record<string, { started: number; passed: number; certificates: number }>> {
  const out: Record<string, { started: number; passed: number; certificates: number }> = {};
  const of = (id: string) => (out[id] ??= { started: 0, passed: 0, certificates: 0 });
  const client = sqlClient();
  if (!client) {
    const d = await loadLocal();
    for (const [k, p] of Object.entries(d.progress)) {
      const c = of(k.split("|")[0]);
      c.started++;
      if (p.passed) c.passed++;
    }
    for (const x of d.certificates) of(x.courseId).certificates++;
    return out;
  }
  const s = await client;
  const [a, b] = await Promise.all([
    s<{ id: string; started: number; passed: number }[]>`select course_id as id, count(*)::int as started, (count(*) filter (where data ? 'passed'))::int as passed from pvp.course_progress group by 1`,
    s<{ id: string; n: number }[]>`select course_id as id, count(*)::int as n from pvp.course_certificates group by 1`,
  ]);
  for (const r of a) Object.assign(of(r.id), { started: r.started, passed: r.passed });
  for (const r of b) of(r.id).certificates = r.n;
  return out;
}

/* ---------- certificates ---------- */

type CertRow = Omit<Certificate, "issuedAt"> & { issuedAt: Date };
const cert = (r: CertRow): Certificate => ({ ...r, issuedAt: r.issuedAt.toISOString() });

export async function certificatesOf(memberId: string): Promise<Certificate[]> {
  const client = sqlClient();
  if (!client) return (await loadLocal()).certificates.filter((c) => c.memberId === memberId);
  const s = await client;
  return (await s<CertRow[]>`select no, course_id as "courseId", member_id as "memberId", title, lessons, issued_at as "issuedAt" from pvp.course_certificates where member_id = ${memberId}`).map(cert);
}

export async function certificateByNo(no: string): Promise<Certificate | null> {
  const client = sqlClient();
  if (!client) return (await loadLocal()).certificates.find((c) => c.no === no) ?? null;
  const s = await client;
  const [r] = await s<CertRow[]>`select no, course_id as "courseId", member_id as "memberId", title, lessons, issued_at as "issuedAt" from pvp.course_certificates where no = ${no}`;
  return r ? cert(r) : null;
}

/** Writes the certificate of a member who passed, once. The caller has checked everything. */
export async function issueCertificate(c: Omit<Certificate, "no" | "issuedAt">): Promise<void> {
  const issuedAt = new Date().toISOString();
  const prefix = `CERT-${new Date(Date.now() + 5.5 * 3600e3).getUTCFullYear()}-`;
  const next = (last?: string) => prefix + String(Number(last?.slice(prefix.length) || 0) + 1).padStart(5, "0");
  const client = sqlClient();
  if (!client)
    return local((d) => {
      if (d.certificates.some((x) => x.courseId === c.courseId && x.memberId === c.memberId)) return;
      const last = d.certificates.filter((x) => x.no.startsWith(prefix)).map((x) => x.no).sort().at(-1);
      d.certificates.push({ ...c, no: next(last), issuedAt });
    });
  const s = await client;
  await s.begin(async (t) => {
    await t`select pg_advisory_xact_lock(hashtext('pvp.course_certificates'))`; // two people passing together must not get one number
    const [r] = await t<{ no: string }[]>`select no from pvp.course_certificates where no like ${`${prefix}%`} order by length(no) desc, no desc limit 1`;
    await t`insert into pvp.course_certificates (no, course_id, member_id, title, lessons, issued_at)
            values (${next(r?.no)}, ${c.courseId}, ${c.memberId}, ${t.json(c.title as never)}, ${c.lessons}, ${issuedAt}) on conflict (course_id, member_id) do nothing`;
  });
}
