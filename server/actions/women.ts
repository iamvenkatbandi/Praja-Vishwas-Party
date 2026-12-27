import { z } from "zod";
import { can, requireAdmin } from "../auth";
import { newId, now, read, type AdminUser } from "../db";
import { wingCases } from "../wing-cases";
import { NO, OUTSIDE, holdsPrivate, isDay, keys, pastTime, placeIn, s, type WingResult } from "../wing-forms";
import { noSafety, women, womenOn } from "../women";
import {
  careOpen, careSteps, contestAge, inWomenArea, isWomenPrivate, leaderAims, leaderCourses, meetingKinds, newCare, safeNow, spotKey, womenAccess, womenCallers, womenCanHold, womenField, womenManage, womenPaused, womenStateHead,
  womenTeamKinds, womenTypes, type Care, type WomanLeader, type WomenCase, type WomenMeeting, type WomenTeam, type WomenType,
} from "@/lib/women";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { mobileSchema } from "@/lib/validation";
import { PRIVATE_NUMBER, electionKey, keepActs, type WingState } from "@/lib/wing-work";

/* The Women's Wing's daily work. What every wing does with a problem is in server/wing-cases.ts. */

async function me(): Promise<AdminUser | null> {
  const u = await requireAdmin();
  return can.women(u) && (await womenOn()) ? u : null;
}
const mayField = async () => {
  const u = await me();
  return u && womenField(u) ? u : null;
};

const cases = wingCases<WomenCase>({
  key: "women", name: "Women's Wing", prefix: "WW", counter: "women", me, placeRole: "women_place",
  store: { get: (id) => women.get("case", id), put: (c) => women.put("case", c), update: (id, change) => women.update("case", id, change), storeFile: women.storeFile, deleteFile: women.deleteFile },
  rules: { access: womenAccess, manage: womenManage, canHold: womenCanHold },
  isClosed: isWomenPrivate,
  forget: (c) => ({ title: womenTypes[c.type], others: [], care: undefined }),
  mayClose: (c) => (isWomenPrivate(c) && careOpen(c.care) ? "She is called after 2 days and after 1 month first. If she wants no more calls, mark that step." : undefined),
  noFile: (c) => (isWomenPrivate(c) ? "A private record keeps no photos or papers. She keeps them herself." : undefined),
  // She is called again from the start.
  onReopen: (c) => void (c.care = isWomenPrivate(c) ? { ...newCare(now()), callWhen: c.care?.callWhen, callSay: c.care?.callSay, opened: c.care?.opened ?? [] } : undefined),
});
const { log, line, change, nextNo } = cases;
export const giveWomenCase = async (fd: FormData) => cases.give(fd);
export const addWomenLine = async (fd: FormData) => cases.addLine(fd);
export const answerWomenCase = async (fd: FormData) => cases.answer(fd);
export const closeWomenCase = async (fd: FormData) => cases.close(fd);
export const reopenWomenCase = async (fd: FormData) => cases.reopen(fd);
export const eraseWoman = async (fd: FormData) => cases.erase(fd);
export const addWomenFile = async (fd: FormData) => cases.addFile(fd);
export const removeWomenFile = async (fd: FormData) => cases.removeFile(fd);

/** A whole number from a box, or undefined when it is empty, not a number or too big. */
const count = (fd: FormData, k: string, max: number) => {
  const v = s(fd, k, 6);
  return /^\d{1,5}$/.test(v) && Number(v) <= max ? Number(v) : undefined;
};
/** A day that is over, or today, at most `back` days ago. */
const dayIn = (fd: FormData, k: string, back: number) => {
  const day = s(fd, k, 10);
  return isDay(day) && daysTo(day) <= 0 && daysTo(day) >= -back ? day : undefined;
};

/* ---------- help calls ---------- */

