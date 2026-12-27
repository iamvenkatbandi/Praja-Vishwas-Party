import { z } from "zod";
import { can, requireAdmin } from "../auth";
import { newId, now, type AdminUser } from "../db";
import { NO, OUTSIDE, holdsPrivate, isDay, keys, placeIn, s, type WingResult } from "../wing-forms";
import { newWorkerCase, workerCases, workers, workersMe as me, workersOn } from "../workers";
import {
  accidentPapers, cardKinds, cardsGot, esiKinds, hurtKinds, inWorkersArea, isAccident, isGroup, newAccident, paperName, paperStates, workerCallers, workerTypes, workersAccess, workersField, workersPaused, workersStateHead, workersTeamKey, workersTeamKinds,
  type Accident, type AccidentPaper, type CardCamp, type CardKind, type WorkerCase, type WorkerType, type WorkersTeam,
} from "@/lib/workers";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { mobileSchema } from "@/lib/validation";
import { PRIVATE_NUMBER, electionKey, isMonth, keepActs, type WingState } from "@/lib/wing-work";

/* The Workers' Wing's daily work. What every wing does with a problem is in server/wing-cases.ts. */

const mayField = async () => {
  const u = await me();
  return u && workersField(u) ? u : null;
};

const { log, line, change } = workerCases;
export const giveWorkerCase = async (fd: FormData) => workerCases.give(fd);
export const addWorkerLine = async (fd: FormData) => workerCases.addLine(fd);
export const answerWorkerCase = async (fd: FormData) => workerCases.answer(fd);
export const closeWorkerCase = async (fd: FormData) => workerCases.close(fd);
export const reopenWorkerCase = async (fd: FormData) => workerCases.reopen(fd);
export const eraseWorker = async (fd: FormData) => workerCases.erase(fd);
export const addWorkerFile = async (fd: FormData) => workerCases.addFile(fd);
export const removeWorkerFile = async (fd: FormData) => workerCases.removeFile(fd);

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

/* ---------- help calls and accidents ---------- */

const electionOn = async (state: string) => !!(await workers.get("setting", electionKey(state as WingState)))?.on;
/** Whether names are not taken for this kind of help now, because an election is on. */
const paused = async (state: string, type: WorkerType) => workersPaused.includes(type) && (await electionOn(state));
const PAUSED = "Election time is on in this state. No names are taken for worker cards until it is over. Tell the person to go to the labour office or a common service centre.";

/** The person whose name is kept: a worker of 18 or older, or a family member, who agreed. */
function personIn(fd: FormData) {
  const who = z.enum(["self", "family"]).safeParse(s(fd, "who", 10));
  if (!who.success) return { error: "Choose whose name you write." };
  if (s(fd, "agreed", 5) !== "on" || s(fd, "adult", 5) !== "on") return { error: "Tick both boxes first: the person is 18 or older, and agreed." };
  const name = s(fd, "name", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!name || !mobile.success) return { error: "Write the person's name and 10-digit mobile number." };
  if (holdsPrivate(fd, "name")) return { error: PRIVATE_NUMBER };
  return { who: who.data, name, mobile: mobile.data };
}

function wordsIn(fd: FormData) {
  const title = s(fd, "title", 120);
  if (title.length < 3) return { error: "Write the problem in a few words." };
  if (holdsPrivate(fd, "title", "summary", "employer")) return { error: PRIVATE_NUMBER };
  return { title, summary: s(fd, "summary", 2000), employer: s(fd, "employer", 160) || undefined };
}

/** What happened, for an accident. */
function accidentIn(fd: FormData): { error: string } | Pick<Accident, "day" | "hurt" | "esi"> {
  const day = dayIn(fd, "accidentDay", 3 * 366);
  const hurt = z.enum(keys(hurtKinds)).safeParse(s(fd, "hurt", 10));
  const esi = z.enum(keys(esiKinds)).safeParse(s(fd, "esi", 5));
  if (!day) return { error: "Check the day of the accident." };
  if (!hurt.success || !esi.success) return { error: "Choose what happened, and if the worker has ESI." };
  return { day, hurt: hurt.data, esi: esi.data };
}

