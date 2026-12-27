import { z } from "zod";
import { can, requireAdmin } from "../auth";
import { newId, now, type AdminUser } from "../db";
import { youth } from "../youth";
import { wingCases } from "../wing-cases";
import { NO, OUTSIDE, holdsPrivate, isDay, keys, placeIn, s, type WingResult } from "../wing-forms";
import { wingsOn } from "../wing-work";
import { newWorkerCase, workers, workersOn } from "../workers";
import {
  agentDanger, agentKey, agentToCheck, bloodGroups, goesToWorkers, inYouthArea, inYouthState, isYouthPrivate, jobChecks, jobKinds, reliefSkills, teamKinds, youthAccess, youthCallers, youthCanHold, youthField, youthHead, youthManage, youthOffice, youthPaused,
  youthStateHead, youthTeamKey, youthTypes,
  type JobAgent, type ReliefSkill, type YouthCase, type YouthHelper, type YouthJob, type YouthTeam, type YouthType,
} from "@/lib/youth";
import { dayIST, daysTo } from "@/lib/legal";
import { isValidDistrict, states } from "@/lib/places";
import { fromYouth } from "@/lib/workers";
import { mobileSchema } from "@/lib/validation";
import { PRIVATE_NUMBER, electionKey, keepActs, type WingState } from "@/lib/wing-work";

/* The Youth Wing's daily work. What every wing does with a problem is in server/wing-cases.ts. */

async function me(): Promise<AdminUser | null> {
  const u = await requireAdmin();
  return can.youth(u) && (await wingsOn()) ? u : null;
}
const mayField = async () => {
  const u = await me();
  return u && youthField(u) ? u : null;
};
const mayOffice = async () => {
  const u = await me();
  return u && youthOffice(u) ? u : null;
};

const cases = wingCases<YouthCase>({
  key: "youth", name: "Youth Wing", prefix: "YW", counter: "youth", me, placeRole: "youth_place",
  store: { get: (id) => youth.get("case", id), put: (c) => youth.put("case", c), update: (id, change) => youth.update("case", id, change), storeFile: youth.storeFile, deleteFile: youth.deleteFile },
  rules: { access: youthAccess, manage: youthManage, canHold: youthCanHold },
  isClosed: isYouthPrivate,
  forget: (c) => ({ title: youthTypes[c.type] }),
});
const { log, line, change, nextNo } = cases;
export const giveYouthCase = async (fd: FormData) => cases.give(fd);
export const addYouthLine = async (fd: FormData) => cases.addLine(fd);
export const answerYouthCase = async (fd: FormData) => cases.answer(fd);
export const closeYouthCase = async (fd: FormData) => cases.close(fd);
export const reopenYouthCase = async (fd: FormData) => cases.reopen(fd);
export const eraseYouthPerson = async (fd: FormData) => cases.erase(fd);
export const addYouthFile = async (fd: FormData) => cases.addFile(fd);
export const removeYouthFile = async (fd: FormData) => cases.removeFile(fd);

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
const paused = async (state: string, type: YouthType) => youthPaused.includes(type) && !!(await youth.get("setting", electionKey(state as WingState)))?.on;
const PAUSED = "Election time is on in this state. No names are taken for jobs, loans and courses until it is over. Tell the person which office to go to.";

/** The words of a record. A private one gets no title of its own, so that nothing about it can show in a list. */
function wordsIn(fd: FormData, type: YouthType) {
  const title = isYouthPrivate({ type }) ? youthTypes[type] : s(fd, "title", 120);
  if (title.length < 3) return { error: "Write in a few words what happened." };
  if (holdsPrivate(fd, "title", "summary")) return { error: PRIVATE_NUMBER };
  return { title, summary: s(fd, "summary", 2000) };
}

