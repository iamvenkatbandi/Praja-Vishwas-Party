import { z } from "zod";
import type { AdminUser } from "./db";
import { daysTo, fromLocalIST } from "@/lib/legal";
import { isValidDistrict } from "@/lib/places";
import { tidyName } from "@/lib/social";
import { PRIVATE_NUMBER, hasPrivateNumber, type WingPlace } from "@/lib/wing-work";

/* Reading the forms of the community wings: words, places and dates. */

/** no = the number of a record that was saved in another wing. */
export type WingResult = { ok: true; id?: string; no?: string } | { error: string };
export const NO = "You cannot do this here.";
export const OUTSIDE = "This place is outside your area.";

export const s = (fd: FormData, k: string, max: number) => String(fd.get(k) || "").replaceAll("\0", "").trim().slice(0, max);
export const isDay = (d: string) => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d));
export const keys = <T extends object>(o: T) => Object.keys(o) as [Extract<keyof T, string>, ...Extract<keyof T, string>[]];
/** Whether any of these boxes holds an Aadhaar or bank account number. */
export const holdsPrivate = (fd: FormData, ...boxes: string[]) => boxes.some((k) => hasPrivateNumber(s(fd, k, 5000)));

const placeSchema = z
  .object({ state: z.enum(["AP", "TG"], "Choose the state."), district: z.string().min(1, "Choose the district."), constituency: z.string(), mandal: z.string(), village: z.string() })
  .refine((v) => isValidDistrict(v.state, v.district), "Choose the district.");
/** The place in a form. A login that has only one state, district or constituency always gets its own. */
export function placeIn(fd: FormData, u: AdminUser, need: { mandal?: boolean; village?: boolean } = { mandal: true }): { error: string } | WingPlace {
  const d = placeSchema.safeParse({
    state: u.scopeState || s(fd, "state", 5), district: u.scopeDistrict || s(fd, "district", 80), constituency: u.scopeConstituency || tidyName(s(fd, "constituency", 60)),
    mandal: s(fd, "mandal", 80), village: s(fd, "village", 80),
  });
  if (!d.success) return { error: d.error.issues[0].message };
  if (need.mandal && !d.data.mandal) return { error: "Write the mandal." };
  if (need.village && !d.data.village) return { error: "Write the village." };
  if (holdsPrivate(fd, "mandal", "village", "constituency")) return { error: PRIVATE_NUMBER };
  return { ...d.data, constituency: d.data.constituency || undefined, village: d.data.village || undefined };
}

/** A next date: today or later, at most a year away. */
export const nextIn = (fd: FormData, k = "nextDate"): { error: string } | { day?: string } => {
  const day = s(fd, k, 10);
  if (!day) return { day: undefined };
  const far = isDay(day) ? daysTo(day) : -1;
  return far < 0 || far > 366 ? { error: "The next date must be today or later." } : { day };
};
export const pastTime = (fd: FormData, k: string) => {
  const t = fromLocalIST(s(fd, k, 20));
  return t && Date.parse(t) <= Date.now() + 5 * 60e3 && Date.parse(t) > Date.now() - 400 * 864e5 ? t : "";
};