/** Writes down a call, after the person agreed. */
export async function addWorkerCase(fd: FormData): Promise<WingResult> {
  const u = await me();
  if (!u) return { error: NO };
  const type = z.enum(keys(workerTypes)).safeParse(s(fd, "type", 20));
  if (!type.success) return { error: "Choose what the problem is about." };
  const person = personIn(fd);
  if ("error" in person) return { error: person.error! };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inWorkersArea(u, place)) return { error: OUTSIDE };
  if (await paused(place.state, type.data)) return { error: PAUSED };
  const words = wordsIn(fd);
  if ("error" in words) return { error: words.error! };
  const what = isAccident({ type: type.data }) ? accidentIn(fd) : undefined;
  if (what && "error" in what) return what;
  const c = await newWorkerCase(u, type.data, { ...place, ...words, ...person }, "Call written down. The person agreed that we keep their name and number.");
  if (c.accident && what) {
    Object.assign(c.accident, what);
    if (s(fd, "first", 5) === "on") c.accident.steps.first = { at: c.createdAt, by: u.name };
  }
  // A constituency coordinator who writes down a call has the work at once.
  if (u.role === "workers_place") Object.assign(c, { status: "given", holderId: u.id, nextDate: dayIST(), nextWhat: c.accident ? "Meet the family" : "First step" });
  await workers.put("case", c);
  return { ok: true, id: workersAccess(u, c) ? c.id : undefined };
}

/** Corrects the place, the words and who the person is. */
export async function editWorkerCase(fd: FormData): Promise<WingResult> {
  const who = z.enum(keys(workerCallers)).safeParse(s(fd, "who", 10));
  if (!who.success) return { error: "Choose whose name is written here." };
  const words = wordsIn(fd);
  if ("error" in words) return { error: words.error! };
  return change(fd, "manage", "edit", (c, u) => {
    const place = placeIn(fd, u, {});
    if ("error" in place) return place.error;
    if (!inWorkersArea(u, place)) return OUTSIDE;
    Object.assign(c, place, words, { who: who.data });
    line(c, u, "Details corrected.");
  });
}

/** One more worker with the same problem. An accident is one record for each worker. */
export async function joinWorkerCase(fd: FormData): Promise<WingResult> {
  const person = personIn(fd);
  if ("error" in person) return { error: person.error! };
  const c = await workers.get("case", s(fd, "id", 40));
  if (c && (await paused(c.state, c.type))) return { error: PAUSED };
  return change(fd, "desk", "join", (x, u) => {
    if (isAccident(x)) return "Write one record for each worker who was hurt.";
    if (x.mobile === person.mobile || x.others.some((o) => o.mobile === person.mobile)) return "This number is already in this record.";
    if (x.others.length >= 200) return "This record already has 200 people.";
    x.others.push({ ...person, id: newId(), agreedAt: now(), by: u.name });
    line(x, u, "One more worker with the same problem was added.");
  });
}

/** Takes one of them out, for good. */
export const leaveWorkerCase = async (fd: FormData): Promise<WingResult> =>
  change(fd, "manage", "leave", (c, u) => {
    const other = s(fd, "other", 40);
    if (!c.others.some((o) => o.id === other)) return "This person was not found.";
    c.others = c.others.filter((o) => o.id !== other);
    line(c, u, "One person was taken out of this record.");
  }, true);

/** The Grievance desk passes a worker's complaint to the wing. The person keeps the same ticket number. */
export async function passToWorkers(fd: FormData): Promise<WingResult> {
  const u = await requireAdmin();
  if (!can.grievances(u) || !(await workersOn())) return { error: NO };
  const type = z.enum(keys(workerTypes)).safeParse(s(fd, "type", 20));
  if (!type.success) return { error: "Choose what the problem is about." };
  return workerCases.takeComplaint(fd, u, "కార్మిక", async (state) => (await paused(state, type.data)) && PAUSED, {
    title: `${workerTypes[type.data]}, from the Grievance desk`, type: type.data, who: "ask", others: [], accident: isAccident({ type: type.data }) ? newAccident(now()) : undefined,
  });
}

/** Changes what only an accident keeps. */
const changeAccident = (fd: FormData, action: string, edit: (a: Accident, c: WorkerCase, u: AdminUser) => string | void) =>
  change(fd, "full", action, (c, u) => {
    if (!isAccident(c)) return NO;
    c.accident ??= newAccident();
    const error = edit(c.accident, c, u);
    if (error) return error;
    c.status = "active";
  });

