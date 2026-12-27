import { z } from "zod";
import { can, requireAdmin } from "../auth";
import { newId, now, type AdminUser } from "../db";
import { examsOn, students } from "../students";
import { wingCases } from "../wing-cases";
import { NO, OUTSIDE, holdsPrivate, isDay, keys, placeIn, s, type WingResult } from "../wing-forms";
import { wingsOn } from "../wing-work";
import {
  callers, collegeKey, collegeRules, dateKinds, examKey, inStudentArea, isPrivate, keepDays, studentAccess, studentCanHold, studentField, studentManage, studentPaused, studentStateHead, studentTypes, teamAllowed,
  type College, type StudentCase, type StudentDate, type StudentType,
} from "@/lib/students";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { mobileSchema } from "@/lib/validation";
import { PRIVATE_NUMBER, electionKey, type WingState } from "@/lib/wing-work";

/* The Students Wing's daily work. What every wing does with a problem is in server/wing-cases.ts. */

const EXAMS = "It is exam time in this state. Only study help now: party work starts again after the exams.";

async function me(): Promise<AdminUser | null> {
  const u = await requireAdmin();
  return can.students(u) && (await wingsOn()) ? u : null;
}

const cases = wingCases<StudentCase>({
  key: "students", name: "Students Wing", prefix: "ST", counter: "students", me, placeRole: "students_place",
  store: { get: (id) => students.get("case", id), put: (c) => students.put("case", c), update: (id, change) => students.update("case", id, change), storeFile: students.storeFile, deleteFile: students.deleteFile },
  rules: { access: studentAccess, manage: studentManage, canHold: studentCanHold },
  isClosed: isPrivate,
  forget: (c) => ({ title: studentTypes[c.type], others: [], college: undefined }),
});
const { log, line, change, nextNo } = cases;
export const giveStudentCase = async (fd: FormData) => cases.give(fd);
export const addStudentLine = async (fd: FormData) => cases.addLine(fd);
export const answerStudentCase = async (fd: FormData) => cases.answer(fd);
export const closeStudentCase = async (fd: FormData) => cases.close(fd);
export const reopenStudentCase = async (fd: FormData) => cases.reopen(fd);
export const eraseStudentPerson = async (fd: FormData) => cases.erase(fd);
export const addStudentFile = async (fd: FormData) => cases.addFile(fd);
export const removeStudentFile = async (fd: FormData) => cases.removeFile(fd);

/* ---------- help calls and private help ---------- */

const TEXTS = ["title", "summary", "name", "college"];

/** Whether names are not taken for this kind of help now, because an election is on. */
const paused = async (state: string, type: StudentType) => studentPaused.includes(type) && !!(await students.get("setting", electionKey(state as WingState)))?.on;
const PAUSED = "Election time is on in this state. No names are taken for fee money and scholarships until it is over. Tell the person which office to go to.";

/** The person whose name is kept: a student of 18 or older, or the parent of a younger one, who agreed. */
function personIn(fd: FormData) {
  const who = z.enum(["student", "parent"]).safeParse(s(fd, "who", 10));
  if (!who.success) return { error: "Choose if this is a student of 18 or older, or a parent." };
  if (s(fd, "agreed", 5) !== "on" || s(fd, "adult", 5) !== "on") return { error: "Tick both boxes first: the person is 18 or older, and agreed." };
  const name = s(fd, "name", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!name || !mobile.success) return { error: "Write the person's name and 10-digit mobile number." };
  if (holdsPrivate(fd, "name")) return { error: PRIVATE_NUMBER };
  return { who: who.data, name, mobile: mobile.data };
}

/** The words of a record. A private one gets no title of its own, so that nothing about it can show in a list. */
function wordsIn(fd: FormData, type: StudentType) {
  const title = isPrivate({ type }) ? studentTypes[type] : s(fd, "title", 120);
  const college = s(fd, "college", 120) || undefined;
  if (title.length < 3) return { error: "Write in a few words what happened." };
  if (!college && !isPrivate({ type })) return { error: "Write the college." };
  if (holdsPrivate(fd, ...TEXTS)) return { error: PRIVATE_NUMBER };
  return { title, college, summary: s(fd, "summary", 2000) };
}

