import { z } from "zod";
import { can, requireAdmin } from "../auth";
import { audit, newId, now, read, tx, type AdminUser } from "../db";
import { MAX_PROOF, addRecord, deleteProof, deleteRecord, getRecord, insertRecord, legalMoreOn, legalOn, listPapers, proofType, storeProof, updateRecord } from "../legal";
import { legalStarters } from "@/content/legal-papers";
import { isValidDistrict } from "@/lib/places";
import { clocks, dayIST, daysTo, editLawyer, fromLocalIST, inLegalArea, isOpen, legalAccess, legalFilings, legalFund, legalManage, legalTypes, paperKinds, rupees, type LegalCase, type LegalType, type PaperKind } from "@/lib/legal";
import { mobileSchema } from "@/lib/validation";

/*
 * The Legal Wing's daily work. Every change checks the person's access to that case again while the record is locked.
 * The audit log gets the case number and the kind of change, never what was written.
 */

export type LegalResult = { ok: true; id?: string } | { error: string };

const s = (fd: FormData, k: string, max: number) => String(fd.get(k) || "").replaceAll("\0", "").trim().slice(0, max);
const isDay = (d: string) => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d));
const NO = "You cannot do this in this case.";
const CLOSED = "This case is closed. Open it again first.";

async function me(): Promise<AdminUser | null> {
  const u = await requireAdmin();
  return can.legal(u) && (await legalOn()) ? u : null;
}
const log = (u: AdminUser, action: string, target: string) => tx((db) => audit(db, { actor: u.email, action: `legal.${action}`, target }));
const line = (c: LegalCase, u: AdminUser, text: string) => void c.diary.unshift({ id: newId(), at: now(), by: u.name, text });

type Need = "desk" | "full" | "manage";
/** Changes a case after checking the person's access. A closed case can only be opened again. */
async function change(fd: FormData, need: Need, action: string, edit: (c: LegalCase, u: AdminUser) => string | void, closedToo = false): Promise<LegalResult> {
  const u = await me();
  if (!u) return { error: NO };
  const r = await updateRecord("case", s(fd, "id", 40), (c) => {
    const access = legalAccess(u, c);
    // A lawyer who has not accepted sees the desk view, but may only answer.
    const allowed = need === "manage" ? legalManage(u, c) : need === "full" ? access === "full" : access === "full" || (access === "desk" && u.role === "legal_helpline" && inLegalArea(u, c));
    if (!allowed) return NO;
    if (!closedToo && !isOpen(c)) return CLOSED;
    const error = edit(c, u);
    if (error) return error;
    c.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.caseNo);
  return { ok: true };
}

const detailsSchema = z
  .object({
    type: z.enum(Object.keys(legalTypes) as [LegalType, ...LegalType[]]),
    title: z.string().min(3, "Write in a few words what happened."),
    summary: z.string(),
    otherSide: z.string(),
    state: z.enum(["AP", "TG"], "Choose the state."),
    district: z.string().min(1, "Choose the district."),
    place: z.string(),
    factNo: z.string().refine((x) => !x || /^FC-\d{5,}$/.test(x), "A fact check number looks like FC-00001."),
  })
  .refine((v) => isValidDistrict(v.state, v.district), "Choose the district.");
const details = (fd: FormData) =>
  detailsSchema.safeParse({
    type: s(fd, "type", 20), title: s(fd, "title", 120), summary: s(fd, "summary", 2000), otherSide: s(fd, "otherSide", 200),
    state: s(fd, "state", 5), district: s(fd, "district", 80), place: s(fd, "place", 160), factNo: s(fd, "factNo", 12).toUpperCase(),
  });
const blank = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === "" ? undefined : v])) as T;

