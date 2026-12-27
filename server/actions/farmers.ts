import { z } from "zod";
import { can, requireAdmin } from "../auth";
import { newId, now, type AdminUser } from "../db";
import { farm } from "../farmers";
import { wingCases } from "../wing-cases";
import { NO, OUTSIDE, holdsPrivate, isDay, keys, nextIn, pastTime, placeIn, s, type WingResult } from "../wing-forms";
import { wingsOn } from "../wing-work";
import {
  canHold, centreOpen, centrePay, centreWeigh, damageCauses, farmAccess, farmElection, farmField, farmManage, farmTypes, farmerKinds, inFarmArea, insuredKinds, pausedTypes, villageKey,
  type CropDamage, type FarmCase, type FarmType,
} from "@/lib/farmers";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { mobileSchema } from "@/lib/validation";
import { PRIVATE_NUMBER, addMonths, electionKey, type WingState } from "@/lib/wing-work";

/* The Farmers' Wing's daily work. What every wing does with a problem is in server/wing-cases.ts. */

export type FarmResult = WingResult;

async function me(): Promise<AdminUser | null> {
  const u = await requireAdmin();
  return can.farmers(u) && (await wingsOn()) ? u : null;
}

const cases = wingCases<FarmCase>({
  key: "farmers", name: "Farmers' Wing", prefix: "FW", counter: "farmers", me, placeRole: "farmers_place",
  store: { get: (id) => farm.get("case", id), put: (c) => farm.put("case", c), update: (id, change) => farm.update("case", id, change), storeFile: farm.storeFile, deleteFile: farm.deleteFile },
  rules: { access: farmAccess, manage: farmManage, canHold },
  isClosed: (c) => c.type === "family",
  forget: (c) => ({ title: farmTypes[c.type] }),
});
const { log, line, change, nextNo } = cases;
export const giveFarmCase = async (fd: FormData) => cases.give(fd);
export const addFarmLine = async (fd: FormData) => cases.addLine(fd);
export const answerFarmCase = async (fd: FormData) => cases.answer(fd);
export const closeFarmCase = async (fd: FormData) => cases.close(fd);
export const reopenFarmCase = async (fd: FormData) => cases.reopen(fd);
export const eraseFarmPerson = async (fd: FormData) => cases.erase(fd);
export const addFarmFile = async (fd: FormData) => cases.addFile(fd);
export const removeFarmFile = async (fd: FormData) => cases.removeFile(fd);

/* ---------- help calls, crop damage and family support ---------- */

function damageIn(fd: FormData): { error: string } | CropDamage {
  const crop = s(fd, "crop", 60);
  const acres = Number(s(fd, "acres", 10));
  const cause = s(fd, "cause", 40);
  const insured = z.enum(keys(insuredKinds)).safeParse(s(fd, "insured", 5));
  const at = pastTime(fd, "damageAt");
  if (!insured.success) return { error: "Ask first if the crop is insured." };
  if (!crop) return { error: "Write the crop." };
  if (!(damageCauses as readonly string[]).includes(cause)) return { error: "Choose what damaged the crop." };
  if (!at) return { error: "Check the time of the damage." };
  if (s(fd, "acres", 10) && !(acres > 0 && acres < 1000)) return { error: "Check the acres." };
  return { crop, acres: acres || undefined, cause, at, insured: insured.data };
}

const TEXTS = ["title", "summary", "name", "crop"];

/** Whether names are not taken for this kind of help now, because an election is on. */
const paused = async (state: string, type: FarmType) => pausedTypes.includes(type) && !!(await farm.get("setting", electionKey(state as WingState)))?.on;
const PAUSED = "Election time is on in this state. No names are taken for loans and tenant papers until it is over. Tell the person which office to go to.";

