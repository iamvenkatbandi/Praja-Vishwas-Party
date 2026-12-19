import { redirect } from "../http";
import { z } from "zod";
import { tx, read, audit, now, newId, type VerifyStatus, type FounderStage, type AppStage } from "../db";
import { createSession, destroySession, ensureFounderSeed, hashPassword, requireAdmin, verifyPassword, can, inScope, type Role } from "../auth";

const loginAttempts = new Map<string, number[]>();

export async function loginAction(_: { error?: string } | null, fd: FormData) {
  await ensureFounderSeed();
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  const t = Date.now();
  const recent = (loginAttempts.get(email) || []).filter((x) => t - x < 15 * 60 * 1000);
  if (recent.length >= 8) return { error: "Too many attempts. Wait 15 minutes." };
  recent.push(t);
  loginAttempts.set(email, recent);
  const user = await read((db) => db.admins.find((a) => a.email === email && a.active));
  if (!user || !verifyPassword(password, user.passwordHash)) {
    await tx((db) => audit(db, { actor: email || "unknown", action: "admin.login_failed" }));
    return { error: "Email or password is wrong." };
  }
  loginAttempts.delete(email);
  await createSession(user.id);
  await tx((db) => audit(db, { actor: user.email, action: "admin.login" }));
  redirect("/admin");
}

export async function logoutAction() {
  await destroySession();
  redirect("/admin/login");
}

export async function setMemberStatus(fd: FormData) {
  const u = await requireAdmin();
  if (!can.verify(u)) return;
  const id = String(fd.get("id"));
  const status = String(fd.get("status")) as VerifyStatus;
  const note = String(fd.get("note") || "").slice(0, 500);
  if (!["pending", "verified", "needs_info", "rejected"].includes(status)) return;
  await tx((db) => {
    const m = db.members.find((x) => x.id === id);
    if (!m || !inScope(u, m)) return;
    m.status = status;
    // Coordinators confirm the number (WhatsApp or call) before verifying.
    if (status === "verified") m.mobileVerified = true;
    m.statusNote = note || undefined;
    m.verifiedBy = u.name;
    m.verifiedAt = now();
    m.updatedAt = now();
    if (note) m.notes.unshift({ at: now(), by: u.name, text: `[${status}] ${note}` });
    audit(db, { actor: u.email, action: `member.${status}`, target: m.memberNo, detail: note });
  });
}

export async function setFounderStage(fd: FormData) {
  const u = await requireAdmin();
  if (!can.verify(u)) return;
  const id = String(fd.get("id"));
  const stage = String(fd.get("stage")) as FounderStage;
  if (!["registered", "affidavit_sent", "affidavit_received", "notarised", "accepted"].includes(stage)) return;
  await tx((db) => {
    const m = db.members.find((x) => x.id === id);
    if (!m || !inScope(u, m)) return;
    m.founderStage = stage;
    m.updatedAt = now();
    audit(db, { actor: u.email, action: "founder.stage", target: m.memberNo, detail: stage });
  });
}

export async function addMemberNote(fd: FormData) {
  const u = await requireAdmin();
  const id = String(fd.get("id"));
  const text = String(fd.get("text") || "").trim().slice(0, 1000);
  const tags = String(fd.get("tags") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);
  await tx((db) => {
    const m = db.members.find((x) => x.id === id);
    if (!m || !inScope(u, m)) return;
    if (text) m.notes.unshift({ at: now(), by: u.name, text });
    if (fd.has("tags")) m.tags = tags;
    m.updatedAt = now();
    audit(db, { actor: u.email, action: "member.note", target: m.memberNo });
  });
}

const stages: AppStage[] = ["applied", "eligibility", "panel", "interview", "background", "approval", "onboarded", "talent_pool", "rejected"];

export async function moveApplication(fd: FormData) {
  const u = await requireAdmin();
  if (!can.seeApplicants(u)) return;
  const id = String(fd.get("id"));
  const stage = String(fd.get("stage")) as AppStage;
  if (!stages.includes(stage)) return;
  if ((stage === "onboarded" || stage === "rejected") && !can.decideApplicants(u)) return;
  await tx((db) => {
    const a = db.applications.find((x) => x.id === id);
    if (!a) return;
    a.stage = stage;
    a.updatedAt = now();
    a.notes.unshift({ at: now(), by: u.name, text: `Moved to ${stage}` });
    audit(db, { actor: u.email, action: "application.stage", target: a.appNo, detail: stage });
  });
}