/** Writes down a help call. Only for a party member, on a party matter. */
export async function addLegalCase(fd: FormData): Promise<LegalResult> {
  const u = await me();
  if (!u || !can.addLegal(u)) return { error: NO };
  if (s(fd, "partyMatter", 5) !== "yes") return { error: "The wing takes only party matters." };
  const d = details(fd);
  if (!d.success) return { error: d.error.issues[0].message };
  if (!inLegalArea(u, d.data)) return { error: "This district is outside your area." };
  const callAt = fromLocalIST(s(fd, "callAt", 20));
  const arrestAt = d.data.type === "arrest" ? fromLocalIST(s(fd, "arrestAt", 20)) : "";
  const soon = Date.now() + 5 * 60e3;
  if (!callAt || Date.parse(callAt) > soon) return { error: "Check the time of the call." };
  if (arrestAt && Date.parse(arrestAt) > soon) return { error: "Check the time of the arrest." };
  const nextDate = s(fd, "nextDate", 10);
  if (nextDate && !isDay(nextDate)) return { error: "Check the date." };
  const callerMobile = mobileSchema.safeParse(s(fd, "callerMobile", 20));
  const callerName = s(fd, "callerName", 100);
  if (!callerName || !callerMobile.success) return { error: "Write the caller's name and 10-digit mobile number." };
  const who = s(fd, "member", 40).toUpperCase();
  const mobile = mobileSchema.safeParse(who).data;
  const found = await read((db) => db.members.filter((m) => m.status !== "rejected" && (m.memberNo === who || (mobile && m.mobile === mobile))));
  if (!found.length) return { error: "No party member has this member number or mobile number." };
  if (found.length > 1) return { error: "More than one member has this mobile number. Write the member number." };
  const m = found[0];
  const t = now();
  const caseNo = await tx((db) => {
    const no = `LW-${String((db.counters.legal = (db.counters.legal ?? 0) + 1)).padStart(5, "0")}`;
    audit(db, { actor: u.email, action: "legal.call", target: no });
    return no;
  });
  const c: LegalCase = {
    ...blank(d.data), summary: d.data.summary, id: newId(), caseNo, memberId: m.id, memberNo: m.memberNo, memberName: m.name, memberMobile: m.mobile,
    callerName, callerMobile: callerMobile.data, status: "new", callAt, arrestAt: arrestAt || undefined,
    nextDate: nextDate || undefined, nextWhat: nextDate ? s(fd, "nextWhat", 160) || (d.data.type === "notice" ? "Last day to reply" : undefined) : undefined,
    helperIds: [], proof: [], diary: [], createdAt: t, createdBy: u.name, updatedAt: t,
  };
  c.diary.push({ id: newId(), at: callAt, by: u.name, text: `Help call from ${callerName}.` });
  await insertRecord("case", c);
  return { ok: true, id: c.id };
}

/** Corrects the type, place or words of a case. */
export async function editLegalCase(fd: FormData): Promise<LegalResult> {
  const d = details(fd);
  if (!d.success) return { error: d.error.issues[0].message };
  return change(fd, "manage", "edit", (c, u) => {
    if (!inLegalArea(u, d.data) && u.role !== "founder") return "This district is outside your area.";
    Object.assign(c, blank(d.data), { summary: d.data.summary });
    line(c, u, "Details of the case corrected.");
  });
}

/** Gives the case to a lawyer, with a stand-in. The lawyer must accept before seeing the papers. */
export async function giveLegalCase(fd: FormData): Promise<LegalResult> {
  const lawyerId = s(fd, "lawyerId", 40);
  const standInId = s(fd, "standInId", 40);
  if (!lawyerId) return { error: "Choose a lawyer." };
  if (lawyerId === standInId) return { error: "The stand-in must be another person." };
  const people = await read((db) => db.admins.filter((a) => a.active && ["lawyer", "legal_head"].includes(a.role)).map((a) => ({ id: a.id, name: a.name })));
  const lawyer = people.find((a) => a.id === lawyerId);
  const standIn = people.find((a) => a.id === standInId);
  if (!lawyer || (standInId && !standIn)) return { error: "Choose a lawyer from the list." };
  return change(fd, "manage", "give", (c, u) => {
    if (c.lawyerId !== lawyerId || c.status === "new") {
      c.status = "given";
      c.lawyerId = lawyerId;
      line(c, u, `Given to ${lawyer.name}.`);
    }
    if (c.standInId !== standIn?.id) {
      c.standInId = standIn?.id;
      line(c, u, standIn ? `Stand-in: ${standIn.name}.` : "No stand-in now.");
    }
    c.helperIds = c.helperIds.filter((x) => x !== lawyerId && x !== standInId);
  });
}