/** Writes down a call, after the person agreed. */
export async function addFarmCase(fd: FormData): Promise<FarmResult> {
  const u = await me();
  const type = z.enum(keys(farmTypes)).safeParse(s(fd, "type", 20));
  if (!u || !can.addFarmers(u)) return { error: NO };
  if (!type.success) return { error: "Choose what the problem is about." };
  if (u.role === "farmers_family" && type.data !== "family") return { error: NO };
  if (s(fd, "adult", 5) !== "on" || s(fd, "agreed", 5) !== "on") return { error: "Tick both boxes first: the person is 18 or older, and agreed." };
  const place = placeIn(fd, u);
  if ("error" in place) return place;
  if (!inFarmArea(u, place)) return { error: OUTSIDE };
  if (await paused(place.state, type.data)) return { error: PAUSED };
  const farmer = z.enum(keys(farmerKinds)).safeParse(s(fd, "farmer", 10));
  if (!farmer.success) return { error: "Choose land owner, tenant farmer or farm worker." };
  const name = s(fd, "name", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!name || !mobile.success) return { error: "Write the person's name and 10-digit mobile number." };
  const title = s(fd, "title", 120);
  if (title.length < 3) return { error: "Write in a few words what happened." };
  if (holdsPrivate(fd, ...TEXTS)) return { error: PRIVATE_NUMBER };
  const damage = type.data === "damage" ? damageIn(fd) : undefined;
  if (damage && "error" in damage) return damage;
  const t = now();
  // A constituency coordinator who writes down a call has the work at once.
  const own = u.role === "farmers_place";
  const c: FarmCase = {
    ...place, id: newId(), caseNo: await nextNo(u, "call"), type: type.data, farmer: farmer.data, damage, title, summary: s(fd, "summary", 2000),
    name, mobile: mobile.data, agreedAt: t, status: own ? "given" : "new", holderId: own ? u.id : undefined,
    nextDate: own ? dayIST() : undefined, nextWhat: own ? "First step" : undefined,
    diary: [{ id: newId(), at: t, by: u.name, text: "Call written down. The person agreed that we keep their name and number." }], files: [], createdAt: t, createdBy: u.name, updatedAt: t,
  };
  await farm.put("case", c);
  // The helpline that writes down a family's call cannot open it afterwards.
  return { ok: true, id: farmAccess(u, c) ? c.id : undefined };
}

/** Corrects the place and words of a record. */
export async function editFarmCase(fd: FormData): Promise<FarmResult> {
  const title = s(fd, "title", 120);
  const farmer = z.enum(keys(farmerKinds)).safeParse(s(fd, "farmer", 10));
  if (title.length < 3) return { error: "Write in a few words what happened." };
  if (!farmer.success) return { error: "Choose land owner, tenant farmer or farm worker." };
  if (holdsPrivate(fd, ...TEXTS)) return { error: PRIVATE_NUMBER };
  return change(fd, "manage", "edit", (c, u) => {
    const place = placeIn(fd, u);
    if ("error" in place) return place.error;
    if (!inFarmArea(u, place)) return OUTSIDE;
    if (c.type === "damage") {
      const d = damageIn(fd);
      if ("error" in d) return d.error;
      c.damage = { ...c.damage, ...d };
    }
    Object.assign(c, place, { title, farmer: farmer.data, summary: s(fd, "summary", 2000) });
    line(c, u, "Details corrected.");
  });
}

const marks = { visited: ["visitedAt", "Field visited."], reported: ["reportedAt", "The farmer reported the loss."], survey: ["surveyAt", "The officer looked at the field."] } as const;
/** Marks a step of a crop damage record as done, at the time given. */
export async function markFarmDamage(fd: FormData): Promise<FarmResult> {
  const key = z.enum(keys(marks)).safeParse(s(fd, "mark", 10));
  const at = pastTime(fd, "at");
  if (!key.success) return { error: NO };
  if (!at) return { error: "Check the time." };
  return change(fd, "desk", key.data, (c, u) => {
    if (!c.damage) return NO;
    if (c.damage.at && at < c.damage.at) return "This time is before the damage.";
    const [field, words] = marks[key.data];
    c.damage[field] = at;
    line(c, u, words);
    if (key.data !== "reported" && c.status !== "active") c.status = "active";
  });
}

