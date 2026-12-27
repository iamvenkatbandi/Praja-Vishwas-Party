import { z } from "zod";
import { can, inScope, requireAdmin } from "../auth";
import { audit, newId, now, read, tx, type AdminUser } from "../db";
import { farm } from "../farmers";
import { MAX_PROOF, proofType } from "../legal";
import { wingsOn } from "../wing-work";
import {
  canHold, centreOpen, centrePay, centreWeigh, damageCauses, electionKey, farmAccess, farmElection, farmField, farmManage, farmTypes, farmerKinds, inFarmArea, insuredKinds, pausedTypes, villageKey,
  type CropDamage, type FarmCase, type FarmType,
} from "@/lib/farmers";
import { dayIST, daysTo, fromLocalIST } from "@/lib/legal";
import { isValidDistrict, states } from "@/lib/places";
import { tidyName } from "@/lib/social";
import { mobileSchema } from "@/lib/validation";
import { PRIVATE_NUMBER, addMonths, answerKinds, hasPrivateNumber, wingOpen, type AnswerKind, type WingPlace, type WingState } from "@/lib/wing-work";

/*
 * The Farmers' Wing's daily work. Every change checks the person's access to that record again while it is locked.
 * The audit log gets the number of the record and the kind of change, never what was written.
 */

export type FarmResult = { ok: true; id?: string } | { error: string };

const s = (fd: FormData, k: string, max: number) => String(fd.get(k) || "").replaceAll("\0", "").trim().slice(0, max);
const isDay = (d: string) => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d));
const keys = <T extends object>(o: T) => Object.keys(o) as [Extract<keyof T, string>, ...Extract<keyof T, string>[]];
const NO = "You cannot do this here.";
const OUTSIDE = "This place is outside your area.";
const CLOSED = "This record is closed. Open it again first.";

async function me(): Promise<AdminUser | null> {
  const u = await requireAdmin();
  return can.farmers(u) && (await wingsOn()) ? u : null;
}
const log = (u: AdminUser, action: string, target: string) => tx((db) => audit(db, { actor: u.email, action: `farmers.${action}`, target }));
const line = (c: FarmCase, u: AdminUser, text: string) => void c.diary.unshift({ id: newId(), at: now(), by: u.name, text });
/** Whether any of these boxes holds an Aadhaar or bank account number. */
const private_ = (fd: FormData, ...boxes: string[]) => boxes.some((k) => hasPrivateNumber(s(fd, k, 5000)));