const scoreSchema = z.object({
  id: z.string(),
  commitment: z.coerce.number().int().min(1).max(5),
  experience: z.coerce.number().int().min(1).max(5),
  communication: z.coerce.number().int().min(1).max(5),
  integrity: z.coerce.number().int().min(1).max(5),
  network: z.coerce.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
});

export async function scoreApplication(fd: FormData) {
  const u = await requireAdmin();
  if (!can.seeApplicants(u)) return;
  const parsed = scoreSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return;
  const { id, ...s } = parsed.data;
  await tx((db) => {
    const a = db.applications.find((x) => x.id === id);
    if (!a) return;
    a.scores = a.scores.filter((x) => x.by !== u.name);
    a.scores.push({ by: u.name, at: now(), ...s });
    a.updatedAt = now();
    audit(db, { actor: u.email, action: "application.score", target: a.appNo });
  });
}

export async function addApplicationNote(fd: FormData) {
  const u = await requireAdmin();
  if (!can.seeApplicants(u)) return;
  const id = String(fd.get("id"));
  const text = String(fd.get("text") || "").trim().slice(0, 1000);
  if (!text) return;
  await tx((db) => {
    const a = db.applications.find((x) => x.id === id);
    if (!a) return;
    a.notes.unshift({ at: now(), by: u.name, text });
    audit(db, { actor: u.email, action: "application.note", target: a.appNo });
  });
}

export async function setMessageStatus(fd: FormData) {
  const u = await requireAdmin();
  if (!can.seeMessages(u)) return;
  const id = String(fd.get("id"));
  const status = String(fd.get("status"));
  if (!["new", "replied", "closed"].includes(status)) return;
  await tx((db) => {
    const m = db.messages.find((x) => x.id === id);
    if (m) m.status = status as "new" | "replied" | "closed";
    audit(db, { actor: u.email, action: "message.status", target: id.slice(0, 8), detail: status });
  });
}

const teamSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(["state_coordinator", "district_coordinator", "verification_officer", "recruitment_panel"]),
  scopeState: z.string().max(10).optional(),
  scopeDistrict: z.string().max(80).optional(),
  password: z.string().min(12),
});

export async function addTeamMember(_: { error?: string; ok?: boolean } | null, fd: FormData): Promise<{ error?: string; ok?: boolean }> {
  const u = await requireAdmin(["founder"]);
  const parsed = teamSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Check the fields. Passwords need at least 12 characters." };
  const v = parsed.data;
  const result = await tx((db): { error?: string; ok?: boolean } => {
    if (db.admins.some((a) => a.email === v.email)) return { error: "That email already has an account." };
    db.admins.push({
      id: newId(),
      name: v.name,
      email: v.email,
      role: v.role as Role,
      scopeState: v.scopeState || undefined,
      scopeDistrict: v.scopeDistrict || undefined,
      passwordHash: hashPassword(v.password),
      active: true,
    });
    audit(db, { actor: u.email, action: "admin.create", target: v.email, detail: v.role });
    return { ok: true };
  });
  return result;
}

export async function toggleTeamMember(fd: FormData) {
  const u = await requireAdmin(["founder"]);
  const id = String(fd.get("id"));
  await tx((db) => {
    const a = db.admins.find((x) => x.id === id);
    if (!a || a.id === u.id) return;
    a.active = !a.active;
    audit(db, { actor: u.email, action: a.active ? "admin.activate" : "admin.suspend", target: a.email });
  });
}

/** Puts a member on the Founding members board directly, without the public form. */
export async function makeFounder(fd: FormData) {
  const u = await requireAdmin(["founder"]);
  if (!can.manageForms(u)) return;
  const id = String(fd.get("id"));
  await tx((db) => {
    const m = db.members.find((x) => x.id === id);
    if (!m || m.kind.includes("founder")) return;
    m.kind.push("founder");
    m.founderStage ||= "registered";
    m.updatedAt = now();
    audit(db, { actor: u.email, action: "founder.invite", target: m.memberNo });
  });
}
