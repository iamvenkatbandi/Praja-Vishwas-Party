import { can, inScope, mask } from "./auth";
import type { AdminUser, DB, Member } from "./db";
import { allClear, needsTelling, reasonText, stepStates } from "@/lib/verification";
import { ageOn } from "@/lib/validation";

/* Works out where a member stands in the verification process. */

const personKey = (m: Member) => (m.dob ? `${m.name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "")}|${m.dob}` : "");

/** Finds other records with the same voter ID, or the same name and date of birth. */
export function duplicateFinder(members: Member[]) {
  const index = new Map<string, Member[]>();
  const keys = (m: Member) => [m.epic && `e:${m.epic}`, personKey(m) && `p:${personKey(m)}`].filter(Boolean) as string[];
  for (const m of members) for (const k of keys(m)) index.set(k, [...(index.get(k) || []), m]);
  return (m: Member) => {
    const same = [...new Set(keys(m).flatMap((k) => index.get(k) || []))].filter((x) => x.id !== m.id);
    const cleared = new Set(m.checks?.duplicate?.cleared);
    return { same, open: same.filter((x) => !cleared.has(x.id)) };
  };
}

/** Everything the review panel shows about one member, for the person looking. */
export function reviewer(u: AdminUser, db: DB) {
  const find = duplicateFinder(db.members);
  const required = !!db.settings?.voterIdRequired;
  return (m: Member) => {
    const { same, open } = find(m);
    const steps = stepStates(m, open.length, required);
    const contact = can.fullContact(u);
    return {
      id: m.id, name: m.name, memberNo: m.memberNo, status: m.status, language: m.language,
      mobile: mask(m.mobile, u), mobileVerified: m.mobileVerified,
      dob: m.dob, age: m.dob ? ageOn(m.dob) : undefined, epic: m.epic,
      place: [m.village, m.constituency, m.district, m.state].filter(Boolean).join(", "),
      steps, clear: allClear(steps), checks: m.checks || {}, voterIdRequired: required,
      // Only names people of the viewer's own area.
      duplicates: same.map((x) => ({ id: inScope(u, x) ? x.id : undefined, name: inScope(u, x) ? x.name : undefined, memberNo: x.memberNo, status: x.status, sameEpic: !!m.epic && x.epic === m.epic })),
      canContact: contact,
      photo: m.photo, photoNew: m.photoNew,
      reason: m.status === "needs_info" || m.status === "rejected" ? reasonText(m) : "",
      statusReasons: m.statusReasons, statusAsk: m.statusAsk,
      decidedBy: m.verifiedBy, decidedAt: m.verifiedAt,
      toldAt: m.toldAt, toldBy: m.toldBy, untold: needsTelling(m),
      log: m.verifyLog || [],
    };
  };
}
export type Review = ReturnType<ReturnType<typeof reviewer>>;
