import { z } from "zod";
import { can, requireAdmin } from "../auth";
import { newId, now, type AdminUser } from "../db";
import { listProCases, professionals, prosOn } from "../professionals";
import { wingCases } from "../wing-cases";
import { NO, OUTSIDE, holdsPrivate, isDay, keys, nextIn, placeIn, s, type WingResult } from "../wing-forms";
import { tellAsker } from "../wing-pass";
import {
  backFrom, councilSeats, expertJobs, expertPlaces, inExpertArea, inProArea, mandalKey, proAccess, proCallers, proCanHold, proField, proManage, proPaused, proStateHead, proTeamKey, proTeamKinds, proTypes,
  type ProCase, type ProExpert, type ProTeam, type ProType, type ServiceDay,
} from "@/lib/professionals";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { mobileSchema } from "@/lib/validation";
import { PRIVATE_NUMBER, answerKinds, electionKey, keepActs, wingOpen, type WingState } from "@/lib/wing-work";

/* The Professionals' Wing's daily work. What every wing does with a problem is in server/wing-cases.ts. */

async function me(): Promise<AdminUser | null> {
  const u = await requireAdmin();
  return can.professionals(u) && (await prosOn()) ? u : null;
}
const mayField = async () => {
  const u = await me();
  return u && proField(u) ? u : null;
};

const cases = wingCases<ProCase>({
  key: "professionals", name: "Professionals' Wing", prefix: "PW", counter: "professionals", me, placeRole: "professionals_place",
  store: { get: (id) => professionals.get("case", id), put: (c) => professionals.put("case", c), update: (id, change) => professionals.update("case", id, change), storeFile: professionals.storeFile, deleteFile: professionals.deleteFile },
  rules: { access: proAccess, manage: proManage, canHold: proCanHold },
  isClosed: () => false,
  forget: (c) => ({ title: proTypes[c.type], expert: undefined, backDay: undefined }),
  // The person is called once more after a month. A question of another wing is followed up there.
  onClose: (c) => void (c.backDay = c.asked ? undefined : backFrom()),
  onReopen: (c) => void (c.backDay = c.back = undefined),
});
const { log, line, change, nextNo } = cases;
export const giveProCase = async (fd: FormData) => cases.give(fd);
export const addProLine = async (fd: FormData) => cases.addLine(fd);
export const closeProCase = async (fd: FormData) => cases.close(fd);
export const reopenProCase = async (fd: FormData) => cases.reopen(fd);
export const eraseProPerson = async (fd: FormData) => cases.erase(fd);
export const addProFile = async (fd: FormData) => cases.addFile(fd);
export const removeProFile = async (fd: FormData) => cases.removeFile(fd);

/** Writes the expert's answer. When another wing asked, the answer goes into its diary too. */
export async function answerProCase(fd: FormData): Promise<WingResult> {
  const r = await cases.answer(fd);
  const c = "ok" in r ? await professionals.get("case", s(fd, "id", 40)) : null;
  if (c?.asked && c.answer) await tellAsker(c.asked, c.answer.by, `Answer of the expert (${c.caseNo}, ${answerKinds[c.answer.kind].toLowerCase()}): ${c.answer.text}`);
  return r;
}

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

const electionOn = async (state: string) => !!(await professionals.get("setting", electionKey(state as WingState)))?.on;

/* ---------- questions ---------- */

const PAUSED = "Election time is on in this state. No names are taken for loans, insurance and schemes until it is over. Tell the person which office to go to.";

function wordsIn(fd: FormData) {
  const title = s(fd, "title", 120);
  if (title.length < 3) return { error: "Write the question in a few words." };
  if (holdsPrivate(fd, "title", "summary")) return { error: PRIVATE_NUMBER };
  return { title, summary: s(fd, "summary", 2000) };
}