/** Changes a problem after checking the person's access. */
async function change(fd: FormData, need: "desk" | "full" | "manage", action: string, edit: (c: FarmCase, u: AdminUser) => string | void, closedToo = false): Promise<FarmResult> {
  const u = await me();
  if (!u) return { error: NO };
  const r = await farm.update("case", s(fd, "id", 40), (c) => {
    const access = farmAccess(u, c);
    if (need === "manage" ? !farmManage(u, c) : need === "full" ? access !== "full" : !access) return NO;
    if (!closedToo && !wingOpen(c)) return CLOSED;
    const error = edit(c, u);
    if (error) return error;
    c.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.caseNo);
  return { ok: true };
}

/* ---------- places, dates ---------- */

const placeSchema = z
  .object({
    state: z.enum(["AP", "TG"], "Choose the state."),
    district: z.string().min(1, "Choose the district."),
    constituency: z.string(),
    mandal: z.string().min(1, "Write the mandal."),
    village: z.string(),
  })
  .refine((v) => isValidDistrict(v.state, v.district), "Choose the district.");
/** The place in a form. A login that has only one state, district or constituency always gets its own. */
function placeIn(fd: FormData, u: AdminUser, village = false): { error: string } | WingPlace {
  const d = placeSchema.safeParse({
    state: u.scopeState || s(fd, "state", 5), district: u.scopeDistrict || s(fd, "district", 80), constituency: u.scopeConstituency || tidyName(s(fd, "constituency", 60)),
    mandal: s(fd, "mandal", 80), village: s(fd, "village", 80),
  });
  if (!d.success) return { error: d.error.issues[0].message };
  if (village && !d.data.village) return { error: "Write the village." };
  if (private_(fd, "mandal", "village", "constituency")) return { error: PRIVATE_NUMBER };
  return { ...d.data, constituency: d.data.constituency || undefined, village: d.data.village || undefined };
}
/** A next date: today or later, at most a year away. */
const nextIn = (fd: FormData, k = "nextDate") => {
  const day = s(fd, k, 10);
  if (!day) return { day: undefined };
  const far = isDay(day) ? daysTo(day) : -1;
  return far < 0 || far > 366 ? { error: "The next date must be today or later." } : { day };
};
const pastTime = (fd: FormData, k: string) => {
  const t = fromLocalIST(s(fd, k, 20));
  return t && Date.parse(t) <= Date.now() + 5 * 60e3 && Date.parse(t) > Date.now() - 400 * 864e5 ? t : "";
};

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

const nextNo = (u: AdminUser, action: string) => tx((db) => {
  const no = `FW-${String((db.counters.farmers = (db.counters.farmers ?? 0) + 1)).padStart(5, "0")}`;
  audit(db, { actor: u.email, action: `farmers.${action}`, target: no });
  return no;
});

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
  if (private_(fd, ...TEXTS)) return { error: PRIVATE_NUMBER };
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
  if (private_(fd, ...TEXTS)) return { error: PRIVATE_NUMBER };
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

/** Gives the work to a login of the area, to a mandal or village leader, or to both. A next date is always set. */
export async function giveFarmCase(fd: FormData): Promise<FarmResult> {
  const holderId = s(fd, "holderId", 40);
  const localName = s(fd, "localName", 100);
  const localMobile = mobileSchema.safeParse(s(fd, "localMobile", 20));
  if (!holderId && !localName) return { error: "Choose a person, or write the local leader who goes there." };
  if (localName && !localMobile.success) return { error: "Write the local leader's 10-digit mobile number." };
  if (private_(fd, "localName", "nextWhat")) return { error: PRIVATE_NUMBER };
  const next = nextIn(fd);
  if ("error" in next) return { error: next.error! };
  if (!next.day) return { error: "Set the next date." };
  const holder = await read((db) => db.admins.find((a) => a.id === holderId && a.active));
  return change(fd, "desk", "give", (c, u) => {
    if (holderId && !(holder && canHold(holder, c))) return "Choose a person from the list.";
    if (c.holderId !== holder?.id) line(c, u, holder ? `Given to ${holder.name}.` : "Taken back from the login that had it.");
    if (localName && localName !== c.localName) line(c, u, `Local leader who goes there: ${localName}.`);
    c.holderId = holder?.id;
    c.localName = localName || undefined;
    c.localMobile = localName ? localMobile.data : undefined;
    if (!c.constituency && holder?.role === "farmers_place" && holder.scopeDistrict === c.district) c.constituency = holder.scopeConstituency;
    if (c.status === "new") c.status = "given";
    c.nextDate = next.day;
    c.nextWhat = s(fd, "nextWhat", 160) || undefined;
  });
}

/** One line in the diary, with the next date if there is one. */
export async function addFarmLine(fd: FormData): Promise<FarmResult> {
  const text = s(fd, "text", 1000);
  if (!text) return { error: "Write what was done." };
  if (private_(fd, "text", "nextWhat")) return { error: PRIVATE_NUMBER };
  const next = nextIn(fd);
  if ("error" in next) return { error: next.error! };
  return change(fd, "desk", "diary", (c, u) => {
    line(c, u, text);
    if (next.day) {
      c.nextDate = next.day;
      c.nextWhat = s(fd, "nextWhat", 160) || undefined;
    }
    if (c.status === "given" && farmAccess(u, c) === "full") c.status = "active";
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

/** Writes the answer: what the office, bank or company said, even when it is no. */
export async function answerFarmCase(fd: FormData): Promise<FarmResult> {
  const kind = s(fd, "kind", 10) as AnswerKind;
  const text = s(fd, "text", 1000);
  if (!(kind in answerKinds) || !text) return { error: "Choose the result and write the answer." };
  if (private_(fd, "text")) return { error: PRIVATE_NUMBER };
  return change(fd, "full", "answer", (c, u) => {
    c.answer = { kind, text, at: now(), by: u.name };
    c.status = "active";
    line(c, u, `Answer written: ${answerKinds[kind]}.`);
  });
}

/** Closes a record after the person was told. If it came from the Grievance desk, the ticket gets the answer too. */
export async function closeFarmCase(fd: FormData): Promise<FarmResult> {
  if (s(fd, "told", 5) !== "on") return { error: "Tell the person the answer first, then tick the box." };
  let done: FarmCase | undefined;
  const r = await change(fd, "full", "close", (c, u) => {
    if (!c.answer) return "Write the answer first.";
    c.status = "closed";
    c.closedAt = now();
    c.nextDate = c.nextWhat = undefined;
    line(c, u, "The person was told the answer. Closed.");
    done = c;
  });
  if ("ok" in r && done?.ticketNo) {
    const { ticketNo, caseNo, type, answer } = done;
    await tx((db) => {
      const g = db.grievances.find((x) => x.ticketNo === ticketNo);
      if (!g) return;
      g.status = answer!.kind === "yes" ? "resolved" : "closed";
      // A family's answer stays in its closed record: the Grievance desk can read the ticket.
      if (type !== "family") g.publicUpdate = answer!.text;
      g.notes.unshift({ at: now(), by: "Farmers' Wing", text: `${caseNo} is closed.` });
      g.updatedAt = now();
    });
  }
  return r;
}

export async function reopenFarmCase(fd: FormData): Promise<FarmResult> {
  return change(fd, "manage", "reopen", (c, u) => {
    if (wingOpen(c)) return "This record is open.";
    if (c.erasedAt) return "The person's details were removed, so it stays closed.";
    c.status = c.holderId || c.localName ? "active" : "new";
    c.answer = c.closedAt = undefined;
    c.nextDate = dayIST();
    c.nextWhat = undefined;
    line(c, u, "Opened again.");
  }, true);
}

/** Removes everything about the person when they ask for it. The number stays, for the monthly count. */
export async function eraseFarmPerson(fd: FormData): Promise<FarmResult> {
  let files: string[] = [];
  const r = await change(fd, "manage", "erase", (c, u) => {
    files = c.files.map((f) => f.id);
    const t = now();
    Object.assign(c, { name: "", mobile: "", summary: "", title: farmTypes[c.type], village: undefined, localName: undefined, localMobile: undefined, files: [], erasedAt: t, agreedAt: undefined, status: "closed", closedAt: c.closedAt ?? t, nextDate: undefined, nextWhat: undefined });
    if (c.answer) c.answer.text = "";
    c.diary = [];
    line(c, u, "The person's details, the diary and the files were removed.");
  }, true);
  if ("ok" in r) await Promise.all(files.map(farm.deleteFile));
  return r;
}

export async function addFarmFile(fd: FormData): Promise<FarmResult> {
  const u = await me();
  const id = s(fd, "id", 40);
  const title = s(fd, "title", 120);
  const file = fd.get("file");
  if (!title) return { error: "Write what it is." };
  if (private_(fd, "title")) return { error: PRIVATE_NUMBER };
  if (!(file instanceof File) || !file.size) return { error: "Choose a photo or PDF." };
  if (file.size > MAX_PROOF) return { error: "The file is bigger than 4 MB." };
  const c = u && (await farm.get("case", id));
  if (!u || !c || farmAccess(u, c) !== "full") return { error: NO };
  const data = Buffer.from(await file.arrayBuffer());
  const type = proofType(data);
  if (!type) return { error: "Only JPG, PNG or PDF files." };
  const fileId = await farm.storeFile(id, type, data);
  const r = await change(fd, "full", "file", (x, by) => {
    if (x.files.length >= 40) return "This record already has 40 files.";
    x.files.unshift({ id: fileId, title, at: now(), by: by.name, type });
  });
  if ("error" in r) await farm.deleteFile(fileId);
  return r;
}

export async function removeFarmFile(fd: FormData): Promise<FarmResult> {
  const file = s(fd, "file", 40);
  const r = await change(fd, "manage", "file.remove", (c) => {
    if (!c.files.some((f) => f.id === file)) return "This file was not found.";
    c.files = c.files.filter((f) => f.id !== file);
  });
  if ("ok" in r) await farm.deleteFile(file);
  return r;
}

/** The Grievance desk passes a complaint about farming to the wing. The person keeps the same ticket number. */
export async function passToFarmers(fd: FormData): Promise<FarmResult> {
  const u = await requireAdmin();
  if (!can.grievances(u) || !(await wingsOn())) return { error: NO };
  const type = z.enum(keys(farmTypes)).safeParse(s(fd, "type", 20));
  if (!type.success) return { error: "Choose what the problem is about." };
  const id = s(fd, "id", 60);
  const g = await read((db) => db.grievances.find((x) => x.id === id));
  if (!g || !inScope(u, g)) return { error: "This complaint was not found." };
  if (g.passedTo) return { error: `Already passed: ${g.passedTo}.` };
  if (g.state !== "AP" && g.state !== "TG") return { error: "The wing works only in Andhra Pradesh and Telangana." };
  if (await paused(g.state, type.data)) return { error: PAUSED };
  const caseNo = await nextNo(u, "from_grievance");
  // Marked first, so that two people cannot pass the same complaint twice.
  const taken = await tx((db) => {
    const x = db.grievances.find((y) => y.id === id);
    if (!x || x.passedTo) return true;
    x.passedTo = caseNo;
    x.status = "forwarded";
    x.assignedTo = "Farmers' Wing";
    x.publicUpdate ||= x.language === "te" ? "మీ సమస్యను మా రైతు విభాగానికి పంపాం. వారు మీకు ఫోన్ చేస్తారు." : "We have passed your problem to our Farmers' Wing. They will call you.";
    x.notes.unshift({ at: now(), by: u.name, text: `Passed to the Farmers' Wing as ${caseNo}.` });
    x.updatedAt = now();
    return false;
  });
  if (taken) return { error: "Already passed by somebody else." };
  const t = now();
  try {
    await farm.put("case", {
      state: g.state, district: g.district, mandal: g.mandal || "Not given", village: g.village, id: newId(), caseNo, type: type.data, farmer: "owner",
      damage: type.data === "damage" ? { crop: "", cause: "", insured: "ask" } : undefined, title: `${farmTypes[type.data]}, from the Grievance desk`, summary: g.description.slice(0, 2000),
      name: g.name, mobile: g.mobile, agreedAt: g.createdAt, ticketNo: g.ticketNo, status: "new",
      diary: [{ id: newId(), at: t, by: u.name, text: `Came from the Grievance desk, ticket ${g.ticketNo}. The person agreed on the website.` }], files: [], createdAt: t, createdBy: u.name, updatedAt: t,
    });
  } catch (e) {
    await tx((db) => {
      const x = db.grievances.find((y) => y.id === id);
      if (x) x.passedTo = undefined;
    });
    throw e;
  }
  return { ok: true };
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
  if (private_(fd, "name", "crop")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u);
  if ("error" in place) return place;
  if (!inFarmArea(u, place)) return { error: OUTSIDE };
  const next = nextIn(fd, "nextVisit");
  if ("error" in next) return { error: next.error! };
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
  if (private_(fd, "note")) return { error: PRIVATE_NUMBER };
  const next = nextIn(fd, "nextVisit");
  if ("error" in next) return { error: next.error! };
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
  const place = placeIn(fd, u, true);
  if ("error" in place) return place;
  if (!inFarmArea(u, place)) return { error: OUTSIDE };
  const day = s(fd, "day", 10);
  const time = s(fd, "time", 5);
  if (!isDay(day) || Math.abs(daysTo(day)) > 366) return { error: "Check the date." };
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "Check the time." };
  if (private_(fd, "spot")) return { error: PRIVATE_NUMBER };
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
  if (private_(fd, "problems")) return { error: PRIVATE_NUMBER };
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
  if (private_(fd, "leader")) return { error: PRIVATE_NUMBER };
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
