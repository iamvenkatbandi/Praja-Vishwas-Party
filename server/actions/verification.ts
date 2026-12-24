import { tx, audit, now, type AdminUser, type CheckStep, type DB, type Member } from "../db";
import { requireAdmin, can, inScope } from "../auth";
import { duplicateFinder } from "../verification";
import { allClear, askReasons, checkSteps, rejectReasons, stepStates } from "@/lib/verification";
import { ageOn, epicSchema } from "@/lib/validation";

/*
 * The steps of verifying a member. Rules are enforced here, not only in the browser:
 * nobody becomes verified until every check has passed, and every step keeps who did it and when.
 */

export type VerifyResult = { ok?: string; error?: string } | null;

const text = (fd: FormData, k: string, max = 500) => String(fd.get(k) || "").trim().slice(0, max);
const closed = "This member has already been decided. Reopen the check first.";
const undecided = (m: Member) => m.status === "pending" || m.status === "needs_info";

function log(m: Member, u: AdminUser, line: string, note?: string) {
  (m.verifyLog ||= []).unshift({ at: now(), by: u.name, text: line, note: note || undefined });
}

/** Moves the member to a new status. The member has to be told about it again. */
function move(m: Member, u: AdminUser, status: Member["status"], reasons?: string[], ask?: string, note?: string) {
  m.status = status;
  m.statusReasons = reasons?.length ? reasons : undefined;
  m.statusAsk = ask || undefined;
  m.statusNote = note || undefined;
  m.verifiedBy = status === "pending" ? undefined : u.name;
  m.verifiedAt = status === "pending" ? undefined : now();
  m.toldAt = m.toldBy = undefined;
}

async function change(fd: FormData, fn: (db: DB, m: Member, u: AdminUser) => VerifyResult): Promise<VerifyResult> {
  const u = await requireAdmin();
  if (!can.verify(u)) return { error: "Your role cannot verify members." };
  const id = text(fd, "id", 60);
  return tx((db) => {
    const m = db.members.find((x) => x.id === id);
    if (!m || !inScope(u, m)) return { error: "This member is not in your area." };
    const r = fn(db, m, u);
    if (r?.ok) m.updatedAt = now();
    return r;
  });
}

/** Records the result of one check. */
export async function recordCheck(_: VerifyResult, fd: FormData): Promise<VerifyResult> {
  const step = checkSteps.find((s) => s.key === fd.get("step"));
  const result = String(fd.get("result"));
  if (!step || !["passed", "failed", "undo"].includes(result)) return { error: "Choose a result." };
  const note = text(fd, "note");
  return change(fd, (db, m, u) => {
    if (!undecided(m)) return { error: closed };
    const key: CheckStep = step.key;
    if (key === "mobile" && !can.fullContact(u)) return { error: "Only a coordinator can confirm the mobile number." };
    if (key === "voterId" && !m.epic) return { error: "There is no voter ID number to check." };
    m.checks = { ...m.checks };
    if (result === "undo") {
      delete m.checks[key];
      if (key === "mobile") m.mobileVerified = false;
      log(m, u, `${step.title}: result taken back`);
      audit(db, { actor: u.email, action: "verify.undo", target: m.memberNo, detail: key });
      return { ok: "Taken back." };
    }
    const passed = result === "passed";
    m.checks[key] = {
      result: passed ? "passed" : "failed", by: u.name, at: now(), note: note || undefined,
      cleared: key === "duplicate" && passed ? duplicateFinder(db.members)(m).same.map((x) => x.id) : undefined,
    };
    if (key === "mobile") m.mobileVerified = passed;
    log(m, u, `${step.title}: ${(passed ? step.pass : step.fail).toLowerCase()}`, note);
    audit(db, { actor: u.email, action: `verify.${result}`, target: m.memberNo, detail: key });
    return { ok: "Saved." };
  });
}

/** Puts the member on hold until they answer. */
export async function askMember(_: VerifyResult, fd: FormData): Promise<VerifyResult> {
  const reasons = fd.getAll("reasons").map(String).filter((r) => Object.hasOwn(askReasons, r));
  const ask = text(fd, "ask", 300);
  if (!reasons.length) return { error: "Tick what you need from the member." };
  if (reasons.includes("other") && !ask) return { error: "Write what else you need." };
  return change(fd, (db, m, u) => {
    if (!undecided(m)) return { error: closed };
    move(m, u, "needs_info", reasons, ask);
    log(m, u, `Asked the member: ${reasons.map((r) => askReasons[r].label.toLowerCase()).join(", ")}`, ask);
    audit(db, { actor: u.email, action: "member.needs_info", target: m.memberNo, detail: reasons.join(", ") });
    return { ok: `${m.name} is now under "Waiting for the member". Send them the message on WhatsApp.` };
  });
}