/** Writes down a question, after the person agreed. */
export async function addProCase(fd: FormData): Promise<WingResult> {
  const u = await me();
  const type = z.enum(keys(proTypes)).safeParse(s(fd, "type", 20));
  const who = z.enum(["self", "family"]).safeParse(s(fd, "who", 10));
  if (!u) return { error: NO };
  if (!type.success) return { error: "Choose what the question is about." };
  if (!who.success) return { error: "Choose whose name you write." };
  if (s(fd, "agreed", 5) !== "on" || s(fd, "adult", 5) !== "on") return { error: "Tick both boxes first: the person is 18 or older, and agreed." };
  const name = s(fd, "name", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!name || !mobile.success) return { error: "Write the person's name and 10-digit mobile number." };
  if (holdsPrivate(fd, "name")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inProArea(u, place)) return { error: OUTSIDE };
  if (proPaused.includes(type.data) && (await electionOn(place.state))) return { error: PAUSED };
  const words = wordsIn(fd);
  if ("error" in words) return { error: words.error! };
  const t = now();
  // A constituency coordinator who writes down a question has the work at once.
  const own = u.role === "professionals_place";
  const c: ProCase = {
    ...place, ...words, id: newId(), caseNo: await nextNo(u, "call"), type: type.data, who: who.data, name, mobile: mobile.data,
    agreedAt: t, status: own ? "given" : "new", holderId: own ? u.id : undefined, nextDate: own ? dayIST() : undefined, nextWhat: own ? "Find an expert" : undefined,
    diary: [{ id: newId(), at: t, by: u.name, text: "Question written down. The person agreed that we keep their name and number." }], files: [], createdAt: t, createdBy: u.name, updatedAt: t,
  };
  await professionals.put("case", c);
  return { ok: true, id: c.id };
}

/** Corrects the kind, the place, the words and who the person is. */
export async function editProCase(fd: FormData): Promise<WingResult> {
  const who = z.enum(keys(proCallers)).safeParse(s(fd, "who", 10));
  const type = z.enum(keys(proTypes)).safeParse(s(fd, "type", 20));
  if (!who.success) return { error: "Choose whose name is written here." };
  if (!type.success) return { error: "Choose what the question is about." };
  return change(fd, "manage", "edit", (c, u) => {
    const place = placeIn(fd, u, {});
    if ("error" in place) return place.error;
    if (!inProArea(u, place)) return OUTSIDE;
    const words = wordsIn(fd);
    if ("error" in words) return words.error;
    // Another kind of question needs another expert.
    if (c.type !== type.data) c.expert = undefined;
    Object.assign(c, place, words, { type: type.data as ProType, who: c.asked ? c.who : who.data });
    line(c, u, "Details corrected.");
  });
}

/** The Grievance desk passes a complaint that needs an expert to the wing. The person keeps the same ticket number. */
export async function passToProfessionals(fd: FormData): Promise<WingResult> {
  const u = await requireAdmin();
  if (!can.grievances(u) || !(await prosOn())) return { error: NO };
  const type = z.enum(keys(proTypes)).safeParse(s(fd, "type", 20));
  if (!type.success) return { error: "Choose what the question is about." };
  return cases.takeComplaint(fd, u, "వృత్తి నిపుణుల", async (state) => proPaused.includes(type.data) && (await electionOn(state)) && PAUSED, {
    title: `${proTypes[type.data]}, from the Grievance desk`, type: type.data, who: "ask",
  });
}

/** An expert was asked and said yes to this question. Their number goes to the person only if the expert agreed to that. */
export async function setProExpert(fd: FormData): Promise<WingResult> {
  const talks = z.enum(["yes", "no"]).safeParse(s(fd, "talks", 5));
  const next = nextIn(fd);
  if (s(fd, "asked", 5) !== "on") return { error: "Phone the expert first. When they say yes, tick the box." };
  if (!talks.success) return { error: "Ask the expert if the person may have the phone number." };
  if ("error" in next) return next;
  if (!next.day) return { error: "Set the day by which the expert answers." };
  const e = await professionals.get("expert", s(fd, "expert", 40));
  return change(fd, "desk", "expert", (c, u) => {
    if (c.answer) return "The answer is written already.";
    if (!e?.check || e.state !== c.state || !inExpertArea(u, e)) return "Choose an expert from the list.";
    c.expert = { id: e.id, name: e.name, talks: talks.data === "yes", at: now() };
    if (c.status !== "active") c.status = "active";
    c.nextDate = next.day;
    c.nextWhat = "Ask the expert for the answer";
    // Without the name: the diary stays when an expert leaves the list.
    line(c, u, `An expert said yes: ${expertJobs[e.job].toLowerCase()}. ${talks.data === "yes" ? "The person may have the expert's number." : "The expert tells us the answer, and we tell the person."}`);
  });
}
export const dropProExpert = async (fd: FormData): Promise<WingResult> =>
  change(fd, "desk", "expert.drop", (c, u) => {
    if (!c.expert || c.answer) return NO;
    c.expert = undefined;
    line(c, u, "The expert cannot help. Another one is needed.");
  });