/** The Grievance desk passes a complaint about farming to the wing. The person keeps the same ticket number. */
export async function passToFarmers(fd: FormData): Promise<FarmResult> {
  const u = await requireAdmin();
  if (!can.grievances(u) || !(await wingsOn())) return { error: NO };
  const type = z.enum(keys(farmTypes)).safeParse(s(fd, "type", 20));
  if (!type.success) return { error: "Choose what the problem is about." };
  return cases.takeComplaint(fd, u, "రైతు", async (state) => (await paused(state, type.data)) && PAUSED, {
    title: `${farmTypes[type.data]}, from the Grievance desk`, type: type.data, farmer: "owner", damage: type.data === "damage" ? { crop: "", cause: "", insured: "ask" } : undefined,
  });
}

/* ---------- buying centres ---------- */

const mayField = async () => {
  const u = await me();
  return u && farmField(u) ? u : null;
};

export async function saveFarmCentre(fd: FormData): Promise<FarmResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const name = s(fd, "name", 120);
  const crop = s(fd, "crop", 60);
  if (!name || !crop) return { error: "Write the centre and the crop." };
  if (holdsPrivate(fd, "name", "crop")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u);
  if ("error" in place) return place;
  if (!inFarmArea(u, place)) return { error: OUTSIDE };
  const next = nextIn(fd, "nextVisit");
  if ("error" in next) return next;
  const id = s(fd, "id", 40);
  const t = now();
  if (!id) {
    await farm.put("centre", { ...place, id: newId(), name, crop, nextVisit: next.day, visits: [], createdAt: t, updatedAt: t });
  } else {
    const r = await farm.update("centre", id, (c) => {
      if (!inFarmArea(u, c)) return NO;
      Object.assign(c, place, { name, crop, nextVisit: next.day, updatedAt: t });
    });
    if ("error" in r) return r;
  }
  await log(u, "centre", place.district);
  return { ok: true };
}

/** What was seen at a centre. */
export async function addCentreVisit(fd: FormData): Promise<FarmResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const v = z.object({ open: z.enum(keys(centreOpen)), weigh: z.enum(keys(centreWeigh)), pay: z.enum(keys(centrePay)) }).safeParse({ open: s(fd, "open", 10), weigh: s(fd, "weigh", 10), pay: s(fd, "pay", 10) });
  const day = s(fd, "day", 10);
  if (!v.success) return { error: "Answer all three questions." };
  if (!isDay(day) || daysTo(day) > 0 || daysTo(day) < -60) return { error: "Check the day of the visit." };
  if (holdsPrivate(fd, "note")) return { error: PRIVATE_NUMBER };
  const next = nextIn(fd, "nextVisit");
  if ("error" in next) return next;
  const r = await farm.update("centre", s(fd, "id", 40), (c) => {
    if (!inFarmArea(u, c)) return NO;
    if (c.endedAt) return "The season of this centre is over.";
    c.visits = [{ id: newId(), day, ...v.data, note: s(fd, "note", 500) || undefined, by: u.name }, ...c.visits].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 60);
    c.nextVisit = next.day;
    c.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, "centre.visit", r.record.district);
  return { ok: true };
}

export async function endFarmCentre(fd: FormData): Promise<FarmResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const r = await farm.update("centre", s(fd, "id", 40), (c) => {
    if (!inFarmArea(u, c)) return NO;
    c.endedAt = c.endedAt ? undefined : now();
    c.nextVisit = undefined;
    c.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, "centre.season", r.record.district);
  return { ok: true };
}

/* ---------- village meetings ---------- */

export async function saveFarmMeeting(fd: FormData): Promise<FarmResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const place = placeIn(fd, u, { mandal: true, village: true });
  if ("error" in place) return place;
  if (!inFarmArea(u, place)) return { error: OUTSIDE };
  const day = s(fd, "day", 10);
  const time = s(fd, "time", 5);
  if (!isDay(day) || Math.abs(daysTo(day)) > 366) return { error: "Check the date." };
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "Check the time." };
  if (holdsPrivate(fd, "spot")) return { error: PRIVATE_NUMBER };
  const id = s(fd, "id", 40);
  const words = { ...place, day, time: time || undefined, spot: s(fd, "spot", 120) || undefined, updatedAt: now() };
  if (!id) await farm.put("meeting", { ...words, id: newId(), status: "planned", by: u.name, createdAt: now() });
  else {
    const r = await farm.update("meeting", id, (m) => {
      if (!inFarmArea(u, m)) return NO;
      if (m.status === "held" && daysTo(day) > 0) return "This meeting was already held.";
      Object.assign(m, words);
    });
    if ("error" in r) return r;
  }
  await log(u, "meeting", place.district);
  return { ok: true };
}

