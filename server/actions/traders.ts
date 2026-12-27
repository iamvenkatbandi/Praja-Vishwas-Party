import { z } from "zod";
import { can, requireAdmin } from "../auth";
import { newId, now, type AdminUser } from "../db";
import { NO, OUTSIDE, holdsPrivate, isDay, keys, placeIn, s, type WingResult } from "../wing-forms";
import { newTraderCase, traderCases, traders, tradersMe as me, tradersOn } from "../traders";
import {
  inTradersArea, insuredKinds, isGroup, isLoss, isPaper, newLoss, orderNeeds, paperName, paperStates, papersOf, remindNow, reminderKinds, stepName, traderCallers, traderTypes, tradersAccess, tradersField, tradersPaused, tradersStateHead, tradersTeamKey, tradersTeamKinds,
  type HelpDay, type JointOrder, type Loss, type LossPaper, type LossStep, type PaperReminder, type TraderCase, type TraderType, type TradersTeam,
} from "@/lib/traders";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { mobileSchema } from "@/lib/validation";
import { PRIVATE_NUMBER, electionKey, keepActs, type WingState } from "@/lib/wing-work";

/* The Traders' Wing's daily work. What every wing does with a problem is in server/wing-cases.ts. */

const mayField = async () => {
  const u = await me();
  return u && tradersField(u) ? u : null;
};

const { log, line, change } = traderCases;
export const giveTraderCase = async (fd: FormData) => traderCases.give(fd);
export const addTraderLine = async (fd: FormData) => traderCases.addLine(fd);
export const answerTraderCase = async (fd: FormData) => traderCases.answer(fd);
export const closeTraderCase = async (fd: FormData) => traderCases.close(fd);
export const reopenTraderCase = async (fd: FormData) => traderCases.reopen(fd);
export const eraseTrader = async (fd: FormData) => traderCases.erase(fd);
export const addTraderFile = async (fd: FormData) => traderCases.addFile(fd);
export const removeTraderFile = async (fd: FormData) => traderCases.removeFile(fd);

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

/* ---------- help calls, losses and papers ---------- */

const electionOn = async (state: string) => !!(await traders.get("setting", electionKey(state as WingState)))?.on;
/** Whether names are not taken for this kind of help now, because an election is on. */
const paused = async (state: string, type: TraderType) => tradersPaused.includes(type) && (await electionOn(state));
const PAUSED = "Election time is on in this state. No names are taken for loans and schemes until it is over. Tell the person to go to the bank or the municipality.";

/** The person whose name is kept: an owner of 18 or older, or a family member, who agreed. */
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
  if (holdsPrivate(fd, "title", "summary", "business")) return { error: PRIVATE_NUMBER };
  return { title, summary: s(fd, "summary", 2000), business: s(fd, "business", 160) || undefined };
}

/** The last day on a notice or paper. It may be over already. */
function dueIn(fd: FormData): { error: string } | { due?: string } {
  const due = s(fd, "due", 10);
  if (!due) return { due: undefined };
  return isDay(due) && Math.abs(daysTo(due)) <= 366 ? { due } : { error: "Check the last day on the paper." };
}

/** What happened, for a loss or money lost online. */
function lossIn(fd: FormData, type: TraderType): { error: string } | Pick<Loss, "day" | "amount" | "insured"> {
  const day = dayIn(fd, "lossDay", 366);
  if (!day) return { error: type === "fraud" ? "Check the day of the payment." : "Check the day of the loss." };
  const written = s(fd, "amount", 12).replaceAll(",", "");
  if (written && !/^\d{1,9}$/.test(written)) return { error: "Write the amount in rupees, only with digits." };
  const insured = type === "fraud" ? "no" : z.enum(keys(insuredKinds)).safeParse(s(fd, "insured", 5)).data;
  if (!insured) return { error: "Choose if the shop is insured." };
  return { day, amount: Number(written) || undefined, insured };
}