/** Whether names are not taken for this kind of help now, because an election is on. */
const paused = async (state: string, type: WomenType) => womenPaused.includes(type) && !!(await women.get("setting", electionKey(state as WingState)))?.on;
const PAUSED = "Election time is on in this state. No names are taken for savings groups and small businesses until it is over. Tell her which office to go to.";

/** The person whose name is kept: a woman of 18 or older, or the parent of a girl, who agreed. */
function personIn(fd: FormData, closed: boolean) {
  const who = z.enum(["self", "parent"]).safeParse(s(fd, "who", 10));
  if (!who.success) return { error: "Choose if this is a woman of 18 or older, or the parent of a girl." };
  if (closed && who.data !== "self") return { error: "She is below 18, so nothing is written here. Call the police on 112 or the child helpline 1098 now." };
  if (s(fd, "agreed", 5) !== "on" || s(fd, "adult", 5) !== "on") return { error: "Tick both boxes first: the person is 18 or older, and agreed." };
  const name = s(fd, "name", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!name || !mobile.success) return { error: "Write the name and 10-digit mobile number." };
  if (holdsPrivate(fd, "name")) return { error: PRIVATE_NUMBER };
  return { who: who.data, name, mobile: mobile.data };
}

/** The words of a record. A private one gets no title of its own, so that nothing about it can show in a list. */
function wordsIn(fd: FormData, type: WomenType) {
  const title = isWomenPrivate({ type }) ? womenTypes[type] : s(fd, "title", 120);
  if (title.length < 3) return { error: "Write the problem in a few words." };
  if (holdsPrivate(fd, "title", "summary")) return { error: PRIVATE_NUMBER };
  return { title, summary: s(fd, "summary", 2000) };
}

/** When and how to phone her, in her own wish. */
const callIn = (fd: FormData) => ({ callWhen: s(fd, "callWhen", 160) || undefined, callSay: s(fd, "callSay", 200) || undefined });

/** Writes down a call, after she agreed. */
export async function addWomenCase(fd: FormData): Promise<WingResult> {
  const u = await me();
  const type = z.enum(keys(womenTypes)).safeParse(s(fd, "type", 20));
  if (!u) return { error: NO };
  if (!type.success) return { error: "Choose what the problem is about." };
  const closed = isWomenPrivate({ type: type.data });
  if (u.role === "women_safety" && !closed) return { error: NO };
  const safe = z.enum(keys(safeNow)).safeParse(s(fd, "safe", 5));
  if (closed && !safe.success) return { error: "Ask first if she is safe now." };
  const person = personIn(fd, closed);
  if ("error" in person) return { error: person.error! };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inWomenArea(u, place)) return { error: OUTSIDE };
  const none = closed && (await noSafety(place));
  if (none) return { error: none };
  if (await paused(place.state, type.data)) return { error: PAUSED };
  const words = wordsIn(fd, type.data);
  if ("error" in words) return { error: words.error! };
  if (closed && holdsPrivate(fd, "callWhen", "callSay")) return { error: PRIVATE_NUMBER };
  const t = now();
  const care: Care | undefined = closed ? { ...newCare(), ...callIn(fd), safe: { now: safe.data!, at: t, by: u.name } } : undefined;
  // A constituency coordinator who writes down a help call has the work at once.
  const own = u.role === "women_place" && !closed;
  const c: WomenCase = {
    ...place, ...words, ...person, id: newId(), caseNo: await nextNo(u, "call"), type: type.data, others: [], care,
    agreedAt: t, status: own ? "given" : "new", holderId: own ? u.id : undefined, nextDate: own ? dayIST() : undefined, nextWhat: own ? "First step" : undefined,
    diary: [{ id: newId(), at: t, by: u.name, text: `Call written down. The person agreed that we keep the name and number.${care ? ` Is she safe: ${safeNow[care.safe!.now].toLowerCase()}.` : ""}` }],
    files: [], createdAt: t, createdBy: u.name, updatedAt: t,
  };
  await women.put("case", c);
  // The help desk that writes down a private call cannot open it afterwards.
  return { ok: true, id: womenAccess(u, c) ? c.id : undefined };
}