/** Writes down a call, after the person agreed. */
export async function addYouthCase(fd: FormData): Promise<WingResult> {
  const u = await me();
  const type = z.enum(keys(youthTypes)).safeParse(s(fd, "type", 20));
  const who = z.enum(["self", "family"]).safeParse(s(fd, "who", 10));
  if (!u) return { error: NO };
  if (!type.success) return { error: "Choose what the problem is about." };
  const closed = isYouthPrivate({ type: type.data });
  if (u.role === "youth_care" && !closed) return { error: NO };
  if (!who.success) return { error: "Choose whose name you write." };
  if (s(fd, "agreed", 5) !== "on" || s(fd, "adult", 5) !== "on") return { error: "Tick both boxes first: the person is 18 or older, and agreed." };
  const name = s(fd, "name", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!name || !mobile.success) return { error: "Write the person's name and 10-digit mobile number." };
  if (holdsPrivate(fd, "name")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inYouthArea(u, place)) return { error: OUTSIDE };
  if (await paused(place.state, type.data)) return { error: PAUSED };
  const words = wordsIn(fd, type.data);
  if ("error" in words) return { error: words.error! };
  if (goesToWorkers(type.data) && (await workersOn())) {
    const w = await newWorkerCase(u, fromYouth[type.data], { ...place, ...words, who: who.data, name, mobile: mobile.data }, "Call written down by the Youth Wing. The person agreed that we keep their name and number.");
    await workers.put("case", w);
    return { ok: true, no: w.caseNo };
  }
  const t = now();
  // A constituency coordinator who writes down a help call has the work at once.
  const own = u.role === "youth_place" && !closed;
  const c: YouthCase = {
    ...place, ...words, id: newId(), caseNo: await nextNo(u, "call"), type: type.data, who: who.data, name, mobile: mobile.data,
    agreedAt: t, status: own ? "given" : "new", holderId: own ? u.id : undefined, nextDate: own ? dayIST() : undefined, nextWhat: own ? "First step" : undefined,
    diary: [{ id: newId(), at: t, by: u.name, text: "Call written down. The person agreed that we keep their name and number." }], files: [], createdAt: t, createdBy: u.name, updatedAt: t,
  };
  await youth.put("case", c);
  // The helpline that writes down a private call cannot open it afterwards.
  return { ok: true, id: youthAccess(u, c) ? c.id : undefined };
}

/** Corrects the place, the words and who the person is. */
export async function editYouthCase(fd: FormData): Promise<WingResult> {
  const who = z.enum(keys(youthCallers)).safeParse(s(fd, "who", 10));
  if (!who.success) return { error: "Choose whose name is written here." };
  return change(fd, "manage", "edit", (c, u) => {
    const place = placeIn(fd, u, {});
    if ("error" in place) return place.error;
    if (!inYouthArea(u, place)) return OUTSIDE;
    const words = wordsIn(fd, c.type);
    if ("error" in words) return words.error;
    Object.assign(c, place, words, { who: who.data });
    line(c, u, "Details corrected.");
  });
}

/** The Grievance desk passes a complaint about work or youth to the wing. The person keeps the same ticket number. */
export async function passToYouth(fd: FormData): Promise<WingResult> {
  const u = await requireAdmin();
  if (!can.grievances(u) || !(await wingsOn())) return { error: NO };
  const type = z.enum(keys(youthTypes)).safeParse(s(fd, "type", 20));
  if (!type.success) return { error: "Choose what the problem is about." };
  if (goesToWorkers(type.data) && (await workersOn())) return { error: "Pass this to the Workers' Wing." };
  return cases.takeComplaint(fd, u, "యువజన", async (state) => (await paused(state, type.data)) && PAUSED, {
    title: isYouthPrivate({ type: type.data }) ? youthTypes[type.data] : `${youthTypes[type.data]}, from the Grievance desk`, type: type.data, who: "ask",
  });
}

/* ---------- jobs ---------- */