/** Writes down a call, after the person agreed. */
export async function addStudentCase(fd: FormData): Promise<WingResult> {
  const u = await me();
  const type = z.enum(keys(studentTypes)).safeParse(s(fd, "type", 20));
  if (!u) return { error: NO };
  if (!type.success) return { error: "Choose what the problem is about." };
  const closed = isPrivate({ type: type.data });
  if (u.role === "students_care" && !closed) return { error: NO };
  const person = personIn(fd);
  if ("error" in person) return { error: person.error! };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inStudentArea(u, place)) return { error: OUTSIDE };
  if (await paused(place.state, type.data)) return { error: PAUSED };
  const words = wordsIn(fd, type.data);
  if ("error" in words) return { error: words.error! };
  const t = now();
  // A constituency coordinator who writes down a help call has the work at once.
  const own = u.role === "students_place" && !closed;
  const c: StudentCase = {
    ...place, ...words, ...person, id: newId(), caseNo: await nextNo(u, "call"), type: type.data, others: [],
    agreedAt: t, status: own ? "given" : "new", holderId: own ? u.id : undefined, nextDate: own ? dayIST() : undefined, nextWhat: own ? "First step" : undefined,
    diary: [{ id: newId(), at: t, by: u.name, text: "Call written down. The person agreed that we keep their name and number." }], files: [], createdAt: t, createdBy: u.name, updatedAt: t,
  };
  await students.put("case", c);
  // The helpline that writes down a private call cannot open it afterwards.
  return { ok: true, id: studentAccess(u, c) ? c.id : undefined };
}

/** Corrects the place, the words and who the person is. */
export async function editStudentCase(fd: FormData): Promise<WingResult> {
  const who = z.enum(keys(callers)).safeParse(s(fd, "who", 10));
  if (!who.success) return { error: "Choose if this is a student of 18 or older, or a parent." };
  return change(fd, "manage", "edit", (c, u) => {
    const place = placeIn(fd, u, {});
    if ("error" in place) return place.error;
    if (!inStudentArea(u, place)) return OUTSIDE;
    const words = wordsIn(fd, c.type);
    if ("error" in words) return words.error;
    Object.assign(c, place, words, { who: who.data });
    line(c, u, "Details corrected.");
  });
}

/** One more person of the same college with the same problem. Private problems are never shared. */
export async function joinStudentCase(fd: FormData): Promise<WingResult> {
  const person = personIn(fd);
  if ("error" in person) return { error: person.error! };
  const c = await students.get("case", s(fd, "id", 40));
  if (c && (await paused(c.state, c.type))) return { error: PAUSED };
  return change(fd, "desk", "join", (x, u) => {
    if (isPrivate(x)) return NO;
    if (x.mobile === person.mobile || x.others.some((o) => o.mobile === person.mobile)) return "This number is already in this record.";
    if (x.others.length >= 200) return "This record already has 200 people.";
    x.others.push({ ...person, id: newId(), agreedAt: now(), by: u.name });
    line(x, u, "One more person with the same problem was added.");
  });
}

/** Takes one of them out, for good. */
export const leaveStudentCase = async (fd: FormData): Promise<WingResult> =>
  change(fd, "manage", "leave", (c, u) => {
    const other = s(fd, "other", 40);
    if (!c.others.some((o) => o.id === other)) return "This person was not found.";
    c.others = c.others.filter((o) => o.id !== other);
    line(c, u, "One person was taken out of this record.");
  }, true);

/** The Grievance desk passes a complaint about studies to the wing. The person keeps the same ticket number. */
export async function passToStudents(fd: FormData): Promise<WingResult> {
  const u = await requireAdmin();
  if (!can.grievances(u) || !(await wingsOn())) return { error: NO };
  const type = z.enum(keys(studentTypes)).safeParse(s(fd, "type", 20));
  if (!type.success) return { error: "Choose what the problem is about." };
  return cases.takeComplaint(fd, u, "విద్యార్థి", async (state) => (await paused(state, type.data)) && PAUSED, {
    title: isPrivate({ type: type.data }) ? studentTypes[type.data] : `${studentTypes[type.data]}, from the Grievance desk`, type: type.data, who: "ask", others: [],
  });
}

/* ---------- last dates ---------- */

const mayDate = (u: AdminUser, d: Pick<StudentDate, "state">) => (d.state === "both" ? studentStateHead(u, "AP") && studentStateHead(u, "TG") : studentStateHead(u, d.state));

