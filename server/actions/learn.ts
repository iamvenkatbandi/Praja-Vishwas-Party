import crypto from "node:crypto";
import { LESSON_QUESTIONS, TEST_COUNT, TEST_PASS, testPool, type AskedQuestion, type Course, type Question } from "@/lib/courses";
import { isLocale } from "@/lib/locales";
import { mobileSchema } from "@/lib/validation";
import { changeProgress, coursesOn, getCourse, issueCertificate, type Play, type Progress } from "../courses";
import { read, type Member } from "../db";
import { currentLearner, learnerId, startLearning, stopLearning } from "../learner";
import { videosOn, watchLink } from "../videos";
import { limited } from "./public";

/*
 * Learning on the Courses page. The rule of the party school is kept here, not in the browser: a lesson counts only when
 * its film was heard to the end, at normal speed and without a gap. The server's own clock decides how many seconds
 * can have been heard since the last report; a report that says more is not believed.
 */

/** The phone reports about every 10 seconds. One report can never count for more than this. */
const MAX_BEAT = 30;
/** A report that came late may be made up for by the next one, up to this many seconds. */
const MAX_SPARE = 6;
/** A film counts as heard to the end this many seconds before its end: players stop a little early. */
const END = 1.5;

const s = (v: unknown, max = 80) => String(v ?? "").trim().slice(0, max);

export type SignInError = "rate" | "mobile" | "memberMatch";
export async function learnSignIn(_: { error: SignInError } | null, fd: FormData): Promise<{ error: SignInError } | null> {
  if (await limited("learn", 20, 15 * 60 * 1000)) return { error: "rate" };
  const mobile = mobileSchema.safeParse(s(fd.get("mobile"), 20));
  if (!mobile.success) return { error: "mobile" };
  const memberNo = s(fd.get("memberNo"), 30).toUpperCase();
  const m = await read((db) => db.members.find((x) => x.memberNo === memberNo && x.mobile === mobile.data && x.status !== "rejected"));
  if (!m) return { error: "memberMatch" };
  await startLearning(m.id);
  return null;
}

export async function learnSignOut() {
  await stopLearning();
}

/** Whether this member may take this course now. */
export const mayLearn = (c: Course, m: Pick<Member, "memberNo">) => c.status === "open" && (!c.only.length || c.only.includes(m.memberNo));

type Fail = { error: "signedOut" | "closed" | "locked" | "video" | "stale" };

async function open(courseId: unknown): Promise<{ c: Course; m: Member } | Fail> {
  if (!(await coursesOn())) return { error: "closed" };
  const m = await currentLearner();
  if (!m) return { error: "signedOut" };
  const c = await getCourse(s(courseId));
  return c && mayLearn(c, m) ? { c, m } : { error: "closed" };
}

/** The first lesson that is not done yet is open, and every lesson before it. */
export const isUnlocked = (c: Course, p: Progress | undefined, index: number) => c.lessons.slice(0, index).every((l) => !!p?.lessons[l.id]?.done);

/** One or two moments in a lesson where the member must press "I am listening". Not the same for everybody. */
function checksFor(seconds: number, from: number) {
  const at = (share: number) => Math.round(seconds * (share + (crypto.randomInt(0, 17) - 8) / 100));
  const all = seconds >= 240 ? [at(0.35), at(0.7)] : seconds >= 30 ? [at(0.5)] : [];
  return all.filter((x) => x >= from);
}

export type Playing = { play: string; url: string; at: number; seconds: number; free: boolean; check: number | null };

/** Opens the film of a lesson, at the place the member had reached. */
export async function lessonStart(courseId: string, lessonId: string, lang: string): Promise<Playing | Fail> {
  const o = await open(courseId);
  if ("error" in o) return o;
  const { c, m } = o;
  const i = c.lessons.findIndex((l) => l.id === lessonId);
  const v = isLocale(lang) ? c.lessons[i]?.video[lang] : undefined;
  if (!v || !isLocale(lang) || !videosOn()) return { error: "video" };
  const r = await changeProgress(c.id, m.id, (p): Omit<Playing, "url"> | Fail => {
    if (!isUnlocked(c, p, i)) return { error: "locked" };
    const l = (p.lessons[lessonId] ??= { heard: {} });
    // Heard once: the member may listen again as they like, and nothing is counted.
    if (l.listened) return { play: "", at: 0, seconds: v.seconds, free: true, check: null };
    if (l.heard[lang]?.key !== v.key) l.heard[lang] = { key: v.key, at: 0 };
    const at = l.heard[lang]!.at;
    // A question that was waiting stays waiting: loading the page again is not a way around it.
    const same = p.play?.lesson === lessonId && p.play.key === v.key ? p.play.checks : null;
    p.play = { id: crypto.randomUUID(), lesson: lessonId, lang, key: v.key, seconds: v.seconds, beat: Date.now(), spare: 0, checks: same ?? checksFor(v.seconds, at) };
    return { play: p.play.id, at, seconds: v.seconds, free: false, check: p.play.checks[0] ?? null };
  }, true);
  if (!r || "error" in r) return r ?? { error: "closed" };
  return { ...r, url: await watchLink(v.key, 3 * 3600) };
}

export type Beat = { at: number; check: number | null; listened: boolean };

/** Counts the seconds since the last report, and returns how far the film was heard. */
function count(play: Play, before: number, position: number, clock: number) {
  const passed = Math.max(0, (clock - play.beat) / 1000);
  const allowed = Math.min(passed, MAX_BEAT) + play.spare;
  const claimed = Math.max(0, position - before);
  // A check that was not answered is a wall.
  const wall = play.checks[0] ?? play.seconds;
  const at = Math.min(before + Math.min(claimed, allowed), wall, play.seconds);
  play.spare = Math.min(MAX_SPARE, Math.max(0, allowed - (at - before)));
  play.beat = clock;
  return at;
}