/** Keeps job news. It can be shared only after somebody checked it, so every change of the words needs a new check. */
export async function saveYouthJob(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const kind = z.enum(keys(jobKinds)).safeParse(s(fd, "kind", 20));
  const title = s(fd, "title", 120);
  const employer = s(fd, "employer", 120);
  const apply = s(fd, "apply", 300);
  const lastDay = s(fd, "lastDay", 10);
  if (!kind.success) return { error: "Choose the kind of job." };
  if (title.length < 3 || employer.length < 2) return { error: "Write the job and the employer." };
  if (!apply) return { error: "Write how to apply: the employer's phone, or the official page." };
  if (!isDay(lastDay) || daysTo(lastDay) < 0 || daysTo(lastDay) > 400) return { error: "The last day must be today or later." };
  if (holdsPrivate(fd, "title", "titleTe", "employer", "pay", "apply")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inYouthArea(u, place)) return { error: OUTSIDE };
  const abroad = s(fd, "abroad", 5) === "yes";
  const agent = abroad ? await youth.get("agent", s(fd, "agentId", 40)) : null;
  if (abroad && (!agent?.abroad || !inYouthState(u, agent))) return { error: "Choose the agent. If the agent is not in the list, add it in Job agents first." };
  const how = s(fd, "how", 10);
  let check: YouthJob["check"];
  if (how) {
    if (!Object.hasOwn(jobChecks, how)) return { error: "Choose how the job was checked." };
    if (s(fd, "free", 5) !== "on") return { error: "Ask first if they take money for the job. If they do, do not keep this job." };
    if (agent && (agent.listed !== "yes" || agentDanger(agent) || agentToCheck(agent))) return { error: "First look up this agent on the government list, in Job agents. Then check the job." };
    check = { how: how as keyof typeof jobChecks, at: now(), by: u.name };
  }
  const id = s(fd, "id", 40);
  const t = now();
  const words = { ...place, kind: kind.data, title, titleTe: s(fd, "titleTe", 120) || undefined, employer, pay: s(fd, "pay", 80) || undefined, apply, lastDay, abroad, agentId: agent?.id, check, updatedAt: t };
  if (!id) await youth.put("job", { ...words, id: newId(), got: [], createdAt: t });
  else {
    const r = await youth.update("job", id, (j) => {
      if (!inYouthArea(u, j)) return NO;
      Object.assign(j, words);
    });
    if ("error" in r) return r;
  }
  await log(u, check ? "job.checked" : "job", place.district);
  return { ok: true };
}