/** Saves corrections the member gave, and brings them back to the desk. Checks of anything that changed start again. */
export async function correctMember(_: VerifyResult, fd: FormData): Promise<VerifyResult> {
  const name = text(fd, "name", 120);
  const dob = text(fd, "dob", 10);
  const epic = epicSchema.safeParse(text(fd, "epic", 30));
  const note = text(fd, "note");
  if (name.length < 2) return { error: "Write the full name." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || !(ageOn(dob) >= 18 && ageOn(dob) < 120)) return { error: "Members must be 18 or older. Check the date of birth." };
  if (!epic.success) return { error: "A voter ID looks like ABC1234567." };
  return change(fd, (db, m, u) => {
    if (!undecided(m)) return { error: closed };
    const person = m.name !== name || m.dob !== dob;
    const voter = (m.epic || "") !== epic.data;
    const changed = [m.name !== name && "name", m.dob !== dob && "date of birth", voter && "voter ID"].filter(Boolean).join(", ");
    if (!changed && !note && m.status === "pending") return { error: "Nothing was changed." };
    m.name = name;
    m.dob = dob;
    m.epic = epic.data || undefined;
    m.checks = { ...m.checks };
    if (person) delete m.checks.details;
    if (person || voter) {
      delete m.checks.voterId;
      delete m.checks.duplicate;
    }
    const back = m.status === "needs_info";
    if (back) move(m, u, "pending");
    log(m, u, changed ? `Corrected: ${changed}` : back ? "The member answered; nothing to correct" : "Note added", note);
    audit(db, { actor: u.email, action: "verify.correct", target: m.memberNo, detail: changed });
    return { ok: back ? `${m.name} is back under "To check".` : "Saved." };
  });
}

/** The final decision. */
export async function decideMember(_: VerifyResult, fd: FormData): Promise<VerifyResult> {
  const decision = String(fd.get("decision"));
  const reason = text(fd, "reason", 40);
  const note = text(fd, "note");
  if (decision !== "verified" && decision !== "rejected") return { error: "Choose a decision." };
  if (decision === "rejected" && !Object.hasOwn(rejectReasons, reason)) return { error: "Choose the reason for rejecting." };
  if (decision === "rejected" && reason === "other" && !note) return { error: "Write the reason in the note." };
  return change(fd, (db, m, u) => {
    if (!undecided(m)) return { error: closed };
    if (decision === "verified") {
      const steps = stepStates(m, duplicateFinder(db.members)(m).open.length, !!db.settings?.voterIdRequired);
      if (!allClear(steps)) {
        const left = checkSteps.filter((s) => steps[s.key] === "open" || steps[s.key] === "failed").map((s) => s.title.toLowerCase());
        return { error: `Not all checks have passed yet: ${left.join(", ")}.` };
      }
    }
    move(m, u, decision, decision === "rejected" ? [reason] : undefined, undefined, note);
    log(m, u, decision === "verified" ? "Verified" : `Rejected: ${rejectReasons[reason].label.toLowerCase()}`, note);
    audit(db, { actor: u.email, action: `member.${decision}`, target: m.memberNo, detail: decision === "rejected" ? [reason, note].filter(Boolean).join(": ") : note });
    return { ok: decision === "verified" ? `${m.name} is verified. Their membership card can now be downloaded.` : `${m.name} is rejected.` };
  });
}

/** Takes back a decision. The checks start again; the history stays. */
export async function reopenMember(_: VerifyResult, fd: FormData): Promise<VerifyResult> {
  const note = text(fd, "note");
  if (!note) return { error: "Write why you are reopening this." };
  return change(fd, (db, m, u) => {
    if (undecided(m)) return { error: "This member is still being checked." };
    const was = m.status;
    move(m, u, "pending");
    m.checks = undefined;
    m.mobileVerified = false;
    log(m, u, `Reopened (was ${was})`, note);
    audit(db, { actor: u.email, action: "member.reopened", target: m.memberNo, detail: note });
    return { ok: `${m.name} is back under "To check".` };
  });
}

/** Notes that the member has been told about their status. */
export async function markTold(_: VerifyResult, fd: FormData): Promise<VerifyResult> {
  return change(fd, (db, m, u) => {
    if (!can.fullContact(u)) return { error: "Only a coordinator can contact members." };
    if (m.status === "pending" || m.toldAt) return { error: "There is nothing to tell this member now." };
    m.toldAt = now();
    m.toldBy = u.name;
    log(m, u, "Told the member");
    audit(db, { actor: u.email, action: "verify.told", target: m.memberNo, detail: m.status });
    return { ok: "Saved." };
  });
}

/** Founder's rule: is a voter ID compulsory? */
export async function saveVerifyRule(fd: FormData) {
  const u = await requireAdmin(["founder"]);
  const required = fd.get("voterIdRequired") === "yes";
  await tx((db) => {
    db.settings = { ...db.settings, voterIdRequired: required };
    audit(db, { actor: u.email, action: "verify.rule", detail: required ? "voter ID compulsory" : "voter ID optional" });
  });
}
