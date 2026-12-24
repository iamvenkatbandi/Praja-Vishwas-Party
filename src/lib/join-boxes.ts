/*
 * Boxes on the Join and Volunteer forms that the Founder can switch between Required and Optional in the control
 * room (Application forms). Required unless switched off. Name, mobile, date of birth, state, district and the
 * membership consent are always required: a member cannot be registered or placed in an area without them.
 */
export const joinBoxes = {
  constituency: "Assembly constituency",
  village: "Village, town or ward",
  epic: "Voter ID (EPIC) number",
  photo: "Photo",
  gender: "Gender",
  email: "Email",
  hours: "Hours each week",
  occupation: "Occupation",
  skills: "Skills (at least one)",
} as const;

export type JoinBox = keyof typeof joinBoxes;

/** Only the Volunteer form has these. */
export const volunteerBoxes: JoinBox[] = ["hours", "occupation", "skills"];
export const isJoinBox = (s: string): s is JoinBox => Object.hasOwn(joinBoxes, s);

/** Every box the Founder can move, in the order they come unless changed. The consents always come last. */
export const joinFields = {
  name: "Full name",
  mobile: "Mobile number",
  dob: "Date of birth",
  hours: joinBoxes.hours,
  place: "State and district",
  constituency: joinBoxes.constituency,
  village: joinBoxes.village,
  epic: joinBoxes.epic,
  photo: joinBoxes.photo,
  gender: joinBoxes.gender,
  occupation: joinBoxes.occupation,
  skills: joinBoxes.skills,
  email: joinBoxes.email,
  ref: "Referral code",
} as const;

export type JoinField = keyof typeof joinFields;
export const defaultJoinOrder = Object.keys(joinFields) as JoinField[];

/** The saved order, without unknown names; a box missing from it comes at the end. */
export function joinOrder(saved: string[] = []): JoinField[] {
  const known = [...new Set(saved)].filter((s): s is JoinField => Object.hasOwn(joinFields, s));
  return known.length ? [...known, ...defaultJoinOrder.filter((k) => !known.includes(k))] : defaultJoinOrder;
}