export async function saveStudentDate(fd: FormData): Promise<WingResult> {
  const u = await me();
  if (!u) return { error: NO };
  const v = z.object({ kind: z.enum(keys(dateKinds), "Choose what it is for."), state: z.enum(["AP", "TG", "both"], "Choose the state.") }).safeParse({ kind: s(fd, "kind", 20), state: u.scopeState || s(fd, "state", 5) });
  if (!v.success) return { error: v.error.issues[0].message };
  if (!mayDate(u, v.data)) return { error: NO };
  const title = s(fd, "title", 160);
  const lastDay = s(fd, "lastDay", 10);
  const link = s(fd, "link", 500);
  if (title.length < 3) return { error: "Write what the date is for." };
  if (!isDay(lastDay) || daysTo(lastDay) < 0 || daysTo(lastDay) > 400) return { error: "The last date must be today or later." };
  if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test(link) || !URL.canParse(link)) return { error: "Paste the address of the official page. It starts with https://" };
  if (s(fd, "looked", 5) !== "on") return { error: "Look at the official page first, then tick the box." };
  const id = s(fd, "id", 40);
  const t = now();
  const words = { ...v.data, title, titleTe: s(fd, "titleTe", 160) || undefined, lastDay, link, checkedAt: t, checkedBy: u.name, updatedAt: t };
  if (!id) await students.put("date", { ...words, id: newId(), createdAt: t });
  else {
    const r = await students.update("date", id, (d) => {
      if (!mayDate(u, d)) return NO;
      Object.assign(d, words);
    });
    if ("error" in r) return r;
  }
  await log(u, "date", v.data.state);
  return { ok: true };
}

/** Somebody looked at the official page again, and the date is still the same. */
export async function checkStudentDate(fd: FormData): Promise<WingResult> {
  const u = await me();
  if (!u) return { error: NO };
  const r = await students.update("date", s(fd, "id", 40), (d) => {
    if (!mayDate(u, d)) return NO;
    d.checkedAt = now();
    d.checkedBy = u.name;
  });
  if ("error" in r) return r;
  await log(u, "date.check", r.record.state);
  return { ok: true };
}

export async function deleteStudentDate(fd: FormData): Promise<WingResult> {
  const u = await me();
  const id = s(fd, "id", 40);
  const d = u && (await students.get("date", id));
  if (!u || !d || !mayDate(u, d)) return { error: NO };
  await students.remove("date", id);
  await log(u, "date.delete", d.state);
  return { ok: true };
}

/* ---------- colleges ---------- */

const mayField = async () => {
  const u = await me();
  return u && studentField(u) ? u : null;
};
const yearIn = (fd: FormData, k: string) => {
  const y = Number(s(fd, k, 4));
  const from = +dayIST().slice(0, 4);
  return Number.isInteger(y) && y >= from && y <= from + 7 ? y : undefined;
};

/** Keeps a college. A team is added only when the college's own rule on student groups is known and allows it. */
export async function saveCollege(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inStudentArea(u, place)) return { error: OUTSIDE };
  if (await examsOn(place.state)) return { error: EXAMS };
  const name = s(fd, "name", 120);
  const rule = z.enum(keys(collegeRules)).safeParse(s(fd, "rule", 10));
  if (name.length < 3) return { error: "Write the name of the college." };
  if (!rule.success) return { error: "Choose the college's own rule on student groups." };
  if (holdsPrivate(fd, "name", "ruleNote", "leader", "standIn")) return { error: PRIVATE_NUMBER };
  let team: Partial<College> = {};
  const leader = s(fd, "leader", 100);
  const standIn = s(fd, "standIn", 100);
  if (leader || standIn) {
    if (!teamAllowed(rule.data)) return { error: rule.data === "no" ? "This college does not allow student groups, so no team is added there. Its students can still call the helpline." : "Ask the college's own rule first. Then add the team." };
    if (!leader) return { error: "Write the leader first, then the stand-in." };
    const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
    const standInMobile = mobileSchema.safeParse(s(fd, "standInMobile", 20));
    const passOut = yearIn(fd, "passOut");
    const standInPassOut = yearIn(fd, "standInPassOut");
    if (!mobile.success) return { error: "Write the leader's 10-digit mobile number." };
    if (!passOut) return { error: "Choose the year the leader passes out." };
    if (standIn && (!standInMobile.success || !standInPassOut)) return { error: "Write the stand-in's 10-digit mobile number and the year they pass out." };
    if (s(fd, "agreed", 5) !== "on") return { error: "Ask first if they are 18 or older and agree, then tick the box." };
    const [people, women] = ["people", "women"].map((k) => (/^\d{1,3}$/.test(s(fd, k, 4)) ? Number(s(fd, k, 4)) : undefined));
    if (!people) return { error: "Write how many people are in the team, with the leader." };
    if (women !== undefined && women > people) return { error: "More women than people in the team: check the numbers." };
    team = { leader, mobile: mobile.data, passOut, people, women, ...(standIn && { standIn, standInMobile: standInMobile.data, standInPassOut }) };
  }
  const id = s(fd, "id", 40);
  const words = { ...place, name, rule: rule.data, ruleNote: s(fd, "ruleNote", 300) || undefined };
  if ((await students.list("college")).some((c) => c.id !== id && collegeKey(c) === collegeKey(words))) return { error: "This college is already in the list. Change that one." };
  const t = now();
  if (!id) await students.put("college", { ...words, ...team, id: newId(), days: leader ? [dayIST()] : [], createdAt: t, updatedAt: t });
  else {
    const r = await students.update("college", id, (c) => {
      if (!inStudentArea(u, c)) return NO;
      const none = { leader: undefined, mobile: undefined, passOut: undefined, people: undefined, women: undefined, standIn: undefined, standInMobile: undefined, standInPassOut: undefined };
      // A new leader starts with a new list of days.
      const days = !leader ? [] : c.leader ? c.days : [dayIST()];
      Object.assign(c, words, none, team, { days, updatedAt: t });
    });
    if ("error" in r) return r;
  }
  await log(u, "college", place.district);
  return { ok: true };
}