/** Corrects the place, the words and who the person is. */
export async function editWomenCase(fd: FormData): Promise<WingResult> {
  const who = z.enum(keys(womenCallers)).safeParse(s(fd, "who", 10));
  if (!who.success) return { error: "Choose whose name is written here." };
  return change(fd, "manage", "edit", (c, u) => {
    if (isWomenPrivate(c) && who.data === "parent") return "Nothing about a girl below 18 is kept in private help. Call 112 or 1098, then remove the details on this page.";
    const place = placeIn(fd, u, {});
    if ("error" in place) return place.error;
    if (!inWomenArea(u, place)) return OUTSIDE;
    const words = wordsIn(fd, c.type);
    if ("error" in words) return words.error;
    Object.assign(c, place, words, { who: who.data });
    line(c, u, "Details corrected.");
  });
}

/** One more woman with the same problem. Private problems are never shared. */
export async function joinWomenCase(fd: FormData): Promise<WingResult> {
  const person = personIn(fd, false);
  if ("error" in person) return { error: person.error! };
  const c = await women.get("case", s(fd, "id", 40));
  if (c && (await paused(c.state, c.type))) return { error: PAUSED };
  return change(fd, "desk", "join", (x, u) => {
    if (isWomenPrivate(x)) return NO;
    if (x.mobile === person.mobile || x.others.some((o) => o.mobile === person.mobile)) return "This number is already in this record.";
    if (x.others.length >= 200) return "This record already has 200 people.";
    x.others.push({ ...person, id: newId(), agreedAt: now(), by: u.name });
    line(x, u, "One more woman with the same problem was added.");
  });
}

/** Takes one of them out, for good. */
export const leaveWomenCase = async (fd: FormData): Promise<WingResult> =>
  change(fd, "manage", "leave", (c, u) => {
    const other = s(fd, "other", 40);
    if (!c.others.some((o) => o.id === other)) return "This person was not found.";
    c.others = c.others.filter((o) => o.id !== other);
    line(c, u, "One person was taken out of this record.");
  }, true);

/** The Grievance desk passes a complaint of a woman to the wing. She keeps the same ticket number. */
export async function passToWomen(fd: FormData): Promise<WingResult> {
  const u = await requireAdmin();
  if (!can.grievances(u) || !(await womenOn())) return { error: NO };
  const type = z.enum(keys(womenTypes)).safeParse(s(fd, "type", 20));
  if (!type.success) return { error: "Choose what the problem is about." };
  const closed = isWomenPrivate({ type: type.data });
  const g = closed ? await read((db) => db.grievances.find((x) => x.id === s(fd, "id", 60))) : undefined;
  return cases.takeComplaint(fd, u, "మహిళా", async (state) => ((await paused(state, type.data)) && PAUSED) || (!!g && (await noSafety({ state, district: g.district }))) || false, {
    title: closed ? womenTypes[type.data] : `${womenTypes[type.data]}, from the Grievance desk`, type: type.data, who: "ask", others: [], care: closed ? newCare(now()) : undefined,
  });
}

/* ---------- private help ---------- */

/** Changes what only a private record keeps. Only the Safety in-charges, the President and the Founder reach it. */
const changeCare = (fd: FormData, action: string, edit: (care: Care, c: WomenCase, u: AdminUser) => string | void) =>
  change(fd, "full", action, (c, u) => {
    if (!isWomenPrivate(c)) return NO;
    c.care ??= newCare();
    const error = edit(c.care, c, u);
    if (error) return error;
    c.status = "active";
  });

