import { can, requireAdmin } from "../auth";
import { audit, newId, now, tx, type AdminUser } from "../db";
import { addRecord, listElections, socialOn, updateRecord } from "../social";
import { heldBy, hourAndDay, votingEnds } from "@/lib/social-local";
import type { Desk, SocialPost } from "@/lib/social";
import { numbersId, type SocialNumbers } from "@/lib/social-more";

/* What the Social Media Wing's actions share. Kept apart from them, because every function in an action file can be called from the browser. */

export type SocialResult = { ok: true; id?: string; note?: string; savedAt?: string } | { error: string };

export const s = (fd: FormData, k: string, max: number) => String(fd.get(k) || "").replaceAll("\0", "").trim().slice(0, max);
export const isDay = (d: string) => /^20\d\d-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
export const NO = "Your login cannot do this.";
export async function me(): Promise<AdminUser | null> {
  const u = await requireAdmin();
  return can.social(u) && (await socialOn()) ? u : null;
}
export const log = (u: AdminUser, action: string, target: string) => tx((db) => audit(db, { actor: u.email, action: `social.${action}`, target }));
export const nextNo = () => tx((db) => `SM-${String((db.counters.social = (db.counters.social ?? 0) + 1)).padStart(5, "0")}`);
export const newPost = (u: AdminUser, postNo: string, from: Desk, p: Pick<SocialPost, "title" | "day" | "time" | "platforms">): SocialPost => ({
  ...p, id: newId(), postNo, from, words: {}, pictures: [], toStates: from === "main" ? ["AP", "TG"] : [], toPlaces: true, toLocals: true, status: "idea",
  log: [{ at: now(), by: u.name, text: "Planned." }], createdAt: now(), createdBy: u.name, updatedAt: now(),
});

/** A number as people type it, with or without commas. Undefined when empty, null when it is not a number. */
export const readCount = (t: string) => (!t ? undefined : /^[\d,\s]+$/.test(t) && Number(t.replace(/\D/g, "")) < 1e10 ? Number(t.replace(/\D/g, "")) : null);
export async function changeNumbers(place: string, week: string, change: (n: SocialNumbers) => void) {
  const id = numbersId(place, week);
  await addRecord("numbers", { id, place, week, accounts: {} });
  return updateRecord("numbers", id, change);
}


/** Lines that only differ in spaces, capitals or signs count as the same. */
export const sameLine = (t: string) => t.toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, " ").trim();
export const MIN_LINE = 5;
/** Why a place may not post now: the last 48 hours before voting ends. */
export async function holdError(place: string): Promise<string | null> {
  const e = heldBy(await listElections(), place);
  return e ? `Nothing is posted before voting ends in ${e.name}, ${hourAndDay(votingEnds(e))}. If you posted this earlier, add the link after that.` : null;
}
