import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { read, tx, newId, audit, type AdminUser } from "./db";

const COOKIE = "pvp_admin";
const TTL_S = 12 * 60 * 60;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s && process.env.NODE_ENV === "production" && !process.env.PVP_DEMO) throw new Error("SESSION_SECRET is not set");
  return s || "dev-only-session-secret-change-me";
}

export function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(pw: string, stored: string) {
  const [, saltHex, hashHex] = stored.split("$");
  if (!saltHex || !hashHex) return false;
  const hash = crypto.scryptSync(pw, Buffer.from(saltHex, "hex"), 64);
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, "hex"));
}

function sign(payload: string) {
  return crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
}

export async function createSession(userId: string) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Math.floor(Date.now() / 1000) + TTL_S })).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && !process.env.PVP_INSECURE_COOKIES,
    sameSite: "strict",
    path: "/admin",
    maxAge: TTL_S,
  });
}

export async function destroySession() {
  (await cookies()).delete({ name: COOKIE, path: "/admin" });
}

export async function currentAdmin(): Promise<AdminUser | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (expected.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
  const { uid, exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { uid: string; exp: number };
  if (exp < Date.now() / 1000) return null;
  const user = await read((db) => db.admins.find((a) => a.id === uid));
  return user && user.active ? user : null;
}

export type Role = AdminUser["role"];

export async function requireAdmin(roles?: Role[]): Promise<AdminUser> {
  const user = await currentAdmin();
  if (!user) redirect("/admin/login");
  if (roles && !roles.includes(user.role)) redirect("/admin?denied=1");
  return user;
}

/** First run: create the founder account from ADMIN_EMAIL / ADMIN_PASSWORD. */
export async function ensureFounderSeed() {
  const email = process.env.ADMIN_EMAIL;
  const pw = process.env.ADMIN_PASSWORD;
  if (!email || !pw) return;
  await tx((db) => {
    if (db.admins.length) return;
    db.admins.push({ id: newId(), name: process.env.ADMIN_NAME || "Founder", email: email.toLowerCase(), role: "founder", passwordHash: hashPassword(pw), active: true });
    audit(db, { actor: "system", action: "admin.seed", target: email });
  });
}

export const roleLabels: Record<Role, string> = {
  founder: "Founder",
  state_coordinator: "State coordinator",
  district_coordinator: "District coordinator",
  verification_officer: "Verification officer",
  recruitment_panel: "Recruitment panel",
};

export const can = {
  seeMembers: (u: AdminUser) => u.role !== "recruitment_panel",
  verify: (u: AdminUser) => ["founder", "state_coordinator", "district_coordinator", "verification_officer"].includes(u.role),
  seeApplicants: (u: AdminUser) => ["founder", "state_coordinator", "recruitment_panel"].includes(u.role),
  decideApplicants: (u: AdminUser) => u.role === "founder",
  export: (u: AdminUser) => u.role === "founder",
  manageTeam: (u: AdminUser) => u.role === "founder",
  seeAudit: (u: AdminUser) => u.role === "founder",
  seeMessages: (u: AdminUser) => ["founder", "state_coordinator"].includes(u.role),
  fullContact: (u: AdminUser) => ["founder", "state_coordinator", "district_coordinator"].includes(u.role),
  // Phase 2
  seeOrg: (u: AdminUser) => u.role !== "recruitment_panel",
  editOrg: (u: AdminUser) => ["founder", "state_coordinator", "district_coordinator"].includes(u.role),
  manageEvents: (u: AdminUser) => ["founder", "state_coordinator", "district_coordinator"].includes(u.role),
  manageVolunteers: (u: AdminUser) => ["founder", "state_coordinator", "district_coordinator"].includes(u.role),
  grievances: (u: AdminUser) => ["founder", "state_coordinator", "district_coordinator", "verification_officer"].includes(u.role),
  editContent: (u: AdminUser) => ["founder", "state_coordinator"].includes(u.role),
  teamRoom: () => true,
};

export function inScope(u: AdminUser, rec: { state: string; district?: string }) {
  if (u.role === "founder" || u.role === "recruitment_panel") return true;
  if (u.scopeState && rec.state !== u.scopeState) return false;
  if (u.scopeDistrict && rec.district !== u.scopeDistrict) return false;
  return true;
}

export function mask(value: string | undefined, u: AdminUser) {
  if (!value) return "";
  if (can.fullContact(u)) return value;
  return value.length <= 4 ? "••••" : `${value.slice(0, 2)}${"•".repeat(value.length - 4)}${value.slice(-2)}`;
}
