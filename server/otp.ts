import crypto from "crypto";
import { tx } from "./db";

const TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const MAX_SENDS_PER_WINDOW = 3;
const WINDOW_MS = 15 * 60 * 1000;
const sendLog = new Map<string, number[]>();

function pepper() {
  return process.env.OTP_PEPPER || process.env.SESSION_SECRET || "dev-only-pepper";
}
const hash = (mobile: string, code: string) =>
  crypto.createHmac("sha256", pepper()).update(`${mobile}:${code}`).digest("hex");

export const demoMode = () => !process.env.MSG91_AUTH_KEY;
/** True once real SMS (MSG91) is set up. Until then forms skip the code step and numbers are confirmed by hand. */
export const smsOn = () => !demoMode();

/**
 * Checks the mobile number of a form.
 *  - SMS on: the one-time-code proof is required (verified = true), as before.
 *  - SMS off: no code is asked; the record is saved with verified = false and a coordinator confirms the
 *    number on WhatsApp or a call.
 */
export async function checkMobile(mobile: string, token: string | undefined): Promise<{ ok: boolean; verified: boolean }> {
  if (smsOn()) {
    const ok = !!token && (await consumeVerifiedToken(mobile, token));
    return { ok, verified: ok };
  }
  return { ok: true, verified: false };
}

async function deliver(mobile: string, code: string) {
  if (demoMode()) return;
  // MSG91 OTP API (DLT-registered template). Configure MSG91_AUTH_KEY and MSG91_TEMPLATE_ID.
  const res = await fetch("https://control.msg91.com/api/v5/otp", {
    method: "POST",
    headers: { "Content-Type": "application/json", authkey: process.env.MSG91_AUTH_KEY! },
    body: JSON.stringify({ template_id: process.env.MSG91_TEMPLATE_ID, mobile: `91${mobile}`, otp: code }),
  });
  if (!res.ok) throw new Error("sms_failed");
}

export async function sendOtp(mobile: string): Promise<{ ok: true; demoCode?: string } | { ok: false; error: "rate" | "generic" }> {
  const t = Date.now();
  const recent = (sendLog.get(mobile) || []).filter((x) => t - x < WINDOW_MS);
  if (recent.length >= MAX_SENDS_PER_WINDOW) return { ok: false, error: "rate" };
  recent.push(t);
  sendLog.set(mobile, recent);

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  await tx((db) => {
    db.otps = db.otps.filter((o) => o.mobile !== mobile && o.expiresAt > t);
    db.otps.push({ mobile, hash: hash(mobile, code), expiresAt: t + TTL_MS, attempts: 0 });
  });
  try {
    await deliver(mobile, code);
  } catch {
    return { ok: false, error: "generic" };
  }
  return demoMode() ? { ok: true, demoCode: code } : { ok: true };
}

export async function verifyOtp(mobile: string, code: string): Promise<string | null> {
  return tx((db) => {
    const o = db.otps.find((x) => x.mobile === mobile);
    if (!o || o.expiresAt < Date.now() || o.attempts >= MAX_ATTEMPTS) return null;
    o.attempts += 1;
    const ok = crypto.timingSafeEqual(Buffer.from(o.hash), Buffer.from(hash(mobile, code)));
    if (!ok) return null;
    o.verifiedToken = crypto.randomBytes(24).toString("hex");
    o.expiresAt = Date.now() + 30 * 60 * 1000;
    return o.verifiedToken;
  });
}

/** Checks the proof-of-verification token, and consumes it. */
export async function consumeVerifiedToken(mobile: string, token: string): Promise<boolean> {
  return tx((db) => {
    const o = db.otps.find((x) => x.mobile === mobile);
    if (!o || !o.verifiedToken || o.expiresAt < Date.now()) return false;
    const a = Buffer.from(o.verifiedToken);
    const b = Buffer.from(token);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    db.otps = db.otps.filter((x) => x !== o);
    return true;
  });
}