/** The first question of every call: is she safe now? */
export async function setWomenSafe(fd: FormData): Promise<WingResult> {
  const safe = z.enum(keys(safeNow)).safeParse(s(fd, "safe", 5));
  if (!safe.success) return { error: "Choose if she is safe now." };
  return changeCare(fd, "safe", (care, c, u) => {
    care.safe = { now: safe.data, at: now(), by: u.name };
    line(c, u, `Is she safe: ${safeNow[safe.data].toLowerCase()}.`);
  });
}

/** When it is safe to phone her, and what to say if somebody else picks up. */
export async function setWomenCall(fd: FormData): Promise<WingResult> {
  if (holdsPrivate(fd, "callWhen", "callSay")) return { error: PRIVATE_NUMBER };
  return changeCare(fd, "call", (care) => void Object.assign(care, callIn(fd)));
}

/** One step is done, or she does not want it. The two later calls follow from the day somebody listened to her. */
export async function markCareStep(fd: FormData): Promise<WingResult> {
  const step = z.enum(keys(careSteps)).safeParse(s(fd, "step", 10));
  if (!step.success) return { error: "Choose the step." };
  const no = s(fd, "no", 5) === "yes";
  const at = no ? now() : pastTime(fd, "at");
  if (!at) return { error: "Check the day and the time." };
  if (no && (step.data === "listen" || step.data === "guide")) return { error: "Only she can say no to going together and to later calls." };
  return changeCare(fd, "step", (care, c, u) => {
    if (step.data !== "listen" && !care.steps.listen) return "Listen to her first.";
    if (step.data === "again" && !care.steps.back) return "The call after 2 days comes first.";
    if (step.data !== "listen" && at < care.steps.listen!.at) return "This is before the day somebody listened to her. Check the time.";
    care.steps[step.data] = { at, by: u.name, no: no || undefined };
    // No more calls means none at all.
    if (no && step.data === "back") care.steps.again = { at, by: u.name, no: true };
    line(c, u, no ? (step.data === "go" ? "She does not want anybody to go with her." : "She wants no more calls.") : `${careSteps[step.data]}: done.`);
  });
}

/** Takes a step back that was marked by mistake, with the later ones that depend on it. */
export async function unmarkCareStep(fd: FormData): Promise<WingResult> {
  const step = z.enum(keys(careSteps)).safeParse(s(fd, "step", 10));
  if (!step.success) return { error: "Choose the step." };
  return changeCare(fd, "step.undo", (care, c, u) => {
    if (!care.steps[step.data]) return "This step is not marked.";
    if (step.data === "listen") care.steps = {};
    else {
      delete care.steps[step.data];
      if (step.data === "back") delete care.steps.again;
    }
    line(c, u, `${careSteps[step.data]}: marked by mistake, taken back.`);
  });
}

/* ---------- meetings ---------- */

/** The village, ward or booth in a form. */
function spotIn(fd: FormData, u: AdminUser, kind: WomenTeam["kind"]) {
  const village = kind === "village";
  const place = placeIn(fd, u, village ? { mandal: true, village: true } : {});
  if ("error" in place) return place;
  if (!inWomenArea(u, place)) return { error: OUTSIDE };
  const name = village ? undefined : s(fd, "name", 80);
  if (!village && !name) return { error: kind === "ward" ? "Write the town and the ward." : "Write the number of the booth." };
  if (holdsPrivate(fd, "name")) return { error: PRIVATE_NUMBER };
  return { ...place, kind, name, mandal: village ? place.mandal : "", village: village ? place.village : undefined };
}