/** What happened: how many came and the problems raised, or that it was not held. */
export async function endFarmMeeting(fd: FormData): Promise<FarmResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const held = s(fd, "held", 5) === "yes";
  const [came, women] = ["came", "women"].map((k) => (/^\d{1,5}$/.test(s(fd, k, 6)) ? Number(s(fd, k, 6)) : undefined));
  if (held && !came) return { error: "Write how many people came." };
  if (held && women !== undefined && women > came!) return { error: "More women than people came: check the numbers." };
  if (holdsPrivate(fd, "problems")) return { error: PRIVATE_NUMBER };
  const r = await farm.update("meeting", s(fd, "id", 40), (m) => {
    if (!inFarmArea(u, m)) return NO;
    if (daysTo(m.day) > 0) return "This meeting is still to come.";
    m.status = held ? "held" : "missed";
    m.came = held ? came : undefined;
    m.women = held ? women : undefined;
    m.problems = (held && s(fd, "problems", 1500)) || undefined;
    m.by = u.name;
    m.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, "meeting.end", r.record.district);
  return { ok: true };
}

const removeKind = async (fd: FormData, kind: "meeting" | "team"): Promise<FarmResult> => {
  const u = await mayField();
  const id = s(fd, "id", 40);
  const r = u && (await farm.get(kind, id));
  if (!u || !r || !inFarmArea(u, r)) return { error: NO };
  await farm.remove(kind, id);
  await log(u, `${kind}.delete`, r.district);
  return { ok: true };
};
export const deleteFarmMeeting = async (fd: FormData) => removeKind(fd, "meeting");
export const deleteFarmTeam = async (fd: FormData) => removeKind(fd, "team");

/* ---------- local leaders ---------- */

export async function saveFarmTeam(fd: FormData): Promise<FarmResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const leader = s(fd, "leader", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!leader || !mobile.success) return { error: "Write the leader's name and 10-digit mobile number." };
  if (s(fd, "agreed", 5) !== "on") return { error: "Ask first if the leader is 18 or older and agrees, then tick the box." };
  if (holdsPrivate(fd, "leader")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u);
  if ("error" in place) return place;
  if (!inFarmArea(u, place)) return { error: OUTSIDE };
  const id = s(fd, "id", 40);
  if ((await farm.list("team")).some((t) => t.id !== id && villageKey(t) === villageKey(place))) return { error: "This place already has a leader in the list. Change that one." };
  const t = now();
  if (!id) await farm.put("team", { ...place, id: newId(), leader, mobile: mobile.data, days: [dayIST()], createdAt: t, updatedAt: t });
  else {
    const r = await farm.update("team", id, (x) => {
      if (!inFarmArea(u, x)) return NO;
      Object.assign(x, place, { leader, mobile: mobile.data, updatedAt: t });
    });
    if ("error" in r) return r;
  }
  await log(u, "team", place.district);
  return { ok: true };
}

/** Somebody of the wing spoke to this leader today. */
export async function spokeFarmTeam(fd: FormData): Promise<FarmResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const r = await farm.update("team", s(fd, "id", 40), (x) => {
    if (!inFarmArea(u, x)) return NO;
    // A year of days is enough for the monthly reports.
    const from = `${addMonths(dayIST().slice(0, 7), -13)}-01`;
    x.days = [dayIST(), ...x.days.filter((d) => d !== dayIST() && d >= from)];
    x.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, "team.spoke", r.record.district);
  return { ok: true };
}

/* ---------- election time ---------- */

export async function setFarmElection(fd: FormData): Promise<FarmResult> {
  const u = await me();
  const state = z.enum(["AP", "TG"]).safeParse(s(fd, "state", 5));
  if (!u || !state.success || !farmElection(u, state.data)) return { error: NO };
  const on = s(fd, "on", 5) === "yes";
  await farm.put("setting", { id: electionKey(state.data), on, at: now(), by: u.name });
  await log(u, on ? "election.on" : "election.off", states[state.data].en);
  return { ok: true };
}
