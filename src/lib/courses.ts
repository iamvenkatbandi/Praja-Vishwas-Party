import type { Locale } from "./locales";

/*
 * The party school. Shared by the browser and the server.
 * A course is lessons in a fixed order, three questions after each lesson, and a final test.
 * What the browser may see of a question is `AskedQuestion`: the right answer stays on the server.
 */

export interface Bi { en: string; te: string }
export interface Question { id: string; q: Bi; options: Bi[]; answer: number }
export type AskedQuestion = Omit<Question, "answer">;
/** A film in the video store (Cloudflare R2), and its length as the browser measured it when it was sent. */
export interface LessonVideo { key: string; seconds: number; bytes: number; at: string; by: string }
export interface Lesson {
  id: string;
  title: Bi;
  about: Bi;
  minutes: number;
  video: Partial<Record<Locale, LessonVideo>>;
  questions: Question[];
}
/** draft = only the control room, soon = its name shows on the website, open = members can learn, closed = nobody new, certificates stay good. */
export type CourseStatus = "draft" | "soon" | "open" | "closed";
export interface Course {
  id: string;
  order: number;
  level: 1 | 2 | 3;
  title: Bi;
  about: Bi;
  status: CourseStatus;
  /** Only these membership numbers may take it. Empty = every member. */
  only: string[];
  lessons: Lesson[];
  /** More questions for the final test, beside the lesson questions. */
  bank: Question[];
  updatedAt: string;
  updatedBy: string;
}

export const LESSON_QUESTIONS = 3;
export const TEST_COUNT = 20;
export const TEST_PASS = 14;
/** The final test draws from this many questions at least, so that two tests are not the same. */
export const TEST_POOL = 30;

export const levels: Record<Course["level"], Bi> = {
  1: { en: "For every member", te: "ప్రతి సభ్యునికి" },
  2: { en: "For leaders", te: "నాయకులకు" },
  3: { en: "For special work", te: "ప్రత్యేక పనులకు" },
};
export const statusLabels: Record<CourseStatus, string> = { draft: "Draft", soon: "Coming soon", open: "Open", closed: "Closed" };

export const testPool = (c: Pick<Course, "lessons" | "bank">) => [...c.lessons.flatMap((l) => l.questions), ...c.bank];
export const minutesOf = (c: Pick<Course, "lessons">) => c.lessons.reduce((n, l) => n + l.minutes, 0);

const both = (b: Bi) => !!b.en.trim() && !!b.te.trim();
const whole = (q: Question) => both(q.q) && q.options.length >= 2 && q.options.every(both) && q.answer >= 0 && q.answer < q.options.length;

/** What is still missing before members can take a course. Empty = it can be opened. */
export function missing(c: Course): string[] {
  const out: string[] = [];
  if (!both(c.title)) out.push("The course name in English and Telugu");
  if (!c.lessons.length) out.push("Lessons");
  c.lessons.forEach((l, i) => {
    const n = `Lesson ${i + 1}`;
    if (!both(l.title)) out.push(`${n}: its name in English and Telugu`);
    if (!l.video.te && !l.video.en) out.push(`${n}: a video`);
    if (l.questions.length !== LESSON_QUESTIONS || !l.questions.every(whole)) out.push(`${n}: ${LESSON_QUESTIONS} complete questions`);
  });
  if (!c.bank.every(whole)) out.push("Final test: every question complete in both languages");
  if (testPool(c).length < TEST_POOL) out.push(`Final test: ${TEST_POOL} questions in all, there are ${testPool(c).length}`);
  return out;
}