/** Writes down a call, after the person agreed. */
export async function addTraderCase(fd: FormData): Promise<WingResult> {
  const u = await me();
  if (!u) return { error: NO };
  const type = z.enum(keys(traderTypes)).safeParse(s(fd, "type", 20));
  if (!type.success) return { error: "Choose what the problem is about." };
  const person = personIn(fd);
  if ("error" in person) return { error: person.error! };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inTradersArea(u, place)) return { error: OUTSIDE };
  if (await paused(place.state, type.data)) return { error: PAUSED };
  const words = wordsIn(fd);
  if ("error" in words) return { error: words.error! };
  const lost = isLoss({ type: type.data });
  const what = lost ? lossIn(fd, type.data) : dueIn(fd);
  if ("error" in what) return what;
  const c = await newTraderCase(u, type.data, { ...place, ...words, ...person }, "Call written down. The person agreed that we keep their name and number.");
  if (c.loss) {
    Object.assign(c.loss, what);
    const mark = { at: c.createdAt, by: u.name };
    if (s(fd, "first", 5) === "on") c.loss.steps.first = mark;
    if (type.data === "fraud" && s(fd, "bank", 5) === "on") c.loss.steps.visit = mark;
  } else Object.assign(c, what);
  // A constituency coordinator who writes down a call has the work at once.
  if (u.role === "traders_place") Object.assign(c, { status: "given", holderId: u.id, nextDate: dayIST(), nextWhat: type.data === "loss" ? "Visit the shop" : "First step" });
  await traders.put("case", c);
  return { ok: true, id: tradersAccess(u, c) ? c.id : undefined };
}

/** Corrects the place, the words, the last day and who the person is. */
export async function editTraderCase(fd: FormData): Promise<WingResult> {
  const who = z.enum(keys(traderCallers)).safeParse(s(fd, "who", 10));
  if (!who.success) return { error: "Choose whose name is written here." };
  const words = wordsIn(fd);
  if ("error" in words) return { error: words.error! };
  const last = dueIn(fd);
  if ("error" in last) return last;
  return change(fd, "manage", "edit", (c, u) => {
    const place = placeIn(fd, u, {});
    if ("error" in place) return place.error;
    if (!inTradersArea(u, place)) return OUTSIDE;
    Object.assign(c, place, words, { who: who.data }, !isLoss(c) && last);
    line(c, u, "Details corrected.");
  });
}

/** One more business with the same problem. A loss is one record for each shop. */
export async function joinTraderCase(fd: FormData): Promise<WingResult> {
  const person = personIn(fd);
  if ("error" in person) return { error: person.error! };
  const c = await traders.get("case", s(fd, "id", 40));
  if (c && (await paused(c.state, c.type))) return { error: PAUSED };
  return change(fd, "desk", "join", (x, u) => {
    if (isLoss(x) || isPaper(x)) return "Write one record for each business.";
    if (x.mobile === person.mobile || x.others.some((o) => o.mobile === person.mobile)) return "This number is already in this record.";
    if (x.others.length >= 200) return "This record already has 200 people.";
    x.others.push({ ...person, id: newId(), agreedAt: now(), by: u.name });
    line(x, u, "One more business with the same problem was added.");
  });
}

/** Takes one of them out, for good. */
export const leaveTraderCase = async (fd: FormData): Promise<WingResult> =>
  change(fd, "manage", "leave", (c, u) => {
    const other = s(fd, "other", 40);
    if (!c.others.some((o) => o.id === other)) return "This person was not found.";
    c.others = c.others.filter((o) => o.id !== other);
    line(c, u, "One person was taken out of this record.");
  }, true);

/** The Grievance desk passes a trader's complaint to the wing. The person keeps the same ticket number. */
export async function passToTraders(fd: FormData): Promise<WingResult> {
  const u = await requireAdmin();
  if (!can.grievances(u) || !(await tradersOn())) return { error: NO };
  const type = z.enum(keys(traderTypes)).safeParse(s(fd, "type", 20));
  if (!type.success) return { error: "Choose what the problem is about." };
  return traderCases.takeComplaint(fd, u, "వ్యాపారుల", async (state) => (await paused(state, type.data)) && PAUSED, {
    title: `${traderTypes[type.data]}, from the Grievance desk`, type: type.data, who: "ask", others: [], loss: isLoss({ type: type.data }) ? newLoss(now()) : undefined,
  });
}

