import { audit, read, tx, type AdminUser, type DB } from "../db";
import { placeKey, tidyName } from "@/lib/social";

/* What the pages of the community wings share. */

/** Constituencies the party already knows, so that the same one is not written in two ways. */
export function constituencies(db: DB, cases: { state: string; district: string; constituency?: string }[]) {
  const names = new Map<string, { district: string; name: string }>();
  const add = (state: string, district?: string, name?: string) => {
    const key = district && name ? placeKey(state, district, name) : "";
    if (key && !names.has(key)) names.set(key, { district: district!, name: tidyName(name!) });
  };
  db.units.forEach((x) => x.type === "constituency" && add(x.state, x.district, x.name));
  db.admins.forEach((a) => add(a.scopeState ?? "", a.scopeDistrict, a.scopeConstituency));
  cases.forEach((c) => add(c.state, c.district, c.constituency));
  return [...names.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Opening a record is written in the audit log, once in ten minutes for each person. */
export async function noteOpening(u: AdminUser, action: string, caseNo: string) {
  const since = new Date(Date.now() - 10 * 60e3).toISOString();
  const seen = await read((db) => db.audit.slice(0, 200).some((a) => a.at > since && a.actor === u.email && a.action === action && a.target === caseNo));
  if (!seen) await tx((db) => audit(db, { actor: u.email, action, target: caseNo }));
}