export async function saveWomenMeeting(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const kind = z.enum(keys(meetingKinds)).safeParse(s(fd, "kind", 10));
  if (!kind.success) return { error: "Choose village or town ward." };
  const day = s(fd, "day", 10);
  if (!isDay(day) || Math.abs(daysTo(day)) > 366) return { error: "Choose the date." };
  const topic = s(fd, "topic", 120);
  if (topic.length < 3) return { error: "Write the topic." };
  if (holdsPrivate(fd, "topic", "spot")) return { error: PRIVATE_NUMBER };
  const spot = spotIn(fd, u, kind.data);
  if ("error" in spot) return { error: spot.error };
  const id = s(fd, "id", 40);
  if ((await women.list("meeting")).some((m) => m.id !== id && m.day === day && spotKey(m) === spotKey(spot))) return { error: "This place already has a meeting on that date." };
  const t = now();
  const words = { ...spot, kind: kind.data, day, topic, spot: s(fd, "spot", 120) || undefined, updatedAt: t };
  if (!id) await women.put("meeting", { ...words, id: newId(), status: "planned", by: u.name, createdAt: t });
  else {
    const r = await women.update("meeting", id, (m) => {
      if (!inWomenArea(u, m)) return NO;
      if (m.status === "held" && daysTo(day) > 0) return "This meeting was held, so its date cannot be later than today.";
      Object.assign(m, words, m.status === "missed" && m.day !== day && { status: "planned" });
    });
    if ("error" in r) return r;
  }
  await log(u, "meeting", spot.district);
  return { ok: true };
}

/** Whether the meeting was held, and how many came. No names. */
export async function endWomenMeeting(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const held = s(fd, "held", 5) === "yes";
  const came = count(fd, "came", 9999);
  if (held && !came) return { error: "Write how many women came." };
  const r = await women.update("meeting", s(fd, "id", 40), (m: WomenMeeting) => {
    if (!inWomenArea(u, m)) return NO;
    if (daysTo(m.day) > 0) return "This meeting is still to come.";
    Object.assign(m, { status: held ? "held" : "missed", came: held ? came : undefined, updatedAt: now() });
  });
  if ("error" in r) return r;
  await log(u, held ? "meeting.held" : "meeting.missed", r.record.district);
  return { ok: true };
}

/* ---------- women who want to contest ---------- */

export async function saveWomanLeader(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const aim = z.enum(keys(leaderAims)).safeParse(s(fd, "aim", 10));
  if (!aim.success) return { error: "Choose the seat she wants to contest." };
  if (s(fd, "agreed", 5) !== "on" || s(fd, "fit", 5) !== "on") return { error: `Tick both boxes first: she agreed, she is ${contestAge[aim.data]} or older, and she is not serving government staff.` };
  const name = s(fd, "name", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!name || !mobile.success) return { error: "Write her name and 10-digit mobile number." };
  if (holdsPrivate(fd, "name", "work")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inWomenArea(u, place)) return { error: OUTSIDE };
  const { constituency } = place;
  if (!constituency) return { error: "Write the constituency." };
  const id = s(fd, "id", 40);
  if ((await women.list("leader")).some((l) => l.id !== id && l.mobile === mobile.data)) return { error: "This number is already in the list." };
  const t = now();
  const words = { ...place, constituency, name, mobile: mobile.data, aim: aim.data, work: s(fd, "work", 200) || undefined, updatedAt: t };
  if (!id) await women.put("leader", { ...words, id: newId(), done: {}, agreedAt: t, by: u.name, createdAt: t });
  else {
    const r = await women.update("leader", id, (l) => (inWomenArea(u, l) ? void Object.assign(l, words) : NO));
    if ("error" in r) return r;
  }
  await log(u, "leader", place.district);
  return { ok: true };
}