/** Changes what only a loss keeps. The helpline may do it too: it is the one that is on the phone in the first hour. */
const changeLoss = (fd: FormData, need: "desk" | "full", action: string, edit: (l: Loss, c: TraderCase, u: AdminUser) => string | void) =>
  change(fd, need, action, (c, u) => {
    if (!isLoss(c)) return NO;
    c.loss ??= newLoss();
    const error = edit(c.loss, c, u);
    if (error) return error;
    if (tradersAccess(u, c) === "full") c.status = "active";
  });

/** The day, the amount and the insurance. */
export const setLoss = async (fd: FormData): Promise<WingResult> =>
  changeLoss(fd, "full", "loss", (l, c, u) => {
    const what = lossIn(fd, c.type);
    if ("error" in what) return what.error;
    Object.assign(l, what);
    if (what.insured === "no") delete l.steps.insurer;
    line(c, u, "Details of the loss written.");
  });

const lossStep = z.enum(["first", "visit", "insurer", "claim"]);
/** One step is done. Only at the last one the owner can say no. */
export async function markLossStep(fd: FormData): Promise<WingResult> {
  const step = lossStep.safeParse(s(fd, "step", 10));
  if (!step.success) return { error: "Choose the step." };
  const no = s(fd, "no", 5) === "yes";
  if (no && step.data !== "claim") return { error: "This step is always needed." };
  // Calling 1930 and the bank happens on the phone. The rest is done by the people who work on it.
  return changeLoss(fd, step.data === "first" || step.data === "visit" ? "desk" : "full", "step", (l, c, u) => {
    const name = stepName(c.type, step.data);
    if (!name) return NO;
    if (l.steps[step.data]) return "This step is marked already.";
    if (step.data === "visit" && c.type === "loss" && tradersAccess(u, c) !== "full") return NO;
    if (step.data === "insurer" && l.insured !== "yes") return "Write first that the shop is insured.";
    if (step.data === "claim" && !l.steps.visit) return c.type === "fraud" ? "Tell the bank first." : "Visit the shop first.";
    if (step.data === "claim" && !no && l.insured === "yes" && !l.steps.insurer) return "The owner must tell the insurance company first.";
    l.steps[step.data] = { at: now(), by: u.name, no: no || undefined };
    line(c, u, no ? "Nothing more to claim, or the owner does not want to." : `${name}.`);
  });
}
/** Takes a step back that was marked by mistake. */
export async function unmarkLossStep(fd: FormData): Promise<WingResult> {
  const step = lossStep.safeParse(s(fd, "step", 10));
  if (!step.success) return { error: "Choose the step." };
  return changeLoss(fd, "full", "step.undo", (l, c, u) => {
    if (!l.steps[step.data]) return "This step is not marked.";
    if (step.data !== "claim" && step.data !== "first" && l.steps.claim) return "The last step is marked. Take that back first.";
    delete l.steps[step.data as LossStep];
    line(c, u, `Marked by mistake, taken back: ${stepName(c.type, step.data)}.`);
  });
}

/** Which papers the owner has. The papers stay with them. */
export const setLossPapers = async (fd: FormData): Promise<WingResult> =>
  changeLoss(fd, "full", "papers", (l, c, u) => {
    const list = (Object.keys(papersOf(c.type)) as LossPaper[]).map((k) => [k, z.enum(keys(paperStates)).safeParse(s(fd, k, 5)).data] as const);
    if (list.some(([, v]) => !v)) return "Choose for each paper.";
    l.papers = Object.fromEntries(list);
    line(c, u, `Papers: ${list.map(([k, v]) => `${paperName(c.type, k)}: ${v === "yes" ? "there" : v === "skip" ? "not needed" : "missing"}`).join(", ")}.`);
  });

/* ---------- somebody asked for money in the party's name ---------- */

