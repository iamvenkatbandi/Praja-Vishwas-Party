import type { Course } from "@/lib/courses";
import { minutesOf } from "@/lib/courses";
import type { Locale } from "@/lib/locales";
import { mayLearn, isUnlocked } from "../actions/learn";
import { certificateByNo, certificatesOf, coursesOn, listCourses, progressOf, type Certificate, type Progress } from "../courses";
import { read, type Member } from "../db";
import { notFound } from "../http";
import { currentLearner } from "../learner";
import { maskName } from "./site";

/* Data for the Courses pages of the website. They hold what one member has learnt, so they are never cached (no "site." name). */

const who = (m: Member | null) => m && { name: m.name, memberNo: m.memberNo, verified: m.status === "verified" };
const visible = (c: Course, m: Member | null, mine: Record<string, Progress>) =>
  (c.status === "soon" || c.status === "open" || !!mine[c.id]) && (!c.only.length || (!!m && c.only.includes(m.memberNo)));

const paper = (x: Certificate) => ({ no: x.no, title: x.title, lessons: x.lessons, issuedAt: x.issuedAt });

export const learnViews = {
  "learn.courses": async () => {
    if (!(await coursesOn())) return { me: null, courses: [] };
    const [all, m] = await Promise.all([listCourses(), currentLearner()]);
    const [mine, certificates]: [Record<string, Progress>, Certificate[]] = m ? await Promise.all([progressOf(m.id), certificatesOf(m.id)]) : [{}, []];
    return {
      me: who(m),
      courses: all.filter((c) => visible(c, m, mine)).map((c) => {
        const p = mine[c.id];
        return {
          id: c.id, level: c.level, title: c.title, about: c.about, open: c.status === "open", closed: c.status === "closed", lessons: c.lessons.length, minutes: minutesOf(c),
          done: c.lessons.filter((l) => p?.lessons[l.id]?.done).length, passed: !!p?.passed, certificate: certificates.some((x) => x.courseId === c.id),
        };
      }),
    };
  },

  "learn.course": async (q: URLSearchParams) => {
    if (!(await coursesOn())) notFound();
    const [all, m] = await Promise.all([listCourses(), currentLearner()]);
    const mine: Record<string, Progress> = m ? await progressOf(m.id) : {};
    const c = all.find((x) => x.id === q.get("id"));
    if (!c || !visible(c, m, mine)) notFound();
    const p = mine[c.id];
    const certificate = m && (await certificatesOf(m.id)).find((x) => x.courseId === c.id);
    return {
      me: who(m),
      course: {
        id: c.id, level: c.level, title: c.title, about: c.about, open: c.status === "open", closed: c.status === "closed", minutes: minutesOf(c), may: !!m && mayLearn(c, m),
        lessons: c.lessons.map((l, i) => {
          const x = p?.lessons[l.id];
          const share = (["te", "en"] as Locale[]).map((k) => (l.video[k] && x?.heard[k]?.key === l.video[k]!.key ? x.heard[k]!.at / l.video[k]!.seconds : 0));
          return {
            id: l.id, title: l.title, about: l.about, minutes: l.minutes, langs: (["te", "en"] as Locale[]).filter((k) => l.video[k]),
            open: isUnlocked(c, p, i), listened: !!x?.listened, done: !!x?.done, heard: x?.listened ? 1 : Math.min(1, Math.max(...share)),
          };
        }),
      },
      test: { open: !!p && !!c.lessons.length && isUnlocked(c, p, c.lessons.length), tries: p?.tests ?? 0, passed: p?.passed, score: p?.score },
      certificate: certificate ? paper(certificate) : null,
    };
  },

  /** The check page behind the QR code on a certificate. Shows only the first letters of the name. */
  "learn.certificate": async (q: URLSearchParams) => {
    const no = (q.get("no") || "").trim().toUpperCase().slice(0, 30);
    if (!no) return { result: null };
    const x = (await coursesOn()) ? await certificateByNo(no) : null;
    // A certificate belongs to a member: it is good as long as the membership is.
    const m = x && (await read((db) => db.members.find((y) => y.id === x.memberId && y.status === "verified")));
    if (!x || !m) return { result: { no, found: false as const } };
    return { result: { no: x.no, found: true as const, title: x.title, issuedAt: x.issuedAt, name: maskName(m.name) } };
  },
};
