import { can, requireAdmin } from "../auth";
import { audit, newId, now, read, tx, type AdminUser } from "../db";
import { deleteRecord, getRecord, insertRecord, legalElectionsOn, updateRecord } from "../legal";
import { candidatePapers } from "@/content/legal-elections";
import { inLegalArea, legalManage } from "@/lib/legal";
import { electionTypes, managePollCall, papersReady, pollProblems, seeCandidate, seePollCall, type CandidatePaper, type ElectionType, type LegalCandidate, type LegalPollCall, type PollProblem } from "@/lib/legal-elections";
import { isValidDistrict } from "@/lib/places";
import { mobileSchema } from "@/lib/validation";
import type { LegalResult } from "./legal";

/*
 * Candidates' nomination papers and polling day calls. Access is checked again while the record is locked.
 * The audit log gets the number and the kind of change, never a name or what was written.
 */

const s = (fd: FormData, k: string, max: number) => String(fd.get(k) || "").replaceAll("\0", "").trim().slice(0, max);
const isDay = (d: string) => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d));
const NO = "You cannot do this here.";

async function me(): Promise<AdminUser | null> {
  const u = await requireAdmin();
  return can.legal(u) && (await legalElectionsOn()) ? u : null;
}
const log = (u: AdminUser, action: string, target: string) => tx((db) => audit(db, { actor: u.email, action: `legal.${action}`, target }));
/** The next number of a series, such as PD-00001, written in the audit log at once. */
const nextNo = (u: AdminUser, counter: "legalCandidate" | "pollCall", prefix: string, action: string) =>
  tx((db) => {
    const no = `${prefix}-${String((db.counters[counter] = (db.counters[counter] ?? 0) + 1)).padStart(5, "0")}`;
    audit(db, { actor: u.email, action: `legal.${action}`, target: no });
    return no;
  });
/** Active lawyers and legal heads, the only people who can be given work. */
const lawyers = () => read((db) => db.admins.filter((a) => a.active && ["lawyer", "legal_head"].includes(a.role)).map((a) => ({ id: a.id, name: a.name })));

/** The place in a form, or what is wrong with it. */
function placeOf(fd: FormData, u: AdminUser): { error: string } | { state: string; district: string; seat: string } {
  const state = s(fd, "state", 5);
  const district = s(fd, "district", 80);
  const seat = s(fd, "seat", 120);
  if (!["AP", "TG"].includes(state) || !isValidDistrict(state as "AP" | "TG", district)) return { error: "Choose the state and the district." };
  if (!seat) return { error: "Write the constituency, ward or village." };
  if (!inLegalArea(u, { state, district })) return { error: "This district is outside your area." };
  return { state, district, seat };
}

/* ---------- candidates' papers ---------- */