const onlyFounder = async () => {
  const u = await me();
  return u?.role === "founder" ? u : null;
};
/** Anybody of the wing can write one down. After that only the Founder can open it, not even the person who wrote it. */
export async function addMoneyComplaint(fd: FormData): Promise<WingResult> {
  const u = await me();
  if (!u) return { error: NO };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  const [about, what, name] = [s(fd, "about", 160), s(fd, "what", 2000), s(fd, "name", 100)];
  if (what.length < 3) return { error: "Write what happened." };
  if (holdsPrivate(fd, "about", "what", "name")) return { error: PRIVATE_NUMBER };
  const written = s(fd, "mobile", 20);
  const mobile = written ? mobileSchema.safeParse(written) : undefined;
  if (mobile && !mobile.success) return { error: "Check the 10-digit mobile number, or leave it empty." };
  if ((name || mobile) && s(fd, "agreed", 5) !== "on") return { error: "Tick first that the caller agreed, or leave the name and number empty." };
  const dayText = s(fd, "moneyDay", 10);
  const day = dayText ? dayIn(fd, "moneyDay", 3 * 366) : undefined;
  if (dayText && !day) return { error: "Check the day." };
  const no = await traderCases.nextNo(u, "money");
  await traders.put("money", { ...place, id: newId(), no, day, about, what, name: name || undefined, mobile: mobile?.data, status: "open", notes: [], createdAt: now(), createdBy: u.name });
  return { ok: true, no };
}
export async function noteMoneyComplaint(fd: FormData): Promise<WingResult> {
  const u = await onlyFounder();
  if (!u) return { error: NO };
  const text = s(fd, "text", 1000);
  const close = s(fd, "close", 5) === "on";
  if (!text) return { error: "Write what was done." };
  if (holdsPrivate(fd, "text")) return { error: PRIVATE_NUMBER };
  const r = await traders.update("money", s(fd, "id", 40), (m) => {
    m.notes.unshift({ at: now(), text });
    m.status = close ? "closed" : "open";
  });
  if ("error" in r) return r;
  await log(u, "money.note", r.record.no);
  return { ok: true };
}
export async function deleteMoneyComplaint(fd: FormData): Promise<WingResult> {
  const u = await onlyFounder();
  const m = u && (await traders.get("money", s(fd, "id", 40)));
  if (!u || !m) return { error: NO };
  await traders.remove("money", m.id);
  await log(u, "money.delete", m.no);
  return { ok: true };
}

/* ---------- reminders for a paper ---------- */

export async function saveReminder(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const kind = z.enum(keys(reminderKinds)).safeParse(s(fd, "kind", 10));
  if (!kind.success) return { error: "Choose the paper." };
  const spot = s(fd, "spot", 120);
  const shops = count(fd, "shops", 99999);
  const due = s(fd, "due", 10);
  if (!spot || !shops) return { error: "Write the street or the group, and how many shops." };
  if (!isDay(due) || daysTo(due) < 0 || daysTo(due) > 366) return { error: "The last day must be today or later." };
  if (holdsPrivate(fd, "spot")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inTradersArea(u, place)) return { error: OUTSIDE };
  const id = s(fd, "id", 40);
  const words = { ...place, kind: kind.data, spot, shops, due };
  if (!id) await traders.put("reminder", { ...words, id: newId(), by: u.name, createdAt: now() });
  else {
    const r = await traders.update("reminder", id, (x) => {
      if (!inTradersArea(u, x)) return NO;
      // Another date is news for the shops.
      if (x.due !== due) x.told = undefined;
      Object.assign(x, words);
    });
    if ("error" in r) return r;
  }
  await log(u, "reminder", place.district);
  return { ok: true };
}
/** The shops were told about the date. */
export async function tellShops(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const r = await traders.update("reminder", s(fd, "id", 40), (x: PaperReminder) => {
    if (!inTradersArea(u, x)) return NO;
    if (!remindNow(x)) return x.told ? "The shops were told already." : "It is too early: tell them in the last month.";
    x.told = { at: now(), by: u.name };
  });
  if ("error" in r) return r;
  await log(u, "reminder.told", r.record.district);
  return { ok: true };
}

/* ---------- free help days ---------- */

const STOPPED = "Election time is on in this state. A help day needs a yes from the Legal Wing first.";

