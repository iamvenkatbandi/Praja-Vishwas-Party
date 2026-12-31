import { missing, minutesOf, testPool } from "@/lib/courses";
import { can, requireAdmin } from "../auth";
import { countLearners, coursesOn, coursesWithFirst, getCourse, learnersOf } from "../courses";
import { read } from "../db";
import { notFound, redirect } from "../http";
import { videosOn, watchLink } from "../videos";

/* Courses in the control room, for the Training Team and the founder. */

async function staff() {
  const u = await requireAdmin();
  if (!can.courses(u)) redirect("/admin?denied=1");
  return u;
}

export const courseViews = {
  "admin.courses": async () => {
    const u = await staff();
    if (!(await coursesOn())) return { on: false, videos: videosOn(), canOpen: can.openCourses(u), courses: [] };
    const [all, counts] = await Promise.all([coursesWithFirst(), countLearners()]);
    return {
      on: true, videos: videosOn(), canOpen: can.openCourses(u),
      courses: all.map((c) => ({
        id: c.id, level: c.level, title: c.title, status: c.status, lessons: c.lessons.length, minutes: minutesOf(c), only: c.only.length,
        videos: c.lessons.filter((l) => l.video.te || l.video.en).length, questions: testPool(c).length,
        ...(counts[c.id] ?? { started: 0, passed: 0, certificates: 0 }),
      })),
    };
  },

  "admin.course": async (q: URLSearchParams) => {
    const u = await staff();
    const c = (await coursesOn()) ? await getCourse(q.get("id") || "") : null;
    if (!c) notFound();
    const [learners, counts] = await Promise.all([learnersOf(c.id), countLearners()]);
    const members = await read((db) => new Map(db.members.map((m) => [m.id, m])));
    return {
      course: c, missing: missing(c), videos: videosOn(), canOpen: can.openCourses(u),
      counts: counts[c.id] ?? { started: 0, passed: 0, certificates: 0 },
      learners: learners.flatMap(({ memberId, data, at }) => {
        const m = members.get(memberId);
        return m ? [{ name: m.name, memberNo: m.memberNo, district: m.district, verified: m.status === "verified", done: c.lessons.filter((l) => data.lessons[l.id]?.done).length, tests: data.tests, score: data.score, passed: data.passed, at }] : [];
      }),
    };
  },

  /** A link to watch one film in the control room. */
  "admin.courseVideo": async (q: URLSearchParams) => {
    await staff();
    const c = await getCourse(q.get("id") || "");
    const v = c?.lessons.find((l) => l.id === q.get("lesson"))?.video[q.get("lang") === "en" ? "en" : "te"];
    if (!v || !videosOn()) notFound();
    return { url: await watchLink(v.key, 3600) };
  },
};