const changeJob = async (fd: FormData, action: string, edit: (j: YouthJob, u: AdminUser) => string | void): Promise<WingResult> => {
  const u = await mayField();
  if (!u) return { error: NO };
  const r = await youth.update("job", s(fd, "id", 40), (j) => {
    if (!inYouthArea(u, j)) return NO;
    const error = edit(j, u);
    if (error) return error;
    j.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.district);
  return { ok: true };
};

/** Somebody asked the employer again, and the job is still open and free. */
export async function checkYouthJob(fd: FormData): Promise<WingResult> {
  const j = await youth.get("job", s(fd, "id", 40));
  const agent = j?.agentId ? await youth.get("agent", j.agentId) : null;
  if (j?.abroad && (!agent || agent.listed !== "yes" || agentDanger(agent) || agentToCheck(agent))) return { error: "First look up this agent on the government list, in Job agents." };
  return changeJob(fd, "job.checked", (x, u) => {
    if (daysTo(x.lastDay) < 0) return "The last day is over.";
    if (!x.check) return "Choose Change first, and write how the job was checked.";
    x.check = { ...x.check, at: now(), by: u.name };
  });
}

/** How many people got this job with the wing's help. No names. */
export async function gotYouthJob(fd: FormData): Promise<WingResult> {
  const n = count(fd, "n", 5000);
  const day = dayIn(fd, "day", 60);
  if (!n) return { error: "Write how many people got the job." };
  if (!day) return { error: "Check the day." };
  return changeJob(fd, "job.got", (j, u) => {
    if (j.got.length >= 200) return "This job already has 200 lines.";
    j.got.unshift({ id: newId(), day, n, by: u.name });
  });
}
export const undoYouthJob = async (fd: FormData): Promise<WingResult> =>
  changeJob(fd, "job.got.delete", (j) => {
    const got = s(fd, "got", 40);
    if (!j.got.some((g) => g.id === got)) return "This number was not found.";
    j.got = j.got.filter((g) => g.id !== got);
  });

export async function saveJobFair(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const day = s(fd, "day", 10);
  if (!isDay(day) || Math.abs(daysTo(day)) > 366) return { error: "Choose the date." };
  if (holdsPrivate(fd, "spot")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inYouthArea(u, place)) return { error: OUTSIDE };
  const id = s(fd, "id", 40);
  const t = now();
  const words = { ...place, day, spot: s(fd, "spot", 120) || undefined, employers: count(fd, "employers", 999), updatedAt: t };
  if (!id) await youth.put("fair", { ...words, id: newId(), status: "planned", by: u.name, createdAt: t });
  else {
    const r = await youth.update("fair", id, (f) => {
      if (!inYouthArea(u, f)) return NO;
      if (f.status === "held" && daysTo(day) > 0) return "This job fair was held, so its date cannot be later than today.";
      // A fair that was not held and gets a new date is planned again.
      Object.assign(f, words, f.status === "missed" && f.day !== day && { status: "planned" });
    });
    if ("error" in r) return r;
  }
  await log(u, "fair", place.district);
  return { ok: true };
}

/** What happened at a job fair, in numbers. */
export async function endJobFair(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const held = s(fd, "held", 5) === "yes";
  const [came, women, got] = [count(fd, "came", 99999), count(fd, "women", 99999), count(fd, "got", 99999)];
  if (held && !came) return { error: "Write how many people came." };
  if (held && Math.max(women ?? 0, got ?? 0) > came!) return { error: "More than the people who came: check the numbers." };
  const r = await youth.update("fair", s(fd, "id", 40), (f) => {
    if (!inYouthArea(u, f)) return NO;
    if (daysTo(f.day) > 0) return "This job fair is still to come.";
    Object.assign(f, { status: held ? "held" : "missed", came: held ? came : undefined, women: held ? women : undefined, got: held ? got : undefined, updatedAt: now() });
  });
  if ("error" in r) return r;
  await log(u, held ? "fair.held" : "fair.missed", r.record.district);
  return { ok: true };
}

/* ---------- job agents ---------- */

/** An agent somebody asked about. Everybody but the private help in-charge may write one down. */
export async function saveJobAgent(fd: FormData): Promise<WingResult> {
  const u = await mayOffice();
  if (!u) return { error: NO };
  const name = s(fd, "name", 120);
  const state = z.enum(["AP", "TG"]).safeParse(u.scopeState || s(fd, "state", 5));
  const district = s(fd, "district", 80);
  if (name.length < 3) return { error: "Write the name of the agent or the office." };
  if (!state.success || !isValidDistrict(state.data, district)) return { error: "Choose the state and the district." };
  if (holdsPrivate(fd, "name", "regNo")) return { error: PRIVATE_NUMBER };
  const id = s(fd, "id", 40);
  if (id && !youthField(u)) return { error: NO };
  const words = { name, state: state.data, district, abroad: s(fd, "abroad", 5) === "yes", regNo: s(fd, "regNo", 60) || undefined };
  if ((await youth.list("agent")).some((a) => a.id !== id && agentKey(a) === agentKey(words))) return { error: "This agent is already in the list. Use Somebody asked on that one." };
  const t = now();
  if (!id) await youth.put("agent", { ...words, id: newId(), listed: "ask", asked: [dayIST()], warnings: [], createdAt: t, updatedAt: t });
  else {
    const r = await youth.update("agent", id, (a) => {
      if (!inYouthState(u, a)) return NO;
      // Another name or number is another line on the government list.
      const same = a.name === words.name && a.regNo === words.regNo && a.abroad === words.abroad;
      Object.assign(a, words, { updatedAt: t }, !same && { listed: "ask", checkedAt: undefined, checkedBy: undefined });
    });
    if ("error" in r) return r;
  }
  await log(u, "agent", district);
  return { ok: true };
}

const changeAgent = async (fd: FormData, may: (u: AdminUser) => boolean, action: string, edit: (a: JobAgent, u: AdminUser) => string | void): Promise<WingResult> => {
  const u = await me();
  if (!u || !may(u)) return { error: NO };
  const r = await youth.update("agent", s(fd, "id", 40), (a) => {
    if (!inYouthState(u, a)) return NO;
    const error = edit(a, u);
    if (error) return error;
    a.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.district);
  return { ok: true };
};
/** One more person asked about this agent today. */
export const askedJobAgent = async (fd: FormData) => changeAgent(fd, youthOffice, "agent.asked", (a) => void (a.asked = [dayIST(), ...a.asked].slice(0, 500)));
/** Somebody looked at the government list. */
export async function checkJobAgent(fd: FormData): Promise<WingResult> {
  const listed = z.enum(["yes", "no"]).safeParse(s(fd, "listed", 5));
  if (!listed.success) return { error: "Choose what the government list says." };
  return changeAgent(fd, youthField, `agent.${listed.data === "yes" ? "listed" : "not_listed"}`, (a, u) => {
    if (!a.abroad) return "There is no government list of agents for jobs in India.";
    if (listed.data === "yes" && !a.regNo && !s(fd, "regNo", 60)) return "Write the registration number from the list.";
    if (holdsPrivate(fd, "regNo")) return PRIVATE_NUMBER;
    a.regNo = s(fd, "regNo", 60) || a.regNo;
    a.listed = listed.data;
    a.checkedAt = now();
    a.checkedBy = u.name;
  });
}
/** What people told the wing about an agent. Facts only, because the agent may ask for proof. */
export async function warnJobAgent(fd: FormData): Promise<WingResult> {
  const text = s(fd, "text", 500);
  if (text.length < 5) return { error: "Write what happened." };
  if (holdsPrivate(fd, "text")) return { error: PRIVATE_NUMBER };
  return changeAgent(fd, youthField, "agent.warn", (a, u) => {
    if (a.warnings.length >= 50) return "This agent already has 50 warnings.";
    a.warnings.unshift({ id: newId(), at: now(), by: u.name, text });
  });
}
export const unwarnJobAgent = async (fd: FormData): Promise<WingResult> =>
  changeAgent(fd, youthHead, "agent.unwarn", (a) => {
    const w = s(fd, "warning", 40);
    if (!a.warnings.some((x) => x.id === w)) return "This warning was not found.";
    a.warnings = a.warnings.filter((x) => x.id !== w);
  });
export async function deleteJobAgent(fd: FormData): Promise<WingResult> {
  const u = await me();
  const a = u && youthHead(u) ? await youth.get("agent", s(fd, "id", 40)) : null;
  if (!u || !a || !inYouthState(u, a)) return { error: NO };
  if ((await youth.list("job")).some((j) => j.agentId === a.id)) return { error: "A job in the list uses this agent. Delete the job first." };
  await youth.remove("agent", a.id);
  await log(u, "agent.delete", a.district);
  return { ok: true };
}

/* ---------- blood and relief ---------- */

/** An adult who agreed to give blood or to help in floods and cyclones. Nothing about their health is kept but the blood group. */
export async function saveYouthHelper(fd: FormData): Promise<WingResult> {
  const u = await mayOffice();
  if (!u) return { error: NO };
  const name = s(fd, "name", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!name || !mobile.success) return { error: "Write the name and 10-digit mobile number." };
  if (s(fd, "agreed", 5) !== "on" || s(fd, "adult", 5) !== "on") return { error: "Tick both boxes first: the person is 18 or older, and agreed." };
  if (holdsPrivate(fd, "name")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inYouthArea(u, place)) return { error: OUTSIDE };
  let blood: YouthHelper["blood"];
  if (s(fd, "gives", 5) === "on") {
    const group = z.enum(bloodGroups).safeParse(s(fd, "group", 5));
    const sex = z.enum(["man", "woman"]).safeParse(s(fd, "sex", 5));
    const last = s(fd, "last", 10);
    if (!group.success) return { error: "Choose the blood group." };
    if (!sex.success) return { error: "Choose man or woman: the time between two donations is not the same." };
    if (last && !dayIn(fd, "last", 3660)) return { error: "Check the day they last gave blood." };
    blood = { group: group.data, woman: sex.data === "woman", last: last || undefined };
  }
  const relief = (Object.keys(reliefSkills) as ReliefSkill[]).filter((k) => fd.getAll("relief").includes(k));
  if (!blood && !relief.length) return { error: "Choose blood, relief work, or both." };
  const id = s(fd, "id", 40);
  if ((await youth.list("helper")).some((h) => h.id !== id && h.mobile === mobile.data)) return { error: "This number is already in the list." };
  const t = now();
  const words = { ...place, name, mobile: mobile.data, blood, relief: relief.length ? relief : undefined, updatedAt: t };
  if (!id) await youth.put("helper", { ...words, id: newId(), agreedAt: t, by: u.name, createdAt: t });
  else {
    const r = await youth.update("helper", id, (h) => {
      if (!inYouthArea(u, h)) return NO;
      Object.assign(h, words);
    });
    if ("error" in r) return r;
  }
  await log(u, "helper", place.district);
  return { ok: true };
}

/** The donor gave blood on this day, so that nobody calls them again too early. */
export async function gaveBlood(fd: FormData): Promise<WingResult> {
  const u = await mayOffice();
  if (!u) return { error: NO };
  const day = dayIn(fd, "day", 366);
  if (!day) return { error: "Check the day." };
  const r = await youth.update("helper", s(fd, "id", 40), (h) => {
    if (!inYouthArea(u, h) || !h.blood) return NO;
    h.blood.last = day;
    h.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, "helper.gave", r.record.district);
  return { ok: true };
}

/* ---------- local teams ---------- */

export async function saveYouthTeam(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const kind = z.enum(keys(teamKinds)).safeParse(s(fd, "kind", 10));
  if (!kind.success) return { error: "Choose village, ward or booth." };
  const village = kind.data === "village";
  const place = placeIn(fd, u, village ? { mandal: true, village: true } : {});
  if ("error" in place) return place;
  if (!inYouthArea(u, place)) return { error: OUTSIDE };
  const name = village ? undefined : s(fd, "name", 80);
  if (!village && !name) return { error: kind.data === "ward" ? "Write the town and the ward." : "Write the booth's number and place." };
  if (kind.data === "booth" && !place.constituency) return { error: "Write the constituency of the booth." };
  const leader = s(fd, "leader", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!leader || !mobile.success) return { error: "Write the leader's name and 10-digit mobile number." };
  if (s(fd, "agreed", 5) !== "on") return { error: "Ask first if the leader is 18 or older and agrees, then tick the box." };
  if (holdsPrivate(fd, "leader", "name")) return { error: PRIVATE_NUMBER };
  const people = count(fd, "people", 999);
  const women = count(fd, "women", 999) ?? 0;
  if (!people) return { error: "Write how many people are in the team, with the leader." };
  if (women > people) return { error: "More women than people in the team: check the numbers." };
  const id = s(fd, "id", 40);
  const words = { ...place, ...(village ? {} : { mandal: "", village: undefined }), kind: kind.data, name, leader, mobile: mobile.data, people, women };
  if ((await youth.list("team")).some((t) => t.id !== id && youthTeamKey(t) === youthTeamKey(words))) return { error: "This team is already in the list. Change that one." };
  const t = now();
  if (!id) await youth.put("team", { ...words, id: newId(), acts: [], createdAt: t, updatedAt: t });
  else {
    const r = await youth.update("team", id, (x) => {
      if (!inYouthArea(u, x)) return NO;
      Object.assign(x, words, { updatedAt: t });
    });
    if ("error" in r) return r;
  }
  await log(u, "team", place.district);
  return { ok: true };
}

const changeTeam = async (fd: FormData, action: string, edit: (t: YouthTeam) => string | void): Promise<WingResult> => {
  const u = await mayField();
  if (!u) return { error: NO };
  const r = await youth.update("team", s(fd, "id", 40), (t) => {
    if (!inYouthArea(u, t)) return NO;
    const error = edit(t);
    if (error) return error;
    t.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.district);
  return { ok: true };
};
/** A useful activity of the team. The colour follows from these days. */
export async function didYouthTeam(fd: FormData): Promise<WingResult> {
  const day = dayIn(fd, "day", 60);
  const what = s(fd, "what", 120);
  if (!day) return { error: "Check the day." };
  if (what.length < 3) return { error: "Write what the team did." };
  if (holdsPrivate(fd, "what")) return { error: PRIVATE_NUMBER };
  return changeTeam(fd, "team.did", (t) => void (t.acts = keepActs([{ day, what }, ...t.acts])));
}
/** Takes back the activity written last. */
export const undoYouthTeam = async (fd: FormData): Promise<WingResult> =>
  changeTeam(fd, "team.undo", (t) => {
    const at = t.acts.findIndex((a) => a.day === s(fd, "day", 10) && a.what === s(fd, "what", 120));
    if (at < 0) return "This activity was not found.";
    t.acts.splice(at, 1);
  });

/* ---------- taking a line out, and election time ---------- */

const removeKind = async (fd: FormData, kind: "job" | "fair" | "helper" | "team", may: typeof mayField): Promise<WingResult> => {
  const u = await may();
  const id = s(fd, "id", 40);
  const r = u && (await youth.get(kind, id));
  if (!u || !r || !inYouthArea(u, r)) return { error: NO };
  await youth.remove(kind, id);
  await log(u, `${kind}.delete`, r.district);
  return { ok: true };
};
export const deleteYouthJob = async (fd: FormData) => removeKind(fd, "job", mayField);
export const deleteJobFair = async (fd: FormData) => removeKind(fd, "fair", mayField);
export const deleteYouthTeam = async (fd: FormData) => removeKind(fd, "team", mayField);
/** Anybody who may phone the helpers may also take one out, because the person can ask for it at any time. */
export const deleteYouthHelper = async (fd: FormData) => removeKind(fd, "helper", mayOffice);

export async function setYouthElection(fd: FormData): Promise<WingResult> {
  const u = await me();
  const state = z.enum(["AP", "TG"]).safeParse(s(fd, "state", 5));
  if (!u || !state.success || !youthStateHead(u, state.data)) return { error: NO };
  const on = s(fd, "on", 5) === "yes";
  await youth.put("setting", { id: electionKey(state.data), on, at: now(), by: u.name });
  await log(u, on ? "election.on" : "election.off", states[state.data].en);
  return { ok: true };
}
