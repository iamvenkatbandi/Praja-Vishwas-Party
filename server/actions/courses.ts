import { z } from "zod";
import { missing, type Course, type CourseStatus, type Lesson } from "@/lib/courses";
import { isLocale, type Locale } from "@/lib/locales";
import { can, requireAdmin } from "../auth";
import { addCourses, changeCourse, coursesOn, listCourses, removeCourse } from "../courses";
import { audit, newId, now, read, tx, type AdminUser } from "../db";
import { MAX_VIDEO, removeFile, sendLink, sizeOf, STORE_BYTES, videosOn } from "../videos";

/* The Training Team's side of the party school: courses, lessons, questions and videos. */

type Result = { error?: string; ok?: boolean };
const OFF = "Your role cannot change courses.";

const bi = (max: number) => z.object({ en: z.string().trim().max(max), te: z.string().trim().max(max) });
const question = z.object({
  id: z.string().max(60).transform((x) => x || newId()),
  q: bi(400),
  options: z.array(bi(240)).min(2).max(5),
  answer: z.number().int().min(0).max(4),
}).refine((x) => x.answer < x.options.length);

async function staff(): Promise<AdminUser | null> {
  const u = await requireAdmin();
  return can.courses(u) && (await coursesOn()) ? u : null;
}

const log = (u: AdminUser, action: string, target: string, detail?: string) => tx((db) => audit(db, { actor: u.email, action, target, detail }));

/** Changes a course, and refuses a change that would leave an open course incomplete. */
async function change(u: AdminUser, id: string, action: string, fn: (c: Course) => string | void, detail?: string): Promise<Result> {
  let name = "";
  const error = await changeCourse(id, (c) => {
    const e = fn(c);
    if (e) return e;
    const gaps = c.status === "open" ? missing(c) : [];
    if (gaps.length) return `Members are taking this course, so it must stay complete. Missing: ${gaps[0]}.`;
    name = c.title.en;
    c.updatedAt = now();
    c.updatedBy = u.name;
  });
  if (error) return { error };
  await log(u, action, name, detail);
  return { ok: true };
}

const lessonOf = (c: Course, id: string) => c.lessons.find((l) => l.id === id);
const GONE = "This lesson is not there any more.";

const courseSchema = z.object({ title: bi(120), about: bi(600), level: z.union([z.literal(1), z.literal(2), z.literal(3)]), only: z.array(z.string().trim().toUpperCase().max(30)).max(5000) });

export async function addCourse(title: { en: string; te: string }): Promise<Result & { id?: string }> {
  const u = await staff();
  if (!u) return { error: OFF };
  const t = bi(120).safeParse(title);
  if (!t.success || !t.data.en) return { error: "Write the name of the course." };
  const all = await listCourses();
  const id = newId();
  await addCourses([{ id, order: Math.max(0, ...all.map((c) => c.order)) + 1, level: 1, title: t.data, about: { en: "", te: "" }, status: "draft", only: [], lessons: [], bank: [], updatedAt: now(), updatedBy: u.name }]);
  await log(u, "course.add", t.data.en);
  return { ok: true, id };
}

export async function saveCourse(id: string, details: unknown): Promise<Result> {
  const u = await staff();
  if (!u) return { error: OFF };
  const d = courseSchema.safeParse(details);
  if (!d.success) return { error: "Check the boxes. Some words are too long." };
  const known = await read((db) => new Set(db.members.map((m) => m.memberNo)));
  const only = [...new Set(d.data.only.filter(Boolean))];
  const wrong = only.filter((n) => !known.has(n));
  if (wrong.length) return { error: `No member has the number ${wrong.slice(0, 3).join(", ")}.` };
  return change(u, id, "course.save", (c) => void Object.assign(c, d.data, { only }));
}

export async function setCourseStatus(id: string, status: CourseStatus): Promise<Result> {
  const u = await staff();
  if (!u || !can.openCourses(u)) return { error: "Only the founder can open or close a course." };
  if (!["draft", "soon", "open", "closed"].includes(status)) return { error: "Choose a state." };
  if (status === "open" && !videosOn()) return { error: "The video store is not set up yet." };
  return change(u, id, "course.status", (c) => void (c.status = status), status);
}

export async function deleteCourse(id: string): Promise<Result> {
  const u = await staff();
  if (!u || !can.openCourses(u)) return { error: "Only the founder can delete a course." };
  const c = (await listCourses()).find((x) => x.id === id);
  if (!c) return { ok: true };
  if (!(await removeCourse(id))) return { error: "Members have started this course. Close it instead, so that their certificates stay good." };
  if (videosOn()) await Promise.all(c.lessons.flatMap((l) => Object.values(l.video)).map((v) => removeFile(v.key)));
  await log(u, "course.delete", c.title.en);
  return { ok: true };
}

export async function addLesson(id: string): Promise<Result & { lesson?: string }> {
  const u = await staff();
  if (!u) return { error: OFF };
  const lesson: Lesson = { id: newId(), title: { en: "", te: "" }, about: { en: "", te: "" }, minutes: 5, video: {}, questions: [] };
  const r = await change(u, id, "course.lesson.add", (c) => (c.lessons.length >= 40 ? "A course can have 40 lessons at most." : void c.lessons.push(lesson)));
  return r.ok ? { ...r, lesson: lesson.id } : r;
}

