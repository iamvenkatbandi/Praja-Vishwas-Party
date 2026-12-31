import crypto from "node:crypto";
import { cookies, redirect } from "./http";
import { read, tx, newId, audit, type AdminUser } from "./db";
import { can, type Role } from "@/lib/roles";

export { can, inScope, roleLabels, type Role } from "@/lib/roles";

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

/** Signs a cookie. Every kind of cookie signs different words, so that one can never stand in for another. */
export function sign(payload: string) {
  return crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
}

export async function createSession(userId: string) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Math.floor(Date.now() / 1000) + TTL_S })).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && !process.env.PVP_INSECURE_COOKIES,
    sameSite: "strict",
    path: "/api",
    maxAge: TTL_S,
  });
}

export async function destroySession() {
  (await cookies()).delete({ name: COOKIE, path: "/api" });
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

export function mask(value: string | undefined, u: AdminUser) {
  if (!value) return "";
  if (can.fullContact(u)) return value;
  return value.length <= 4 ? "••••" : `${value.slice(0, 2)}${"•".repeat(value.length - 4)}${value.slice(-2)}`;
}