export async function saveHelpDay(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const day = s(fd, "day", 10);
  if (!isDay(day) || Math.abs(daysTo(day)) > 366) return { error: "Choose the date." };
  const spot = s(fd, "spot", 120);
  if (!spot) return { error: "Write where the help day is." };
  if (holdsPrivate(fd, "spot")) return { error: PRIVATE_NUMBER };
  const place = placeIn(fd, u, {});
  if ("error" in place) return place;
  if (!inTradersArea(u, place)) return { error: OUTSIDE };
  const id = s(fd, "id", 40);
  const legal = s(fd, "legalOk", 5) === "on";
  if (!legal && daysTo(day) >= 0 && (await electionOn(place.state))) return { error: STOPPED };
  const same = (d: HelpDay) => d.id !== id && d.day === day && d.state === place.state && d.district === place.district && d.spot.toLowerCase() === spot.toLowerCase();
  if ((await traders.list("day")).some(same)) return { error: "There is already a help day at this place on that date." };
  const t = now();
  const yes = { at: t, by: u.name };
  const expert = s(fd, "expert", 5) === "on";
  const words = { ...place, day, spot, updatedAt: t };
  if (!id) await traders.put("day", { ...words, id: newId(), status: "planned", expert: expert ? yes : undefined, legalOk: legal ? yes : undefined, by: u.name, createdAt: t });
  else {
    const r = await traders.update("day", id, (d) => {
      if (!inTradersArea(u, d)) return NO;
      if (d.status === "held" && daysTo(day) > 0) return "This day was held, so its date cannot be later than today.";
      const moved = d.day !== day;
      // The accountant and the Legal Wing said yes to one date.
      Object.assign(d, words, { expert: expert ? (moved ? yes : (d.expert ?? yes)) : undefined, legalOk: legal ? (moved ? yes : (d.legalOk ?? yes)) : undefined }, d.status === "missed" && moved && { status: "planned" });
    });
    if ("error" in r) return r;
  }
  await log(u, "day", place.district);
  return { ok: true };
}
/** What happened, in numbers. */
export async function endHelpDay(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const held = s(fd, "held", 5) === "yes";
  const [came, ready] = [count(fd, "came", 99999), count(fd, "ready", 99999)];
  if (held && (came === undefined || ready === undefined)) return { error: "Write how many owners came and how many files were made ready. 0 is fine." };
  const r = await traders.update("day", s(fd, "id", 40), (d) => {
    if (!inTradersArea(u, d)) return NO;
    if (daysTo(d.day) > 0) return "This day is still to come.";
    Object.assign(d, { status: held ? "held" : "missed", came: held ? came : undefined, ready: held ? ready : undefined, updatedAt: now() });
  });
  if ("error" in r) return r;
  await log(u, held ? "day.held" : "day.missed", r.record.district);
  return { ok: true };
}

/* ---------- market groups and local teams ---------- */

export async function saveTradersTeam(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const kind = z.enum(keys(tradersTeamKinds)).safeParse(s(fd, "kind", 10));
  if (!kind.success) return { error: "Choose the kind of team." };
  const village = kind.data === "village";
  const place = placeIn(fd, u, village ? { mandal: true, village: true } : {});
  if ("error" in place) return place;
  if (!inTradersArea(u, place)) return { error: OUTSIDE };
  const name = village ? undefined : s(fd, "name", 80);
  if (!village && !name) return { error: kind.data === "ward" ? "Write the town and the ward." : "Write the name of the market group." };
  const leader = s(fd, "leader", 100);
  const mobile = mobileSchema.safeParse(s(fd, "mobile", 20));
  if (!leader || !mobile.success) return { error: "Write the leader's name and 10-digit mobile number." };
  if (s(fd, "agreed", 5) !== "on") return { error: "Ask first if the leader is 18 or older, is not serving government staff and agrees, then tick the box." };
  if (holdsPrivate(fd, "leader", "name", "meets")) return { error: PRIVATE_NUMBER };
  const people = count(fd, "people", 999);
  const women = count(fd, "women", 999) ?? 0;
  if (!people) return { error: isGroup({ kind: kind.data }) ? "Write how many businesses are in the group." : "Write how many people are in the team, with the leader." };
  if (women > people) return { error: "More women than people: check the numbers." };
  const next = s(fd, "next", 10);
  if (next && (!isDay(next) || daysTo(next) < 0 || daysTo(next) > 366)) return { error: "The next meeting must be today or later." };
  const id = s(fd, "id", 40);
  const group = isGroup({ kind: kind.data });
  const words = {
    ...place, mandal: village ? place.mandal : "", village: village ? place.village : undefined, kind: kind.data, name, leader, mobile: mobile.data, people, women,
    meets: (group && s(fd, "meets", 60)) || undefined, next: (group && next) || undefined,
  };
  if ((await traders.list("team")).some((t) => t.id !== id && tradersTeamKey(t) === tradersTeamKey(words))) return { error: "This one is already in the list. Change that one." };
  const t = now();
  if (!id) await traders.put("team", { ...words, id: newId(), acts: [], createdAt: t, updatedAt: t });
  else {
    const r = await traders.update("team", id, (x) => (inTradersArea(u, x) ? void Object.assign(x, words, { updatedAt: t }) : NO));
    if ("error" in r) return r;
  }
  await log(u, "team", place.district);
  return { ok: true };
}