/** She finished a course, or it was marked by mistake. */
export async function setLeaderCourse(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  const course = z.enum(keys(leaderCourses)).safeParse(s(fd, "course", 10));
  if (!u || !course.success) return { error: NO };
  const r = await women.update("leader", s(fd, "id", 40), (l: WomanLeader) => {
    if (!inWomenArea(u, l)) return NO;
    if (s(fd, "done", 5) === "yes") l.done[course.data] = dayIST();
    else delete l.done[course.data];
    l.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, "leader.course", r.record.district);
  return { ok: true };
}

/* ---------- local teams ---------- */

export async function saveWomenTeam(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const kind = z.enum(keys(womenTeamKinds)).safeParse(s(fd, "kind", 10));
  if (!kind.success) return { error: "Choose the kind of team." };
  const spot = spotIn(fd, u, kind.data);
  if ("error" in spot) return { error: spot.error };
  const leader = s(fd, "leader", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!leader || !mobile.success) return { error: "Write the leader's name and 10-digit mobile number." };
  if (s(fd, "agreed", 5) !== "on") return { error: "Ask first if she is 18 or older, is not serving government staff and agrees, then tick the box." };
  if (holdsPrivate(fd, "leader")) return { error: PRIVATE_NUMBER };
  const people = count(fd, "people", 999);
  if (!people) return { error: "Write how many women are in the team, with the leader." };
  const id = s(fd, "id", 40);
  if ((await women.list("team")).some((t) => t.id !== id && spotKey(t) === spotKey(spot))) return { error: "This team is already in the list. Change that one." };
  const t = now();
  const words = { ...spot, leader, mobile: mobile.data, people };
  if (!id) await women.put("team", { ...words, id: newId(), acts: [], createdAt: t, updatedAt: t });
  else {
    const r = await women.update("team", id, (x) => (inWomenArea(u, x) ? void Object.assign(x, words, { updatedAt: t }) : NO));
    if ("error" in r) return r;
  }
  await log(u, "team", spot.district);
  return { ok: true };
}

const changeTeam = async (fd: FormData, action: string, edit: (t: WomenTeam) => string | void): Promise<WingResult> => {
  const u = await mayField();
  if (!u) return { error: NO };
  const r = await women.update("team", s(fd, "id", 40), (t) => {
    if (!inWomenArea(u, t)) return NO;
    const error = edit(t);
    if (error) return error;
    t.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.district);
  return { ok: true };
};
/** Something useful the team did, besides its meetings. The colour follows from these days. */
export async function didWomenTeam(fd: FormData): Promise<WingResult> {
  const day = dayIn(fd, "day", 60);
  const what = s(fd, "what", 120);
  if (!day) return { error: "Check the day." };
  if (what.length < 3) return { error: "Write what the team did." };
  if (holdsPrivate(fd, "what")) return { error: PRIVATE_NUMBER };
  return changeTeam(fd, "team.did", (t) => void (t.acts = keepActs([{ day, what }, ...t.acts])));
}
/** Takes an activity back. */
export const undoWomenTeam = async (fd: FormData): Promise<WingResult> =>
  changeTeam(fd, "team.undo", (t) => {
    const at = t.acts.findIndex((a) => a.day === s(fd, "day", 10) && a.what === s(fd, "what", 120));
    if (at < 0) return "This activity was not found.";
    t.acts.splice(at, 1);
  });

/* ---------- taking a line out, and election time ---------- */

const removeKind = async (fd: FormData, kind: "meeting" | "leader" | "team"): Promise<WingResult> => {
  const u = await mayField();
  const id = s(fd, "id", 40);
  const r = u && (await women.get(kind, id));
  if (!u || !r || !inWomenArea(u, r)) return { error: NO };
  await women.remove(kind, id);
  await log(u, `${kind}.delete`, r.district);
  return { ok: true };
};
export const deleteWomenMeeting = async (fd: FormData) => removeKind(fd, "meeting");
export const deleteWomanLeader = async (fd: FormData) => removeKind(fd, "leader");
export const deleteWomenTeam = async (fd: FormData) => removeKind(fd, "team");

export async function setWomenElection(fd: FormData): Promise<WingResult> {
  const u = await me();
  const state = z.enum(["AP", "TG"]).safeParse(s(fd, "state", 5));
  if (!u || !state.success || !womenStateHead(u, state.data)) return { error: NO };
  const on = s(fd, "on", 5) === "yes";
  await women.put("setting", { id: electionKey(state.data), on, at: now(), by: u.name });
  await log(u, on ? "election.on" : "election.off", states[state.data].en);
  return { ok: true };
}