const lessonSchema = z.object({ title: bi(140), about: bi(2000), minutes: z.number().int().min(1).max(60), questions: z.array(question).max(10) });

export async function saveLesson(id: string, lesson: string, data: unknown): Promise<Result> {
  const u = await staff();
  if (!u) return { error: OFF };
  const d = lessonSchema.safeParse(data);
  if (!d.success) return { error: "Check the boxes. Every question needs its answers, and the right one marked." };
  return change(u, id, "course.lesson.save", (c) => {
    const l = lessonOf(c, lesson);
    if (!l) return GONE;
    Object.assign(l, d.data);
  });
}

export async function moveLesson(id: string, lesson: string, by: 1 | -1): Promise<Result> {
  const u = await staff();
  if (!u) return { error: OFF };
  return change(u, id, "course.lesson.move", (c) => {
    const i = c.lessons.findIndex((l) => l.id === lesson);
    const j = i + (by === 1 ? 1 : -1);
    if (i < 0) return GONE;
    if (j >= 0 && j < c.lessons.length) [c.lessons[i], c.lessons[j]] = [c.lessons[j], c.lessons[i]];
  });
}

export async function deleteLesson(id: string, lesson: string): Promise<Result> {
  const u = await staff();
  if (!u) return { error: OFF };
  let files: string[] = [];
  const r = await change(u, id, "course.lesson.delete", (c) => {
    files = Object.values(lessonOf(c, lesson)?.video ?? {}).map((v) => v.key);
    c.lessons = c.lessons.filter((l) => l.id !== lesson);
  });
  if (r.ok && videosOn()) await Promise.all(files.map(removeFile));
  return r;
}

export async function saveTestQuestions(id: string, questions: unknown): Promise<Result> {
  const u = await staff();
  if (!u) return { error: OFF };
  const d = z.array(question).max(200).safeParse(questions);
  if (!d.success) return { error: "Check the questions. Each needs its answers, and the right one marked." };
  return change(u, id, "course.test.save", (c) => void (c.bank = d.data));
}

/* ---------- videos ---------- */

const TOO_BIG = "This video is bigger than 100 MB. Save it at 480p and send it again.";
const folder = (course: string, lesson: string, lang: Locale) => `courses/${course}/${lesson}/${lang}-`;

/** A link that lets this browser send one film straight to the video store. */
export async function videoUpload(id: string, lesson: string, lang: string, size: number): Promise<{ error: string } | { url: string; key: string }> {
  const u = await staff();
  if (!u) return { error: OFF };
  if (!videosOn()) return { error: "The video store is not set up yet." };
  if (!(size > 0 && size <= MAX_VIDEO)) return { error: TOO_BIG };
  const all = await listCourses();
  const c = all.find((x) => x.id === id);
  if (!c || !lessonOf(c, lesson) || !isLocale(lang)) return { error: GONE };
  const used = all.flatMap((x) => x.lessons).reduce((n, l) => n + (l.video.te?.bytes ?? 0) + (l.video.en?.bytes ?? 0), 0);
  if (used + size > STORE_BYTES) return { error: "The free video store is full (1 GB). Delete an old video first." };
  const key = `${folder(id, lesson, lang)}${newId()}.mp4`;
  return { key, url: await sendLink(key, 3600) };
}

/** The film has arrived: it becomes the lesson's film, and the old one is deleted. */
export async function videoSent(id: string, lesson: string, lang: string, key: string, seconds: number): Promise<Result> {
  const u = await staff();
  if (!u) return { error: OFF };
  if (!isLocale(lang) || !key.startsWith(folder(id, lesson, lang)) || !/^[\w./-]+$/.test(key)) return { error: GONE };
  if (!(seconds >= 5 && seconds <= 2 * 3600)) return { error: "The length of this video could not be read." };
  const bytes = await sizeOf(key).catch(() => null);
  if (!bytes) return { error: "The video did not reach the video store. Please send it again." };
  if (bytes > MAX_VIDEO) {
    await removeFile(key);
    return { error: TOO_BIG };
  }
  let old: string | undefined;
  const r = await change(u, id, "course.video", (c) => {
    const l = lessonOf(c, lesson);
    if (!l) return GONE;
    old = l.video[lang]?.key;
    l.video[lang] = { key, seconds: Math.round(seconds * 10) / 10, bytes, at: now(), by: u.name };
    l.minutes = Math.max(1, Math.round(seconds / 60));
  }, lang);
  const unused = r.ok ? old : key;
  if (unused) await removeFile(unused);
  return r;
}

export async function removeVideo(id: string, lesson: string, lang: string): Promise<Result> {
  const u = await staff();
  if (!u) return { error: OFF };
  let key: string | undefined;
  const r = await change(u, id, "course.video.remove", (c) => {
    const l = lessonOf(c, lesson);
    if (!l || !isLocale(lang)) return GONE;
    key = l.video[lang]?.key;
    delete l.video[lang];
  }, lang);
  if (r.ok && key && videosOn()) await removeFile(key);
  return r;
}
