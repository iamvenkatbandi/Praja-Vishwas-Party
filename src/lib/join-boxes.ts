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