const changeTeam = async (fd: FormData, action: string, edit: (t: TradersTeam) => string | void): Promise<WingResult> => {
  const u = await mayField();
  if (!u) return { error: NO };
  const r = await traders.update("team", s(fd, "id", 40), (t) => {
    if (!inTradersArea(u, t)) return NO;
    const error = edit(t);
    if (error) return error;
    t.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.district);
  return { ok: true };
};
/** The monthly meeting, or something else that was useful. The colour follows from these days. */
export async function didTradersTeam(fd: FormData): Promise<WingResult> {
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
    // The planned meeting is over. A market group gets its next date at once.
    if (isGroup(t) && met) t.next = next || undefined;
  });
}
/** Takes an activity back. */
export const undoTradersTeam = async (fd: FormData): Promise<WingResult> =>
  changeTeam(fd, "team.undo", (t) => {
    const at = t.acts.findIndex((a) => a.day === s(fd, "day", 10) && a.what === s(fd, "what", 120));
    if (at < 0) return "This activity was not found.";
    t.acts.splice(at, 1);
  });

/* ---------- buying together ---------- */

/** The market group of an order, if this person may work with it. */
async function groupOf(u: AdminUser, id: string) {
  const t = await traders.get("team", id);
  return t && isGroup(t) && inTradersArea(u, t) ? t : null;
}
export async function saveJointOrder(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  if (!u) return { error: NO };
  const item = s(fd, "item", 120);
  const shops = count(fd, "shops", 999);
  const by = s(fd, "by", 10);
  if (item.length < 3 || !shops || shops < 2) return { error: "Write what the shops need, and how many shops. At least 2." };
  if (by && (!isDay(by) || Math.abs(daysTo(by)) > 366)) return { error: "Check the day." };
  if (holdsPrivate(fd, "item")) return { error: PRIVATE_NUMBER };
  const id = s(fd, "id", 40);
  const team = await groupOf(u, s(fd, "team", 40));
  if (!team) return { error: "Choose the market group." };
  const t = now();
  const legal = s(fd, "legalOk", 5) === "on" ? { at: t, by: u.name } : undefined;
  const words = { item, shops, by: by || undefined, updatedAt: t };
  if (!id) await traders.put("order", { ...words, id: newId(), team: team.id, legalOk: legal, prices: [], status: "asking", createdAt: t, createdBy: u.name });
  else {
    const r = await traders.update("order", id, (o) => {
      if (o.team !== team.id) return NO;
      if (o.status !== "asking") return "This order is over.";
      Object.assign(o, words, { legalOk: legal && (o.legalOk ?? legal) });
    });
    if ("error" in r) return r;
  }
  await log(u, "order", team.district);
  return { ok: true };
}
const changeOrder = async (fd: FormData, action: string, edit: (o: JointOrder) => string | void): Promise<WingResult> => {
  const u = await mayField();
  const id = s(fd, "id", 40);
  const old = u && (await traders.get("order", id));
  const team = u && old && (await groupOf(u, old.team));
  if (!u || !team) return { error: NO };
  const r = await traders.update("order", id, (o) => {
    const error = edit(o);
    if (error) return error;
    o.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, team.district);
  return { ok: true };
};
const OVER = "This order is over.";
export async function addOrderPrice(fd: FormData): Promise<WingResult> {
  const [supplier, per] = [s(fd, "supplier", 100), s(fd, "per", 40)];
  const written = s(fd, "price", 12).replaceAll(",", "");
  if (!supplier || !per || !/^\d{1,7}(\.\d{1,2})?$/.test(written) || !Number(written)) return { error: "Write the supplier, the price in rupees and for what, such as 1 bag." };
  if (holdsPrivate(fd, "supplier", "per")) return { error: PRIVATE_NUMBER };
  return changeOrder(fd, "order.price", (o) => {
    if (o.status !== "asking") return OVER;
    if (o.prices.length >= 20) return "20 prices are enough.";
    if (o.prices.some((p) => p.supplier.toLowerCase() === supplier.toLowerCase())) return "This supplier is in the list already. Take that price out first.";
    o.prices.push({ id: newId(), supplier, price: Number(written), per });
  });
}
export const removeOrderPrice = async (fd: FormData): Promise<WingResult> =>
  changeOrder(fd, "order.price.remove", (o) => {
    if (o.status !== "asking") return OVER;
    o.prices = o.prices.filter((p) => p.id !== s(fd, "price", 40));
  });
/** The shops ordered, each in its own name, or did not go on. */
export const endJointOrder = async (fd: FormData): Promise<WingResult> => {
  const chosen = s(fd, "chosen", 40);
  const stop = s(fd, "stop", 5) === "yes";
  if (!stop && s(fd, "own", 5) !== "on") return { error: "Tick first that each shop orders and pays by itself." };
  return changeOrder(fd, stop ? "order.stopped" : "order.ordered", (o) => {
    if (o.status !== "asking") return OVER;
    if (stop) return void (o.status = "stopped");
    const needs = orderNeeds(o);
    if (needs) return `The shops still need ${needs}.`;
    if (!o.prices.some((p) => p.id === chosen)) return "Choose the supplier.";
    Object.assign(o, { status: "ordered", chosen });
  });
};

/* ---------- taking a line out, and election time ---------- */

const removeKind = async (fd: FormData, kind: "day" | "reminder" | "team"): Promise<WingResult> => {
  const u = await mayField();
  const id = s(fd, "id", 40);
  const r = u && (await traders.get(kind, id));
  if (!u || !r || !inTradersArea(u, r)) return { error: NO };
  await traders.remove(kind, id);
  // The orders of a market group go with it.
  if (kind === "team") for (const o of await traders.list("order")) if (o.team === id) await traders.remove("order", o.id);
  await log(u, `${kind}.delete`, r.district);
  return { ok: true };
};
export const deleteHelpDay = async (fd: FormData) => removeKind(fd, "day");
export const deleteReminder = async (fd: FormData) => removeKind(fd, "reminder");
export const deleteTradersTeam = async (fd: FormData) => removeKind(fd, "team");
export async function deleteJointOrder(fd: FormData): Promise<WingResult> {
  const u = await mayField();
  const o = u && (await traders.get("order", s(fd, "id", 40)));
  const team = u && o && (await groupOf(u, o.team));
  if (!u || !o || !team) return { error: NO };
  await traders.remove("order", o.id);
  await log(u, "order.delete", team.district);
  return { ok: true };
}

export async function setTradersElection(fd: FormData): Promise<WingResult> {
  const u = await me();
  const state = z.enum(["AP", "TG"]).safeParse(s(fd, "state", 5));
  if (!u || !state.success || !tradersStateHead(u, state.data)) return { error: NO };
  const on = s(fd, "on", 5) === "yes";
  await traders.put("setting", { id: electionKey(state.data), on, at: now(), by: u.name });
  await log(u, on ? "election.on" : "election.off", states[state.data].en);
  return { ok: true };
}