const changeCollege = async (fd: FormData, action: string, edit: (c: College) => string | void): Promise<WingResult> => {
  const u = await mayField();
  const c = u && (await students.get("college", s(fd, "id", 40)));
  if (!u || !c) return { error: NO };
  if (await examsOn(c.state)) return { error: EXAMS };
  const r = await students.update("college", c.id, (x) => {
    if (!inStudentArea(u, x)) return NO;
    const error = edit(x);
    if (error) return error;
    x.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.district);
  return { ok: true };
};

/** Somebody of the wing spoke to this college's leader today. */
export const spokeCollege = async (fd: FormData) => changeCollege(fd, "college.spoke", (c) => {
  if (!c.leader) return "This college has no leader yet.";
  c.days = keepDays(c.days);
});

/** The stand-in becomes the leader. The old leader's name and number are removed. */
export const collegeStandIn = async (fd: FormData) => changeCollege(fd, "college.stand_in", (c) => {
  if (!c.standIn) return "This college has no stand-in yet.";
  Object.assign(c, { leader: c.standIn, mobile: c.standInMobile, passOut: c.standInPassOut, standIn: undefined, standInMobile: undefined, standInPassOut: undefined });
});

const removeKind = async (fd: FormData, kind: "college" | "voters"): Promise<WingResult> => {
  const u = await mayField();
  const id = s(fd, "id", 40);
  const r = u && (await students.get(kind, id));
  if (!u || !r || !inStudentArea(u, r)) return { error: NO };
  await students.remove(kind, id);
  await log(u, `${kind}.delete`, r.district);
  return { ok: true };
};
export const deleteCollege = async (fd: FormData) => removeKind(fd, "college");
export const deleteVoterHelp = async (fd: FormData) => removeKind(fd, "voters");

/* ---------- new voters ---------- */

/** How many students were helped with the voter form on one day. No names. */
export async function addVoterHelp(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inStudentArea(u, place)) return { error: OUTSIDE };
  if (await examsOn(place.state)) return { error: EXAMS };
  const day = s(fd, "day", 10);
  const helped = Number(s(fd, "helped", 5));
  if (!isDay(day) || daysTo(day) > 0 || daysTo(day) < -60) return { error: "Check the day." };
  if (!Number.isInteger(helped) || helped < 1 || helped > 5000) return { error: "Write how many students were helped." };
  if (holdsPrivate(fd, "college")) return { error: PRIVATE_NUMBER };
  await students.put("voters", { ...place, id: newId(), college: s(fd, "college", 120) || undefined, day, helped, by: u.name, createdAt: now() });
  await log(u, "voters", place.district);
  return { ok: true };
}

/* ---------- election time and exam time ---------- */

export async function setStudentElection(fd: FormData): Promise<WingResult> {
  const u = await me();
  const state = z.enum(["AP", "TG"]).safeParse(s(fd, "state", 5));
  if (!u || !state.success || !studentStateHead(u, state.data)) return { error: NO };
  const on = s(fd, "on", 5) === "yes";
  await students.put("setting", { id: electionKey(state.data), on, at: now(), by: u.name });
  await log(u, on ? "election.on" : "election.off", states[state.data].en);
  return { ok: true };
}

/** on, off, or auto: February to April. */
export async function setStudentExams(fd: FormData): Promise<WingResult> {
  const u = await me();
  const v = z.object({ state: z.enum(["AP", "TG"]), exams: z.enum(["auto", "on", "off"]) }).safeParse({ state: s(fd, "state", 5), exams: s(fd, "exams", 5) });
  if (!u || !v.success || !studentStateHead(u, v.data.state)) return { error: NO };
  const id = examKey(v.data.state);
  if (v.data.exams === "auto") await students.remove("setting", id);
  else await students.put("setting", { id, on: v.data.exams === "on", at: now(), by: u.name });
  await log(u, `exams.${v.data.exams}`, states[v.data.state].en);
  return { ok: true };
}