async function changeCandidate(fd: FormData, need: "manage" | "see", action: string, edit: (c: LegalCandidate, u: AdminUser) => string | void): Promise<LegalResult> {
  const u = await me();
  if (!u) return { error: NO };
  const r = await updateRecord("candidate", s(fd, "id", 40), (c) => {
    if (!(need === "manage" ? legalManage(u, c) : seeCandidate(u, c))) return NO;
    const error = edit(c, u);
    if (error) return error;
    c.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.no);
  return { ok: true };
}

/** Adds a candidate with the first checklist for that election, or changes one (with `id`). Checks on lines that stay are kept. */
export async function saveLegalCandidate(fd: FormData): Promise<LegalResult> {
  const u = await me();
  if (!u || !["founder", "legal_head"].includes(u.role)) return { error: NO };
  const place = placeOf(fd, u);
  if ("error" in place) return place;
  const name = s(fd, "name", 100);
  if (!name) return { error: "Write the candidate's name." };
  const typed = s(fd, "mobile", 20);
  const mobile = typed ? mobileSchema.safeParse(typed).data : undefined;
  if (typed && !mobile) return { error: "Write a 10-digit mobile number, or leave it empty." };
  const lastDay = s(fd, "lastDay", 10);
  if (lastDay && !isDay(lastDay)) return { error: "Check the last day to file." };
  const put = { ...place, name, mobile, lastDay: lastDay || undefined };
  if (s(fd, "id", 40)) {
    const texts = [...new Set(s(fd, "papers", 12000).split("\n").map((x) => x.trim().slice(0, 300)).filter(Boolean))].slice(0, 60);
    if (!texts.length) return { error: "Keep at least one paper in the list." };
    return changeCandidate(fd, "manage", "candidate_edit", (c) => {
      if (c.filedAt) return "The papers are filed. Press Not filed yet first.";
      if (c.updatedAt !== s(fd, "seen", 40)) return "Someone else changed this candidate. Copy your text, then load the page again.";
      Object.assign(c, put, { papers: texts.map((text): CandidatePaper => c.papers.find((p) => p.text === text) ?? { id: newId(), text, ok: [] }) });
    });
  }
  const election = s(fd, "election", 12) as ElectionType;
  if (!Object.hasOwn(electionTypes, election)) return { error: "Choose the election." };
  const t = now();
  const id = newId();
  const no = await nextNo(u, "legalCandidate", "NP", "candidate");
  await insertRecord("candidate", { ...put, id, no, election, lawyerIds: [], papers: candidatePapers[election].map((text) => ({ id: newId(), text, ok: [] })), createdAt: t, createdBy: u.name, updatedAt: t });
  return { ok: true, id };
}

/** Gives the papers to two different lawyers. The checks of a lawyer who is taken off no longer count. */
export async function giveLegalCandidate(fd: FormData): Promise<LegalResult> {
  const ids = [s(fd, "first", 40), s(fd, "second", 40)].filter(Boolean);
  if (ids.length < 2) return { error: "Choose two lawyers." };
  if (ids[0] === ids[1]) return { error: "The two lawyers must be different people." };
  const people = await lawyers();
  if (!ids.every((id) => people.some((a) => a.id === id))) return { error: "Choose the lawyers from the list." };
  return changeCandidate(fd, "manage", "candidate_give", (c) => {
    if (c.filedAt) return "The papers are filed. Press Not filed yet first.";
    c.lawyerIds = ids;
    for (const p of c.papers) p.ok = p.ok.filter((o) => ids.includes(o.byId));
  });
}

/** One of the two lawyers finds a paper correct, takes that back, or writes what must be corrected. */
export async function checkCandidatePaper(fd: FormData): Promise<LegalResult> {
  const todo = s(fd, "do", 10);
  const text = s(fd, "problem", 300);
  if (todo === "wrong" && !text) return { error: "Write what must be corrected." };
  return changeCandidate(fd, "see", `candidate_${todo === "ok" ? "check" : todo === "wrong" ? "problem" : "uncheck"}`, (c, u) => {
    if (!c.lawyerIds.includes(u.id)) return "Only the two lawyers can check the papers.";
    if (c.filedAt) return "The papers are filed.";
    const p = c.papers.find((x) => x.id === s(fd, "paper", 40));
    if (!p) return "This paper is no longer in the list. Load the page again.";
    // A check counts only for the text that was on the screen.
    if (p.text !== s(fd, "seen", 300)) return "This paper was changed. Load the page again.";
    if (todo === "ok") {
      delete p.problem;
      p.ok = [...p.ok.filter((o) => o.byId !== u.id), { byId: u.id, by: u.name, at: now() }];
    } else if (todo === "undo") p.ok = p.ok.filter((o) => o.byId !== u.id);
    else if (todo === "wrong") {
      // Both lawyers look again after a correction.
      p.ok = [];
      p.problem = { text, by: u.name, at: now() };
    } else return NO;
  });
}

/** Marks the papers as filed, or takes that back. Papers not checked by both lawyers need a clear yes. */
export async function fileLegalCandidate(fd: FormData): Promise<LegalResult> {
  const on = s(fd, "on", 5) === "yes";
  return changeCandidate(fd, "see", on ? "candidate_filed" : "candidate_reopen", (c, u) => {
    if (on && c.filedAt) return "The papers are already marked as filed.";
    if (on && !papersReady(c) && s(fd, "sure", 5) !== "yes") return "Some papers are not checked by both lawyers yet. Load the page again.";
    c.filedAt = on ? now() : undefined;
    c.filedBy = on ? u.name : undefined;
  });
}

export async function deleteLegalCandidate(fd: FormData): Promise<LegalResult> {
  const u = await me();
  const c = u && (await getRecord("candidate", s(fd, "id", 40)));
  if (!u || !c || !legalManage(u, c)) return { error: NO };
  await deleteRecord("candidate", c.id);
  await log(u, "candidate_delete", c.no);
  return { ok: true };
}

/* ---------- polling day ---------- */

async function changePollCall(fd: FormData, need: "manage" | "see", action: string, edit: (c: LegalPollCall, u: AdminUser) => string | void): Promise<LegalResult> {
  const u = await me();
  if (!u) return { error: NO };
  const r = await updateRecord("pollcall", s(fd, "id", 40), (c) => {
    if (!(need === "manage" ? managePollCall(u, c) : seePollCall(u, c))) return NO;
    const error = edit(c, u);
    if (error) return error;
    c.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, action, r.record.callNo);
  return { ok: true };
}
const line = (c: LegalPollCall, u: AdminUser, text: string) => void c.lines.unshift({ id: newId(), at: now(), by: u.name, text });

/** Writes down a booth problem while the caller is on the phone. */
export async function addPollCall(fd: FormData): Promise<LegalResult> {
  const u = await me();
  if (!u || !can.addLegal(u)) return { error: NO };
  const problem = s(fd, "problem", 12) as PollProblem;
  if (!Object.hasOwn(pollProblems, problem)) return { error: "Choose the problem." };
  const place = placeOf(fd, u);
  if ("error" in place) return place;
  const booth = s(fd, "booth", 120);
  if (!booth) return { error: "Write the booth number or name." };
  const callerName = s(fd, "callerName", 100);
  const callerMobile = mobileSchema.safeParse(s(fd, "callerMobile", 20));
  if (!callerName || !callerMobile.success) return { error: "Write the caller's name and 10-digit mobile number." };
  const t = now();
  const id = newId();
  const callNo = await nextNo(u, "pollCall", "PD", "poll_call");
  await insertRecord("pollcall", { ...place, id, callNo, problem, booth, note: s(fd, "note", 500) || undefined, callerName, callerMobile: callerMobile.data, at: t, lines: [], createdBy: u.name, updatedAt: t });
  return { ok: true, id };
}

/** Gives the call to a lawyer. The control room does not ring anyone, so the lawyer must be phoned too. */
export async function givePollCall(fd: FormData): Promise<LegalResult> {
  const a = (await lawyers()).find((x) => x.id === s(fd, "lawyerId", 40));
  if (!a) return { error: "Choose a lawyer from the list." };
  return changePollCall(fd, "manage", "poll_give", (c, u) => {
    if (c.doneAt) return "This call is already solved.";
    if (c.lawyerId === a.id) return;
    c.lawyerId = a.id;
    line(c, u, `Given to ${a.name}.`);
  });
}

/** Adds a line on what was done, marks the call as solved, or opens it again. */
export async function notePollCall(fd: FormData): Promise<LegalResult> {
  const todo = s(fd, "do", 10);
  const text = s(fd, "text", 500);
  if (!["note", "solved", "open"].includes(todo)) return { error: NO };
  if (todo !== "open" && !text) return { error: "Write in a few words what was done." };
  return changePollCall(fd, "see", `poll_${todo}`, (c, u) => {
    if (todo === "open") {
      if (!c.doneAt) return "This call is open.";
      delete c.doneAt;
      return line(c, u, "Opened again.");
    }
    if (c.doneAt) return "This call is already solved.";
    if (c.lines.length >= 100) return "This call already has 100 lines.";
    if (todo === "solved") c.doneAt = now();
    line(c, u, todo === "solved" ? `Solved: ${text}` : text);
  });
}