/** The day, what happened and ESI. */
export async function setAccident(fd: FormData): Promise<WingResult> {
  const what = accidentIn(fd);
  if ("error" in what) return what;
  return changeAccident(fd, "accident", (a, c, u) => {
    Object.assign(a, what);
    line(c, u, `Accident details written: ${hurtKinds[what.hurt!].toLowerCase()}, ESI: ${esiKinds[what.esi!].toLowerCase()}.`);
  });
}

const stepLines = { first: "108 was called and the family knows.", visit: "The family was met.", claim: "The claim was sent." } as const;
/** One step is done. Only for the claim the family can say no. */
export async function markAccidentStep(fd: FormData): Promise<WingResult> {
  const step = z.enum(keys(stepLines)).safeParse(s(fd, "step", 10));
  if (!step.success) return { error: "Choose the step." };
  const no = s(fd, "no", 5) === "yes";
  if (no && step.data !== "claim") return { error: "This step is always needed." };
  return changeAccident(fd, "step", (a, c, u) => {
    if (step.data === "claim" && !a.steps.visit) return "Meet the family first.";
    if (step.data === "claim" && !a.day) return "Write the day of the accident first.";
    a.steps[step.data] = { at: now(), by: u.name, no: no || undefined };
    line(c, u, no ? "The family does not want to send a claim." : stepLines[step.data]);
  });
}
/** Takes a step back that was marked by mistake. */
export async function unmarkAccidentStep(fd: FormData): Promise<WingResult> {
  const step = z.enum(keys(stepLines)).safeParse(s(fd, "step", 10));
  if (!step.success) return { error: "Choose the step." };
  return changeAccident(fd, "step.undo", (a, c, u) => {
    if (!a.steps[step.data]) return "This step is not marked.";
    if (step.data === "visit" && a.steps.claim) return "The claim is marked. Take that back first.";
    delete a.steps[step.data];
    line(c, u, `Marked by mistake, taken back: ${stepLines[step.data]}`);
  });
}

/** Which papers the family has. The papers stay with them. */
export async function setAccidentPapers(fd: FormData): Promise<WingResult> {
  const list = (Object.keys(accidentPapers) as AccidentPaper[]).map((k) => [k, z.enum(keys(paperStates)).safeParse(s(fd, k, 5))] as const);
  if (list.some(([, v]) => !v.success)) return { error: "Choose for each paper." };
  return changeAccident(fd, "papers", (a, c, u) => {
    a.papers = Object.fromEntries(list.map(([k, v]) => [k, v.data]));
    line(c, u, `Papers: ${list.map(([k, v]) => `${paperName(k)} ${v.data === "yes" ? "is there" : v.data === "skip" ? "not needed" : "missing"}`).join(", ")}.`);
  });
}

/* ---------- card camps ---------- */

const STOPPED = "Election time is on in this state. A card camp needs a yes from the Legal Wing first.";

export async function saveCardCamp(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const day = s(fd, "day", 10);
  if (!isDay(day) || Math.abs(daysTo(day)) > 366) return { error: "Choose the date." };
  const cards = fd.getAll("cards").map(String).filter((k): k is CardKind => Object.hasOwn(cardKinds, k));
  if (!cards.length) return { error: "Tick for which card." };
  const spot = s(fd, "spot", 120);
  if (!spot) return { error: "Write where the camp is." };
  if (holdsPrivate(fd, "spot")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inWorkersArea(u, place)) return { error: OUTSIDE };
  const id = s(fd, "id", 40);
  const legal = s(fd, "legalOk", 5) === "on";
  if (!legal && daysTo(day) >= 0 && (await electionOn(place.state))) return { error: STOPPED };
  const same = (c: CardCamp) => c.id !== id && c.day === day && c.state === place.state && c.district === place.district && c.spot.toLowerCase() === spot.toLowerCase();
  if ((await workers.list("camp")).some(same)) return { error: "There is already a camp at this place on that date." };
  const t = now();
  const yes = { at: t, by: u.name };
  const office = s(fd, "office", 5) === "on";
  const words = { ...place, day, spot, cards, helpers: count(fd, "helpers", 999), updatedAt: t };
  if (!id) await workers.put("camp", { ...words, id: newId(), status: "planned", office: office ? yes : undefined, legalOk: legal ? yes : undefined, got: [], by: u.name, createdAt: t });
  else {
    const r = await workers.update("camp", id, (c) => {
      if (!inWorkersArea(u, c)) return NO;
      if (c.status === "held" && daysTo(day) > 0) return "This camp was held, so its date cannot be later than today.";
      const moved = c.day !== day;
      // The labour office and the Legal Wing said yes to one date.
      Object.assign(c, words, { office: office ? (moved ? yes : (c.office ?? yes)) : undefined, legalOk: legal ? (moved ? yes : (c.legalOk ?? yes)) : undefined }, c.status === "missed" && moved && { status: "planned" });
    });
    if ("error" in r) return r;
  }
  await log(u, "camp", place.district);
  return { ok: true };
}

