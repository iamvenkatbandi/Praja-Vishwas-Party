import { redirect } from "../http";
import { legalZones } from "@/lib/legal-map";
import { isValidDistrict, type StateCode } from "@/lib/places";
import { placeKey, tidyName, type StateKey } from "@/lib/social";
import { addRecord, socialOn } from "../social";
import { mobileSchema } from "@/lib/validation";
import { z } from "zod";
import { tx, read, audit, now, newId, type FounderStage } from "../db";
import { createSession, destroySession, ensureFounderSeed, hashPassword, requireAdmin, verifyPassword, can, inScope, type Role } from "../auth";
import { homeOf } from "@/lib/roles";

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
  redirect(homeOf(user.role));
}

export async function logoutAction() {
  await destroySession();
  redirect("/admin/login");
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
  if (!can.seeMembers(u)) return;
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
  role: z.enum(["state_coordinator", "district_coordinator", "verification_officer", "recruitment_panel", "fact_checker", "researcher", "script_writer", "training_team", "legal_head", "lawyer", "legal_helpline", "legal_fund", "main_social_lead", "main_social_team", "social_lead", "social_team", "social_district", "social_place", "farmers_president", "farmers_state", "farmers_helpline", "farmers_district", "farmers_place", "farmers_family", "students_president", "students_state", "students_helpline", "students_district", "students_place", "students_care", "youth_president", "youth_state", "youth_helpline", "youth_district", "youth_place", "youth_care", "professionals_president", "professionals_state", "professionals_helpline", "professionals_district", "professionals_place", "women_president", "women_state", "women_helpline", "women_district", "women_place", "women_safety", "workers_president", "workers_state", "workers_helpline", "workers_district", "workers_place", "traders_president", "traders_state", "traders_helpline", "traders_district", "traders_place"]),
  mobile: z.string().trim().max(20).default(""),
  scopeZone: z.string().max(80).optional(),
  scopeState: z.string().max(10).optional(),
  scopeDistrict: z.string().max(80).optional(),
  scopeConstituency: z.string().max(80).optional(),
  password: z.string().min(12),
});

export async function addTeamMember(_: { error?: string; ok?: boolean } | null, fd: FormData): Promise<{ error?: string; ok?: boolean }> {
  const u = await requireAdmin(["founder"]);
  const parsed = teamSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Check the fields. Passwords need at least 12 characters." };
  const v = parsed.data;
  const mobile = v.mobile ? mobileSchema.safeParse(v.mobile).data : undefined;
  if (v.mobile && !mobile) return { error: "Write a 10-digit mobile number." };
  // A zone is only for a legal head, and only within the chosen state.
  const scopeZone = v.role === "legal_head" && !v.scopeDistrict ? legalZones.find((z) => z.name === v.scopeZone && z.state === v.scopeState)?.name : undefined;
  // Costs are kept for the whole wing, and main posts are for both states.
  const noArea = ["legal_fund", "training_team", "main_social_lead", "main_social_team", "farmers_president", "students_president", "youth_president", "professionals_president", "women_president", "workers_president", "traders_president"].includes(v.role);
  const districtOk = !!v.scopeState && v.scopeState !== "OTHER" && !!v.scopeDistrict && isValidDistrict(v.scopeState as StateCode, v.scopeDistrict);
  if (["social_district", "social_place", "farmers_district", "farmers_place", "students_district", "students_place", "youth_district", "youth_place", "professionals_district", "professionals_place", "women_district", "women_place", "workers_district", "workers_place", "traders_district", "traders_place"].includes(v.role) && !districtOk) return { error: "Choose the state and the district." };
  // Without a state such a login would reach nothing: see wingAccess.
  if (["farmers_state", "farmers_helpline", "farmers_family", "students_state", "students_helpline", "students_care", "youth_state", "youth_helpline", "youth_care", "professionals_state", "professionals_helpline", "women_state", "women_helpline", "women_safety", "workers_state", "workers_helpline", "traders_state", "traders_helpline"].includes(v.role) && !["AP", "TG"].includes(v.scopeState ?? "")) return { error: "Choose the state." };
  const scopeConstituency = ["social_place", "farmers_place", "students_place", "youth_place", "professionals_place", "women_place", "workers_place", "traders_place"].includes(v.role) ? tidyName(v.scopeConstituency ?? "") : undefined;
  if (scopeConstituency === "") return { error: "Write the constituency." };
  if (v.role === "social_place" && scopeConstituency && (await socialOn())) await addRecord("place", { id: placeKey(v.scopeState!, v.scopeDistrict, scopeConstituency), state: v.scopeState as StateKey, district: v.scopeDistrict, constituency: scopeConstituency, accounts: {}, updatedAt: now() });
  const result = await tx((db): { error?: string; ok?: boolean } => {
    if (db.admins.some((a) => a.email === v.email)) return { error: "That email already has an account." };
    db.admins.push({
      id: newId(),
      name: v.name,
      email: v.email,
      role: v.role as Role,
      scopeState: (!noArea && v.scopeState) || undefined,
      scopeZone,
      scopeDistrict: (!noArea && !["social_lead", "social_team", "farmers_state", "farmers_helpline", "students_state", "students_helpline", "youth_state", "youth_helpline", "professionals_state", "professionals_helpline", "women_state", "women_helpline", "workers_state", "workers_helpline", "traders_state", "traders_helpline"].includes(v.role) && v.scopeDistrict) || undefined,
      scopeConstituency,
      mobile,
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

/** Marks a member as a founding member; their affidavit steps are then tracked on the member page. */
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