/** The phone says how far the film has played. `here` = the member pressed "I am listening". */
export async function lessonBeat(courseId: string, playId: string, position: number, here?: boolean): Promise<Beat | Fail> {
  const memberId = await learnerId();
  if (!memberId) return { error: "signedOut" };
  const pos = Number(position);
  if (!Number.isFinite(pos)) return { error: "stale" };
  const r = await changeProgress(s(courseId), memberId, (p): Beat | Fail => {
    const play = p.play;
    const l = play && p.lessons[play.lesson];
    const heard = l?.heard[play!.lang];
    if (!play || play.id !== playId || !l || !heard) return { error: "stale" };
    heard.at = count(play, heard.at, pos, Date.now());
    if (here === true && play.checks.length && heard.at >= play.checks[0] - 2) {
      play.checks.shift();
      play.spare = 0;
    }
    if (!play.checks.length && heard.at >= play.seconds - END) {
      l.listened = new Date().toISOString();
      delete p.play;
      return { at: heard.at, check: null, listened: true };
    }
    return { at: heard.at, check: play.checks[0] ?? null, listened: false };
  });
  return r ?? { error: "stale" };
}

const ask = ({ id, q, options }: Question): AskedQuestion => ({ id, q, options });

/** The questions of a lesson, once its film was heard to the end. */
export async function lessonQuestions(courseId: string, lessonId: string): Promise<{ questions: AskedQuestion[] } | Fail> {
  const o = await open(courseId);
  if ("error" in o) return o;
  const l = o.c.lessons.find((x) => x.id === lessonId);
  const heard = await changeProgress(o.c.id, o.m.id, (p) => !!p.lessons[lessonId]?.listened);
  return l && heard ? { questions: l.questions.map(ask) } : { error: "locked" };
}

/** Marks the answers of a lesson. All must be right; the member may try again. */
export async function lessonAnswer(courseId: string, lessonId: string, answers: Record<string, number>): Promise<{ done: boolean; wrong: string[] } | Fail> {
  const o = await open(courseId);
  if ("error" in o) return o;
  const l = o.c.lessons.find((x) => x.id === lessonId);
  if (!l || l.questions.length < LESSON_QUESTIONS) return { error: "locked" };
  const wrong = l.questions.filter((q) => answers?.[q.id] !== q.answer).map((q) => q.id);
  const r = await changeProgress(o.c.id, o.m.id, (p): { done: boolean; wrong: string[] } | Fail => {
    const mine = p.lessons[lessonId];
    if (!mine?.listened) return { error: "locked" };
    if (!wrong.length) mine.done ??= new Date().toISOString();
    return { done: !wrong.length, wrong };
  });
  return r ?? { error: "locked" };
}

function shuffled<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Starts a final test: other questions, in another order, each time. Opens when every lesson is done. */
export async function testStart(courseId: string): Promise<{ id: string; questions: AskedQuestion[] } | Fail> {
  const o = await open(courseId);
  if ("error" in o) return o;
  const { c, m } = o;
  const r = await changeProgress(c.id, m.id, (p): { id: string; questions: AskedQuestion[] } | Fail => {
    if (p.passed || !isUnlocked(c, p, c.lessons.length)) return { error: "locked" };
    const questions = shuffled(testPool(c)).slice(0, TEST_COUNT);
    p.test = { id: crypto.randomUUID(), qs: questions.map((q) => ({ id: q.id, order: shuffled(q.options.map((_, i) => i)) })) };
    return { id: p.test.id, questions: questions.map((q, i) => ({ id: q.id, q: q.q, options: p.test!.qs[i].order.map((x) => q.options[x]) })) };
  });
  return r ?? { error: "locked" };
}

export type TestResult = { right: number; of: number; passed: boolean };

/** Marks a final test. It says how many were right, not which, because the member may take another one. */
export async function testAnswer(courseId: string, testId: string, answers: Record<string, number>): Promise<TestResult | Fail> {
  const o = await open(courseId);
  if ("error" in o) return o;
  const { c, m } = o;
  const pool = new Map(testPool(c).map((q) => [q.id, q]));
  const r = await changeProgress(c.id, m.id, (p): TestResult | Fail => {
    if (!p.test || p.test.id !== testId || p.passed) return { error: "stale" };
    const right = p.test.qs.filter((x) => pool.has(x.id) && x.order[answers?.[x.id]] === pool.get(x.id)!.answer).length;
    const of = p.test.qs.length;
    const passed = of === TEST_COUNT && right >= TEST_PASS;
    p.tests++;
    delete p.test;
    if (passed) {
      p.passed = new Date().toISOString();
      p.score = right;
    }
    return { right, of, passed };
  });
  return r ?? { error: "locked" };
}

/**
 * Writes the member's certificate. This is the only place where one is made: nobody in the control room can give one.
 * It needs a passed final test, and a membership that the team has verified.
 */
export async function claimCertificate(courseId: string): Promise<{ ok: true } | { error: "signedOut" | "locked" | "notVerified" }> {
  if (!(await coursesOn())) return { error: "locked" };
  const m = await currentLearner();
  if (!m) return { error: "signedOut" };
  const c = await getCourse(s(courseId));
  // A course that was closed later still owes its certificate to those who passed.
  const passed = c && (await changeProgress(c.id, m.id, (p) => (p.passed ? Object.values(p.lessons).filter((l) => l.done).length : 0)));
  if (!c || !passed) return { error: "locked" };
  if (m.status !== "verified") return { error: "notVerified" };
  await issueCertificate({ courseId: c.id, memberId: m.id, title: c.title, lessons: passed });
  return { ok: true };
}
