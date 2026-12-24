import type { Member } from "./db";

/* Who brought in whom. A member's `referredBy` holds the referral code of the member who invited them. */

/** The member a code belongs to. Codes of rejected members no longer count. */
export function memberByCode(members: Member[], raw?: string) {
  const code = (raw || "").trim().toUpperCase();
  if (!code) return undefined;
  return members.find((m) => m.referralCode === code && m.status !== "rejected");
}

/** Every member by their code, for finding who referred someone. */
export const byCode = (members: Member[]) => new Map(members.map((m) => [m.referralCode, m]));

/** People who joined through this member's link. Rejected sign-ups are left out, so fake ones don't add up. */
export const broughtInBy = (members: Member[], m: Member) => members.filter((x) => x.referredBy === m.referralCode && x.id !== m.id && x.status !== "rejected");