/** The lawyer's answer: accepts, after saying there is no link with the other side, or gives the case back. */
export async function answerLegalCase(fd: FormData): Promise<LegalResult> {
  const u = await me();
  if (!u) return { error: NO };
  const accept = s(fd, "answer", 10) === "accept";
  if (accept && fd.get("noLink") !== "on") return { error: "Tick the box first: you must have no link with the other side." };
  const r = await updateRecord("case", s(fd, "id", 40), (c) => {
    if (c.lawyerId !== u.id || c.status !== "given") return NO;
    if (accept) {
      c.status = "active";
      line(c, u, "Accepted the case. No link with the other side.");
    } else {
      c.status = "new";
      delete c.lawyerId;
      line(c, u, "Could not take the case.");
    }
    c.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, accept ? "accept" : "decline", r.record.caseNo);
  return { ok: true };
}

/** Marks one of the first steps in an emergency as done, or writes the time of the arrest. */
export async function markLegalClock(fd: FormData): Promise<LegalResult> {
  const key = s(fd, "clock", 20);
  const typed = s(fd, "at", 20);
  const at = typed ? fromLocalIST(typed) : now();
  if (!at || Date.parse(at) > Date.now() + 5 * 60e3) return { error: "Check the time." };
  return change(fd, "desk", "clock", (c, u) => {
    if (key === "arrest") {
      if (c.type !== "arrest") return NO;
      c.arrestAt = at;
      return line(c, u, "Time of the arrest written down.");
    }
    const k = clocks(c).find((x) => x.key === key || (key === "released" && x.key === "court"));
    if (!k) return NO;
    if (k.done) return "This is already marked.";
    if (key === "calledBack") c.calledBackAt = at;
    else if (key === "reached") c.reachedAt = at;
    else {
      c.courtAt = at;
      if (key === "released") c.released = true;
    }
    line(c, u, key === "released" ? "The member was released before court." : `${k.label}.`);
  });
}

function putDate(c: LegalCase, fd: FormData): string | void {
  const day = s(fd, "nextDate", 10);
  if (!day) return;
  if (!isDay(day) || Math.abs(daysTo(day)) > 3660) return "Check the next date.";
  if (daysTo(day) < 0) return "The next date is in the past.";
  c.nextDate = day;
  c.nextWhat = s(fd, "nextWhat", 160) || undefined;
}

/** Writes the next date. The helpline and records in-charge may do this too. */
export async function setLegalDate(fd: FormData): Promise<LegalResult> {
  return change(fd, "desk", "date", (c, u) => {
    if (!s(fd, "nextDate", 10)) return "Choose the date.";
    const error = putDate(c, fd);
    if (error) return error;
    line(c, u, `Next date: ${c.nextDate}${c.nextWhat ? `, ${c.nextWhat}` : ""}.`);
  });
}

/** Adds a line to the diary, with the next date. Lines are never changed or removed. */
export async function addLegalLine(fd: FormData): Promise<LegalResult> {
  const text = s(fd, "text", 1000);
  if (!text) return { error: "Write what was done." };
  return change(fd, "full", "diary", (c, u) => {
    const error = putDate(c, fd);
    if (error) return error;
    line(c, u, s(fd, "nextDate", 10) ? `${text}\nNext date: ${c.nextDate}${c.nextWhat ? `, ${c.nextWhat}` : ""}.` : text);
  });
}

/** Adds proof: a photo or PDF, or a note of who keeps the original. */
export async function addLegalProof(fd: FormData): Promise<LegalResult> {
  const title = s(fd, "title", 120);
  const holder = s(fd, "holder", 160);
  const file = fd.get("file");
  const has = file instanceof File && file.size > 0;
  if (!title) return { error: "Give the proof a name." };
  if (!has && !holder) return { error: "Choose a file, or write who keeps the original." };
  const u = await me();
  const id = s(fd, "id", 40);
  const before = u && (await getRecord("case", id));
  // Checked before the file is stored, and again when the case is changed.
  if (!u || !before || legalAccess(u, before) !== "full") return { error: NO };
  let fileId: string | undefined;
  let fileType: string | undefined;
  if (has) {
    if (file.size > MAX_PROOF) return { error: "The file is larger than 4 MB. Write who keeps the original instead." };
    const data = Buffer.from(await file.arrayBuffer());
    fileType = proofType(data) ?? undefined;
    if (!fileType) return { error: "Only JPG and PNG photos and PDF files can be added." };
    fileId = await storeProof(id, fileType, data);
  }
  const r = await change(fd, "full", "proof", (c, by) => {
    if (c.proof.length >= 100) return "This case already has 100 pieces of proof.";
    c.proof.unshift({ id: newId(), title, from: s(fd, "from", 120), at: now(), by: by.name, fileId, fileType, holder: holder || undefined });
    line(c, by, `Proof added: ${title}.`);
  });
  if ("error" in r) await deleteProof(fileId);
  return r;
}

/** Removes proof that was added by mistake. The diary keeps a line about it. */
export async function removeLegalProof(fd: FormData): Promise<LegalResult> {
  let fileId: string | undefined;
  const r = await change(fd, "manage", "proof_remove", (c, u) => {
    const p = c.proof.find((x) => x.id === s(fd, "proof", 40));
    if (!p) return "This proof was not found.";
    fileId = p.fileId;
    c.proof = c.proof.filter((x) => x !== p);
    line(c, u, `Proof removed: ${p.title}.`);
  });
  if ("ok" in r) await deleteProof(fileId);
  return r;
}

/** Asks an adviser or another lawyer to help. From then on they can open the case. */
export async function addLegalHelper(fd: FormData): Promise<LegalResult> {
  const helper = s(fd, "helper", 40);
  const a = await read((db) => db.admins.find((x) => x.id === helper && x.active && ["lawyer", "legal_head"].includes(x.role)));
  if (!a) return { error: "Choose a person from the list." };
  return change(fd, "full", "helper", (c, u) => {
    if (c.lawyerId === a.id || c.standInId === a.id || c.helperIds.includes(a.id)) return "This person already works on the case.";
    c.helperIds.push(a.id);
    line(c, u, `Asked ${a.name} to help.`);
  });
}

export async function removeLegalHelper(fd: FormData): Promise<LegalResult> {
  const helper = s(fd, "helper", 40);
  const name = await read((db) => db.admins.find((x) => x.id === helper)?.name);
  return change(fd, "manage", "helper_remove", (c, u) => {
    if (!c.helperIds.includes(helper)) return "This person does not work on the case.";
    c.helperIds = c.helperIds.filter((x) => x !== helper);
    line(c, u, `${name ?? "A helper"} no longer works on the case.`);
  });
}

/** The lawyer writes how the case ended. A legal head then closes it. */
export async function writeLegalResult(fd: FormData): Promise<LegalResult> {
  const result = s(fd, "result", 1000);
  if (!result) return { error: "Write the result." };
  return change(fd, "full", "result", (c, u) => {
    if (c.status !== "active") return "A lawyer must accept the case first.";
    c.result = result;
    line(c, u, `Result: ${result}`);
  });
}

/** Closes a case with its result, says it is not for the wing, or opens it again. */
export async function setLegalStatus(fd: FormData): Promise<LegalResult> {
  const to = s(fd, "to", 10);
  if (!["closed", "refused", "open"].includes(to)) return { error: NO };
  return change(fd, "manage", to === "open" ? "reopen" : to === "closed" ? "close" : "refuse", (c, u) => {
    if (to === "open") {
      if (isOpen(c)) return "This case is open.";
      c.status = c.lawyerId ? "active" : "new";
      delete c.closedAt;
      delete c.result;
      delete c.reason;
      return line(c, u, "Opened again.");
    }
    if (!isOpen(c)) return CLOSED;
    if (to === "closed") {
      if (!c.result) return "Write the result first.";
      line(c, u, "Case closed.");
    } else {
      c.reason = s(fd, "reason", 300);
      if (!c.reason) return "Write why it is not taken.";
      line(c, u, `Not taken: ${c.reason}`);
    }
    c.status = to as "closed" | "refused";
    c.closedAt = now();
  }, true);
}

/* ---------- the party's own filings ---------- */

/** Adds a filing, or changes one (with `id`). Ticks on lines that stay are kept. */
export async function saveLegalFiling(fd: FormData): Promise<LegalResult> {
  const u = await me();
  if (!u || !legalFilings(u)) return { error: NO };
  const title = s(fd, "title", 160);
  const due = s(fd, "due", 10);
  if (!title) return { error: "Write what must be filed." };
  if (due && !isDay(due)) return { error: "Check the last date." };
  const ownerId = s(fd, "ownerId", 40);
  if (ownerId && !(await read((db) => db.admins.some((a) => a.id === ownerId && can.legal(a))))) return { error: "Choose a person from the list." };
  const texts = [...new Set(s(fd, "items", 6000).split("\n").map((x) => x.trim().slice(0, 200)).filter(Boolean))].slice(0, 60);
  const t = now();
  const put = { title, due: due || undefined, note: s(fd, "note", 1000) || undefined, ownerId: ownerId || undefined, updatedAt: t };
  const id = s(fd, "id", 40);
  if (id) {
    const r = await updateRecord("filing", id, (f) => {
      Object.assign(f, put, { items: texts.map((text) => ({ text, done: f.items.some((i) => i.text === text && i.done) })) });
    });
    if ("error" in r) return r;
  } else await insertRecord("filing", { ...put, id: newId(), items: texts.map((text) => ({ text, done: false })), createdAt: t });
  await log(u, id ? "filing_edit" : "filing", title);
  return { ok: true };
}

/** Ticks one paper as ready, or marks the whole filing as filed. The person it is given to may do this too. */
export async function tickLegalFiling(fd: FormData): Promise<LegalResult> {
  const u = await me();
  if (!u) return { error: NO };
  const item = fd.get("item");
  const on = s(fd, "on", 5) === "yes";
  const r = await updateRecord("filing", s(fd, "id", 40), (f) => {
    if (!legalFilings(u) && f.ownerId !== u.id) return NO;
    if (item === null) f.doneAt = on ? now() : undefined;
    else {
      const x = f.items.find((i) => i.text === String(item));
      if (!x) return "This paper is no longer in the list.";
      x.done = on;
    }
    f.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, item === null ? (on ? "filed" : "filing_reopen") : "filing_tick", r.record.title);
  return { ok: true };
}

export async function deleteLegalFiling(fd: FormData): Promise<LegalResult> {
  const u = await me();
  if (!u || !legalFilings(u)) return { error: NO };
  const f = await getRecord("filing", s(fd, "id", 40));
  if (!f) return { error: "This filing was not found." };
  await deleteRecord("filing", f.id);
  await log(u, "filing_delete", f.title);
  return { ok: true };
}

/* ---------- costs ---------- */

/** Asks for money for a case. It is only written down here; the party pays outside the control room. */
export async function askLegalCost(fd: FormData): Promise<LegalResult> {
  const what = s(fd, "what", 160);
  const amount = Number(s(fd, "amount", 12));
  if (!what) return { error: "Write what the money is for." };
  if (!Number.isInteger(amount) || amount < 1 || amount > 1e7) return { error: "Write the amount in whole rupees, up to 1 crore." };
  // Bills often come after the last hearing, so a closed case may still ask.
  return change(fd, "full", "cost_ask", (c, u) => {
    if (c.status === "refused") return CLOSED;
    c.costs ??= [];
    if (c.costs.length >= 200) return "This case already has 200 costs.";
    c.costs.unshift({ id: newId(), what, amount, status: "asked", at: now(), by: u.name, byId: u.id });
    line(c, u, `Cost asked: ${rupees(amount)} for ${what}.`);
  }, true);
}

/** Takes back a cost that nobody has decided on yet. */
export async function withdrawLegalCost(fd: FormData): Promise<LegalResult> {
  return change(fd, "full", "cost_withdraw", (c, u) => {
    const x = c.costs?.find((k) => k.id === s(fd, "cost", 40));
    if (!x || (x.byId !== u.id && !legalManage(u, c))) return NO;
    if (x.status !== "asked") return "This cost has already been decided.";
    c.costs = c.costs!.filter((k) => k !== x);
    line(c, u, `Cost taken back: ${rupees(x.amount)} for ${x.what}.`);
  }, true);
}

/** Approves a cost, says no, or marks it as paid. Nobody but the founder decides on a cost they asked for. */
export async function decideLegalCost(fd: FormData): Promise<LegalResult> {
  const u = await requireAdmin();
  if (!legalFund(u) || !(await legalOn())) return { error: NO };
  const to = s(fd, "to", 10);
  const r = await updateRecord("case", s(fd, "id", 40), (c) => {
    const x = c.costs?.find((k) => k.id === s(fd, "cost", 40));
    if (!x) return "This cost was not found. It may have been taken back.";
    const about = `${rupees(x.amount)} for ${x.what}`;
    const t = now();
    if (to === "approved" || to === "refused") {
      if (x.byId === u.id && u.role !== "founder") return "Another person must decide on a cost you asked for.";
      if (x.status !== "asked" && !(to === "refused" && x.status === "approved")) return "This cost has already been decided.";
      const why = s(fd, "why", 300);
      if (to === "refused" && !why) return "Write why it is not approved.";
      Object.assign(x, { status: to, decidedAt: t, decidedBy: u.name, why: to === "refused" ? why : undefined });
      line(c, u, to === "approved" ? `Cost approved: ${about}.` : `Cost not approved: ${about}. ${why}`);
    } else if (to === "paid") {
      if (x.status !== "approved") return "Only an approved cost can be marked as paid.";
      Object.assign(x, { status: to, paidAt: t, paidBy: u.name, ref: s(fd, "ref", 80) || undefined });
      line(c, u, `Cost paid: ${about}.`);
    } else return NO;
    c.updatedAt = t;
  });
  if ("error" in r) return r;
  await log(u, `cost_${to}`, r.record.caseNo);
  return { ok: true };
}

/* ---------- lawyers ---------- */

const MORE = "Not switched on yet: run 007_pvp_legal_more.sql once in Supabase.";

/** Keeps a lawyer's Bar Council number, police stations and training. A new number must be checked again. */
export async function saveLawyerCard(fd: FormData): Promise<LegalResult> {
  const u = await me();
  if (!u) return { error: NO };
  if (!(await legalMoreOn())) return { error: MORE };
  const id = s(fd, "id", 40);
  const a = await read((db) => db.admins.find((x) => x.id === id && ["lawyer", "legal_head"].includes(x.role)));
  if (!a || !editLawyer(u, a)) return { error: NO };
  const todo = s(fd, "do", 20);
  const barNo = s(fd, "barNo", 40);
  const barCouncil = s(fd, "barCouncil", 80);
  const what = s(fd, "what", 160);
  const day = s(fd, "day", 10);
  if (todo === "training" && (!what || !isDay(day) || day > dayIST())) return { error: "Write the training and the day it was held." };
  await addRecord("lawyer", { id, stations: [], training: [], updatedAt: now() });
  const r = await updateRecord("lawyer", id, (c) => {
    if (todo === "details") {
      if (barNo !== (c.barNo ?? "") || barCouncil !== (c.barCouncil ?? "")) c.checkedAt = c.checkedBy = undefined;
      c.barNo = barNo || undefined;
      c.barCouncil = barCouncil || undefined;
      c.stations = [...new Set(s(fd, "stations", 4000).split("\n").map((x) => x.trim().slice(0, 100)).filter(Boolean))].slice(0, 60);
    } else if (todo === "check") {
      if (!c.barNo || !c.barCouncil) return "Write the enrolment number and the Bar Council first.";
      if (c.barNo !== barNo || c.barCouncil !== barCouncil) return "The enrolment number has just been changed. Check the new one.";
      c.checkedAt = now();
      c.checkedBy = u.name;
    } else if (todo === "training") {
      c.training = [{ id: newId(), what, day }, ...c.training].sort((x, y) => y.day.localeCompare(x.day)).slice(0, 100);
    } else if (todo === "untrain") c.training = c.training.filter((x) => x.id !== s(fd, "training", 40));
    else return NO;
    c.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, `lawyer_${todo}`, a.email);
  return { ok: true };
}

/* ---------- ready papers ---------- */

/** Those who write and approve the ready papers. */
async function paperKeeper() {
  const u = await me();
  return u && legalFilings(u) && (await legalMoreOn()) ? u : null;
}

/** Writes a new paper or changes one. A changed paper is a draft again, until a senior lawyer has read it. */
export async function saveLegalPaper(fd: FormData): Promise<LegalResult> {
  const u = await paperKeeper();
  if (!u) return { error: NO };
  const kind = s(fd, "kind", 10) as PaperKind;
  if (!Object.hasOwn(paperKinds, kind)) return { error: "Choose the kind of paper." };
  const both = (k: string, max: number) => ({ te: s(fd, `${k}Te`, max), en: s(fd, `${k}En`, max) });
  const put = { kind, title: both("title", 160), body: both("body", 12000) };
  if (!put.title.en || !(put.body.en || put.body.te)) return { error: "Write the English name, and the text in at least one language." };
  const t = now();
  const id = s(fd, "id", 40);
  if (id) {
    const r = await updateRecord("paper", id, (p) => {
      if (p.updatedAt !== s(fd, "seen", 40)) return "Someone else changed this paper. Copy your text, then load the page again.";
      Object.assign(p, put, { updatedAt: t, approvedAt: undefined, approvedBy: undefined, checkedBy: undefined });
    });
    if ("error" in r) return r;
    await log(u, "paper_edit", put.title.en);
    return { ok: true, id };
  }
  const added = newId();
  await insertRecord("paper", { ...put, id: added, sources: [], createdAt: t, createdBy: u.name, updatedAt: t });
  await log(u, "paper", put.title.en);
  return { ok: true, id: added };
}

/** Lets all lawyers use a paper, or takes it back. The name of the senior lawyer who read it is kept. */
export async function approveLegalPaper(fd: FormData): Promise<LegalResult> {
  const u = await paperKeeper();
  if (!u) return { error: NO };
  const on = s(fd, "on", 5) === "yes";
  const checkedBy = s(fd, "checkedBy", 100);
  if (on && !checkedBy) return { error: "Write the name of the senior lawyer who read it." };
  const r = await updateRecord("paper", s(fd, "id", 40), (p) => {
    // Only the text that was on the screen can be approved.
    if (on && p.updatedAt !== s(fd, "seen", 40)) return "This paper was changed. Load the page again and read it once more.";
    Object.assign(p, on ? { approvedAt: now(), approvedBy: u.name, checkedBy } : { approvedAt: undefined, approvedBy: undefined, checkedBy: undefined });
  });
  if ("error" in r) return r;
  await log(u, on ? "paper_approve" : "paper_unapprove", r.record.title.en);
  return { ok: true };
}

export async function deleteLegalPaper(fd: FormData): Promise<LegalResult> {
  const u = await paperKeeper();
  if (!u) return { error: NO };
  const p = await getRecord("paper", s(fd, "id", 40));
  if (!p) return { error: "This paper was not found." };
  await deleteRecord("paper", p.id);
  await log(u, "paper_delete", p.title.en);
  return { ok: true };
}

/** Adds the first drafts that are not in the list yet. */
export async function addLegalStarters(): Promise<LegalResult> {
  const u = await paperKeeper();
  if (!u) return { error: NO };
  const have = new Set((await listPapers()).map((p) => p.starter));
  const t = now();
  for (const { key, ...p } of legalStarters.filter((x) => !have.has(x.key))) await insertRecord("paper", { ...p, id: newId(), starter: key, createdAt: t, createdBy: u.name, updatedAt: t });
  await log(u, "paper_starters", "");
  return { ok: true };
}