/** A month after closing the person was called again. Not solved: the question opens again. */
export async function backProCase(fd: FormData): Promise<WingResult> {
  const solved = z.enum(["yes", "no"]).safeParse(s(fd, "solved", 5));
  if (!solved.success) return { error: "Choose what the person said." };
  return change(fd, "desk", "back", (c, u) => {
    if (wingOpen(c) || !c.backDay || c.back || c.erasedAt) return "There is nothing to ask now.";
    if (solved.data === "yes") {
      c.back = { at: now(), by: u.name };
      line(c, u, "Called after a month: it is solved.");
      return;
    }
    Object.assign(c, { status: "active", answer: undefined, closedAt: undefined, backDay: undefined, nextDate: dayIST(), nextWhat: "Ask the expert again" });
    line(c, u, "Called after a month: it is not solved. Opened again.");
  }, true);
}

/* ---------- experts ---------- */

/** A professional who agreed to give time. Serving government staff are never written down. */
export async function saveProExpert(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const job = z.enum(keys(expertJobs)).safeParse(s(fd, "job", 20));
  const works = z.enum(keys(expertPlaces)).safeParse(s(fd, "works", 20));
  const name = s(fd, "name", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  const skill = s(fd, "skill", 120);
  if (!works.success) return { error: "Ask first where the person works." };
  if (works.data === "government") return { error: "Serving government staff cannot work for a party. Do not write this person down. They can join after they retire." };
  const legalOk = works.data === "ask" ? s(fd, "legalOk", 5) === "on" : undefined;
  if (legalOk === false) return { error: "Ask the Legal Wing first if this person's service rules allow it." };
  if (s(fd, "agreed", 5) !== "on" || s(fd, "adult", 5) !== "on") return { error: "Tick both boxes first: the person is 18 or older, and agreed." };
  if (!job.success) return { error: "Choose the profession." };
  if (!name || !mobile.success) return { error: "Write the name and 10-digit mobile number." };
  if (skill.length < 2) return { error: "Write the degree and what the person knows best." };
  if (holdsPrivate(fd, "name", "skill")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inProArea(u, place)) return { error: OUTSIDE };
  const id = s(fd, "id", 40);
  if ((await professionals.list("expert")).some((e) => e.id !== id && e.mobile === mobile.data)) return { error: "This number is already in the list." };
  const t = now();
  const words = { ...place, job: job.data, name, mobile: mobile.data, skill, works: works.data, legalOk, updatedAt: t };
  if (!id) await professionals.put("expert", { ...words, id: newId(), agreedAt: t, by: u.name, createdAt: t });
  else {
    const r = await professionals.update("expert", id, (e) => {
      if (!inProArea(u, e)) return NO;
      // Another job or degree needs a new look at the proof.
      const same = e.job === words.job && e.skill === words.skill && e.name === words.name;
      Object.assign(e, words, !same && { check: undefined });
    });
    if ("error" in r) return r;
  }
  await log(u, "expert", place.district);
  return { ok: true };
}

const changeExpert = async (fd: FormData, action: string, edit: (e: ProExpert, u: AdminUser) => string | void): Promise<WingResult> => {
  const u = await mayField();
  if (!u) return { error: NO };
  const r = await professionals.update("expert", s(fd, "id", 40), (e) => {
    if (!inProArea(u, e)) return NO;
    const error = edit(e, u);
    if (error) return error;
    e.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.district);
  return { ok: true };
};
/** Somebody saw the proof of the job and the degree. No copy is kept. */
export async function checkProExpert(fd: FormData): Promise<WingResult> {
  if (s(fd, "seen", 5) !== "on") return { error: "Look at the proof first, then tick the box." };
  return changeExpert(fd, "expert.checked", (e, u) => void (e.check = { at: now(), by: u.name }));
}
/** The ready list for floods and cyclones: the expert said yes today, or wants to leave it. */
export const readyProExpert = async (fd: FormData) => changeExpert(fd, "expert.ready", (e) => void (e.ready = s(fd, "ready", 5) === "yes" ? dayIST() : undefined));

/** Takes an expert out for good, also from every question and Service Day. They can ask for it at any time. */
export async function deleteProExpert(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  const id = s(fd, "id", 40);
  const e = u && (await professionals.get("expert", id));
  if (!u || !e || !inProArea(u, e)) return { error: NO };
  for (const c of (await listProCases()).filter((x) => x.expert?.id === id)) {
    await professionals.update("case", c.id, (x) => {
      if (x.expert?.id !== id) return "";
      x.expert = undefined;
      if (wingOpen(x) && !x.answer) line(x, u, "The expert left the list. Another one is needed.");
    });
  }
  for (const d of (await professionals.list("day")).filter((x) => x.experts.some((y) => y.id === id))) {
    await professionals.update("day", d.id, (x) => void (x.experts = x.experts.map((y) => (y.id === id ? { ...y, id: "", name: "" } : y)).filter((y) => y.id || x.status === "held")));
  }
  await professionals.remove("expert", id);
  await log(u, "expert.delete", e.district);
  return { ok: true };
}

/* ---------- Service Days ---------- */

const STOPPED = "Election time is on in this state. A Service Day needs a yes from the Legal Wing first.";

export async function saveServiceDay(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const day = s(fd, "day", 10);
  if (!isDay(day) || Math.abs(daysTo(day)) > 366) return { error: "Choose the date." };
  if (holdsPrivate(fd, "spot")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u);
  if ("error" in place) return place;
  if (!inProArea(u, place)) return { error: OUTSIDE };
  const id = s(fd, "id", 40);
  const legal = s(fd, "legalOk", 5) === "on";
  if (!legal && daysTo(day) >= 0 && (await electionOn(place.state))) return { error: STOPPED };
  const t = now();
  const words = { ...place, day, spot: s(fd, "spot", 120) || undefined, updatedAt: t };
  if ((await professionals.list("day")).some((d) => d.id !== id && d.day === day && mandalKey(d) === mandalKey(place))) return { error: "This mandal already has a Service Day on that date." };
  const legalOk = legal ? { at: t, by: u.name } : undefined;
  if (!id) await professionals.put("day", { ...words, id: newId(), status: "planned", experts: [], legalOk, by: u.name, createdAt: t });
  else {
    const r = await professionals.update("day", id, (d) => {
      if (!inProArea(u, d)) return NO;
      if (d.status === "held" && daysTo(day) > 0) return "This Service Day was held, so its date cannot be later than today.";
      // A yes of the Legal Wing is for one date. A day that was not held and gets a new date is planned again.
      const moved = d.day !== day;
      Object.assign(d, words, { legalOk: legalOk ?? (moved ? undefined : d.legalOk) }, d.status === "missed" && moved && { status: "planned" });
    });
    if ("error" in r) return r;
  }
  await log(u, "day", place.district);
  return { ok: true };
}

const changeDay = async (fd: FormData, action: string, edit: (d: ServiceDay, u: AdminUser) => string | void): Promise<WingResult> => {
  const u = await mayField();
  if (!u) return { error: NO };
  const r = await professionals.update("day", s(fd, "id", 40), (d) => {
    if (!inProArea(u, d)) return NO;
    const error = edit(d, u);
    if (error) return error;
    d.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.district);
  return { ok: true };
};
/** The experts who said yes to this day. */
export async function setDayExperts(fd: FormData): Promise<WingResult> {
  const ids = fd.getAll("expert").map(String);
  const all = await professionals.list("expert");
  return changeDay(fd, "day.experts", (d, u) => {
    if (d.status !== "planned") return "This Service Day is over.";
    const chosen = all.filter((e) => ids.includes(e.id) && e.check && e.state === d.state && inExpertArea(u, e));
    // Experts whom this person cannot see stay on the day.
    const kept = d.experts.filter((x) => !all.some((e) => e.id === x.id && inExpertArea(u, e)));
    d.experts = [...kept, ...chosen.map(({ id, name, job }) => ({ id, name, job }))];
  });
}
/** What happened on the day, in numbers. */
export async function endServiceDay(fd: FormData): Promise<WingResult> {
  const held = s(fd, "held", 5) === "yes";
  const [came, helped] = [count(fd, "came", 99999), count(fd, "helped", 99999)];
  if (held && (came === undefined || helped === undefined)) return { error: "Write how many people came and how many got help." };
  if (held && helped! > came!) return { error: "More people helped than came: check the numbers." };
  return changeDay(fd, held ? "day.held" : "day.missed", (d) => {
    if (daysTo(d.day) > 0) return "This Service Day is still to come.";
    Object.assign(d, { status: held ? "held" : "missed", came: held ? came : undefined, helped: held ? helped : undefined });
  });
}

/* ---------- council voters ---------- */

/** How many graduates or teachers were helped with the voter form on one day. No names. */
export async function addCouncilHelp(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const seat = z.enum(keys(councilSeats)).safeParse(s(fd, "seat", 20));
  if (!seat.success) return { error: "Choose the council seat." };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inProArea(u, place)) return { error: OUTSIDE };
  if (councilSeats[seat.data].state !== place.state) return { error: "This council seat is in the other state." };
  const day = dayIn(fd, "day", 60);
  const helped = count(fd, "helped", 5000);
  if (!day) return { error: "Check the day." };
  if (!helped) return { error: "Write how many people were helped." };
  await professionals.put("voters", { ...place, id: newId(), seat: seat.data, day, helped, by: u.name, createdAt: now() });
  await log(u, "voters", place.district);
  return { ok: true };
}

/* ---------- local teams ---------- */

export async function saveProTeam(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const kind = z.enum(keys(proTeamKinds)).safeParse(s(fd, "kind", 10));
  if (!kind.success) return { error: "Choose the kind of team." };
  const village = kind.data === "village";
  const place = placeIn(fd, u, village ? { mandal: true, village: true } : kind.data === "expert" ? { mandal: true } : {});
  if ("error" in place) return place;
  if (!inProArea(u, place)) return { error: OUTSIDE };
  const name = village ? undefined : s(fd, "name", 80);
  if (!village && !name) return { error: kind.data === "ward" ? "Write the town and the ward." : "Write the name of the team." };
  const leader = s(fd, "leader", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!leader || !mobile.success) return { error: "Write the leader's name and 10-digit mobile number." };
  if (s(fd, "agreed", 5) !== "on") return { error: "Ask first if the leader is 18 or older, is not serving government staff and agrees, then tick the box." };
  if (holdsPrivate(fd, "leader", "name")) return { error: PRIVATE_NUMBER };
  const people = count(fd, "people", 999);
  const women = count(fd, "women", 999) ?? 0;
  if (!people) return { error: "Write how many people are in the team, with the leader." };
  if (women > people) return { error: "More women than people in the team: check the numbers." };
  const id = s(fd, "id", 40);
  const words = { ...place, mandal: village || kind.data === "expert" ? place.mandal : "", village: village ? place.village : undefined, kind: kind.data, name, leader, mobile: mobile.data, people, women };
  if ((await professionals.list("team")).some((t) => t.id !== id && proTeamKey(t) === proTeamKey(words))) return { error: "This team is already in the list. Change that one." };
  const t = now();
  if (!id) await professionals.put("team", { ...words, id: newId(), acts: [], createdAt: t, updatedAt: t });
  else {
    const r = await professionals.update("team", id, (x) => {
      if (!inProArea(u, x)) return NO;
      Object.assign(x, words, { updatedAt: t });
    });
    if ("error" in r) return r;
  }
  await log(u, "team", place.district);
  return { ok: true };
}

const changeTeam = async (fd: FormData, action: string, edit: (t: ProTeam) => string | void): Promise<WingResult> => {
  const u = await mayField();
  if (!u) return { error: NO };
  const r = await professionals.update("team", s(fd, "id", 40), (t) => {
    if (!inProArea(u, t)) return NO;
    const error = edit(t);
    if (error) return error;
    t.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.district);
  return { ok: true };
};
/** Something useful the team did. The colour follows from these days. */
export async function didProTeam(fd: FormData): Promise<WingResult> {
  const day = dayIn(fd, "day", 60);
  const what = s(fd, "what", 120);
  if (!day) return { error: "Check the day." };
  if (what.length < 3) return { error: "Write what the team did." };
  if (holdsPrivate(fd, "what")) return { error: PRIVATE_NUMBER };
  return changeTeam(fd, "team.did", (t) => void (t.acts = keepActs([{ day, what }, ...t.acts])));
}
/** Takes an activity back. */
export const undoProTeam = async (fd: FormData): Promise<WingResult> =>
  changeTeam(fd, "team.undo", (t) => {
    const at = t.acts.findIndex((a) => a.day === s(fd, "day", 10) && a.what === s(fd, "what", 120));
    if (at < 0) return "This activity was not found.";
    t.acts.splice(at, 1);
  });

/* ---------- taking a line out, and election time ---------- */

const removeKind = async (fd: FormData, kind: "day" | "voters" | "team"): Promise<WingResult> => {
  const u = await mayField();
  const id = s(fd, "id", 40);
  const r = u && (await professionals.get(kind, id));
  if (!u || !r || !inProArea(u, r)) return { error: NO };
  await professionals.remove(kind, id);
  await log(u, `${kind}.delete`, r.district);
  return { ok: true };
};
export const deleteServiceDay = async (fd: FormData) => removeKind(fd, "day");
export const deleteCouncilHelp = async (fd: FormData) => removeKind(fd, "voters");
export const deleteProTeam = async (fd: FormData) => removeKind(fd, "team");

export async function setProElection(fd: FormData): Promise<WingResult> {
  const u = await me();
  const state = z.enum(["AP", "TG"]).safeParse(s(fd, "state", 5));
  if (!u || !state.success || !proStateHead(u, state.data)) return { error: NO };
  const on = s(fd, "on", 5) === "yes";
  await professionals.put("setting", { id: electionKey(state.data), on, at: now(), by: u.name });
  await log(u, on ? "election.on" : "election.off", states[state.data].en);
  return { ok: true };
}