const changeCamp = async (fd: FormData, action: string, edit: (c: CardCamp, u: AdminUser) => string | void): Promise<WingResult> => {
  const u = await mayField();
  if (!u) return { error: NO };
  const r = await workers.update("camp", s(fd, "id", 40), (c) => {
    if (!inWorkersArea(u, c)) return NO;
    const error = edit(c, u);
    if (error) return error;
    c.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.district);
  return { ok: true };
};
/** What happened at the camp, in numbers. */
export async function endCardCamp(fd: FormData): Promise<WingResult> {
  const held = s(fd, "held", 5) === "yes";
  const [came, sent] = [count(fd, "came", 99999), count(fd, "sent", 99999)];
  if (held && (came === undefined || sent === undefined)) return { error: "Write how many workers came and how many applications were sent." };
  if (held && sent! > came!) return { error: "More applications than workers: check the numbers." };
  return changeCamp(fd, held ? "camp.held" : "camp.missed", (c) => {
    if (daysTo(c.day) > 0) return "This camp is still to come.";
    if (cardsGot(c) + (c.back ?? 0) > (held ? sent! : 0)) return "More cards came than applications were sent: correct the cards first.";
    Object.assign(c, { status: held ? "held" : "missed", came: held ? came : undefined, sent: held ? sent : undefined });
  });
}
/** How many cards came so far, how many applications came back, and when the cards end. */
export async function setCampCards(fd: FormData): Promise<WingResult> {
  const [got, back] = [count(fd, "got", 99999), count(fd, "back", 99999)];
  const ends = s(fd, "ends", 7);
  if (got === undefined || back === undefined) return { error: "Write both numbers. 0 is fine." };
  if (ends && !isMonth(ends)) return { error: "Check the month in which the cards end." };
  return changeCamp(fd, "camp.cards", (c) => {
    if (c.status !== "held") return "Write first what happened at the camp.";
    if (got + back > (c.sent ?? 0)) return `Only ${c.sent ?? 0} applications were sent: check the numbers.`;
    const more = got - cardsGot(c);
    // The month they were written down is the month they count in.
    if (more) c.got.push({ day: dayIST(), n: more });
    c.back = back;
    if (c.ends !== (ends || undefined)) Object.assign(c, { ends: ends || undefined, told: undefined });
  });
}
/** The workers were told that their cards end. */
export const tellCampWorkers = async (fd: FormData): Promise<WingResult> => changeCamp(fd, "camp.told", (c, u) => void (c.told = { at: now(), by: u.name }));

/* ---------- work groups and local teams ---------- */

export async function saveWorkersTeam(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const kind = z.enum(keys(workersTeamKinds)).safeParse(s(fd, "kind", 10));
  if (!kind.success) return { error: "Choose the kind of team." };
  const village = kind.data === "village";
  const place = placeIn(fd, u, village ? { mandal: true, village: true } : {});
  if ("error" in place) return place;
  if (!inWorkersArea(u, place)) return { error: OUTSIDE };
  const name = village ? undefined : s(fd, "name", 80);
  if (!village && !name) return { error: kind.data === "ward" ? "Write the town and the ward." : "Write the name of the work group." };
  const leader = s(fd, "leader", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!leader || !mobile.success) return { error: "Write the leader's name and 10-digit mobile number." };
  if (s(fd, "agreed", 5) !== "on") return { error: "Ask first if the leader is 18 or older, is not serving government staff and agrees, then tick the box." };
  if (holdsPrivate(fd, "leader", "name", "meets")) return { error: PRIVATE_NUMBER };
  const people = count(fd, "people", 999);
  const women = count(fd, "women", 999) ?? 0;
  if (!people) return { error: "Write how many people are in the team, with the leader." };
  if (women > people) return { error: "More women than people: check the numbers." };
  const next = s(fd, "next", 10);
  if (next && (!isDay(next) || daysTo(next) < 0 || daysTo(next) > 366)) return { error: "The next meeting must be today or later." };
  const id = s(fd, "id", 40);
  const group = isGroup({ kind: kind.data });
  const words = {
    ...place, mandal: village ? place.mandal : "", village: village ? place.village : undefined, kind: kind.data, name, leader, mobile: mobile.data, people, women,
    meets: (group && s(fd, "meets", 60)) || undefined, next: (group && next) || undefined,
  };
  if ((await workers.list("team")).some((t) => t.id !== id && workersTeamKey(t) === workersTeamKey(words))) return { error: "This one is already in the list. Change that one." };
  const t = now();
  if (!id) await workers.put("team", { ...words, id: newId(), acts: [], createdAt: t, updatedAt: t });
  else {
    const r = await workers.update("team", id, (x) => (inWorkersArea(u, x) ? void Object.assign(x, words, { updatedAt: t }) : NO));
    if ("error" in r) return r;
  }
  await log(u, "team", place.district);
  return { ok: true };
}

const changeTeam = async (fd: FormData, action: string, edit: (t: WorkersTeam) => string | void): Promise<WingResult> => {
  const u = await mayField();
  if (!u) return { error: NO };
  const r = await workers.update("team", s(fd, "id", 40), (t) => {
    if (!inWorkersArea(u, t)) return NO;
    const error = edit(t);
    if (error) return error;
    t.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.district);
  return { ok: true };
};
/** The monthly meeting, or something else that was useful. The colour follows from these days. */
export async function didWorkersTeam(fd: FormData): Promise<WingResult> {
  const day = dayIn(fd, "day", 60);
  const what = s(fd, "what", 120);
  const next = s(fd, "next", 10);
  if (!day) return { error: "Check the day." };
  if (what.length < 3) return { error: "Write what was done." };
  if (next && (!isDay(next) || daysTo(next) < 0 || daysTo(next) > 366)) return { error: "The next meeting must be today or later." };
  if (holdsPrivate(fd, "what")) return { error: PRIVATE_NUMBER };
  const met = s(fd, "met", 5) === "yes";
  return changeTeam(fd, "team.did", (t) => {
    if (t.acts.some((a) => a.day === day && a.what === what)) return "This is already written down.";
    t.acts = keepActs([{ day, what, met: met || undefined }, ...t.acts]);
    // The planned meeting is over. A work group gets its next date at once.
    if (isGroup(t) && met) t.next = next || undefined;
  });
}
/** Takes an activity back. */
export const undoWorkersTeam = async (fd: FormData): Promise<WingResult> =>
  changeTeam(fd, "team.undo", (t) => {
    const at = t.acts.findIndex((a) => a.day === s(fd, "day", 10) && a.what === s(fd, "what", 120));
    if (at < 0) return "This activity was not found.";
    t.acts.splice(at, 1);
  });

/* ---------- taking a line out, and election time ---------- */

const removeKind = async (fd: FormData, kind: "camp" | "team"): Promise<WingResult> => {
  const u = await mayField();
  const id = s(fd, "id", 40);
  const r = u && (await workers.get(kind, id));
  if (!u || !r || !inWorkersArea(u, r)) return { error: NO };
  await workers.remove(kind, id);
  await log(u, `${kind}.delete`, r.district);
  return { ok: true };
};
export const deleteCardCamp = async (fd: FormData) => removeKind(fd, "camp");
export const deleteWorkersTeam = async (fd: FormData) => removeKind(fd, "team");

export async function setWorkersElection(fd: FormData): Promise<WingResult> {
  const u = await me();
  const state = z.enum(["AP", "TG"]).safeParse(s(fd, "state", 5));
  if (!u || !state.success || !workersStateHead(u, state.data)) return { error: NO };
  const on = s(fd, "on", 5) === "yes";
  await workers.put("setting", { id: electionKey(state.data), on, at: now(), by: u.name });
  await log(u, on ? "election.on" : "election.off", states[state.data].en);
  return { ok: true };
}
