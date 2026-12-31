import crypto from "node:crypto";
import { cookies } from "./http";
import { sign } from "./auth";
import { read, type Member } from "./db";

/*
 * A member learning on the Courses page. Members have no password: the membership number and mobile together open the
 * page, as on /my-work. The browser then keeps a signed cookie for a week, which the page itself cannot read.
 */

const COOKIE = "pvp_learner";
const TTL_S = 7 * 24 * 60 * 60;

export async function startLearning(memberId: string) {
  const payload = Buffer.from(JSON.stringify({ m: memberId, exp: Math.floor(Date.now() / 1000) + TTL_S })).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(`learner:${payload}`)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && !process.env.PVP_INSECURE_COOKIES,
    sameSite: "strict",
    path: "/api",
    maxAge: TTL_S,
  });
}

export async function stopLearning() {
  (await cookies()).delete({ name: COOKIE, path: "/api" });
}

/** Whose cookie it is. Cheap: does not look the member up, so use it only while a lesson plays. */
export async function learnerId(): Promise<string | null> {
  const [payload, sig] = ((await cookies()).get(COOKIE)?.value || "").split(".");
  if (!payload || !sig) return null;
  const expected = sign(`learner:${payload}`);
  if (expected.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
  const { m, exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { m: string; exp: number };
  return exp < Date.now() / 1000 ? null : m;
}

/** The member who is learning, if they are still a member. */
export async function currentLearner(): Promise<Member | null> {
  const id = await learnerId();
  return id ? read((db) => db.members.find((x) => x.id === id && x.status !== "rejected") ?? null) : null;
}
