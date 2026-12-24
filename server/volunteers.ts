import en from "@/content/en";
import { states, type StateCode } from "@/lib/places";
import { newId, type AppSubmission, type DB, type Member, type VolunteerApplication } from "./db";

/* Volunteer applications: a copy of what each volunteer sent, for the PDF kept in the control room. */

const pick = (list: Record<string, string>, key?: string) => (key ? list[key] || key : "");

type Sent = Pick<Member, "name" | "mobile" | "dob" | "gender" | "state" | "district" | "constituency" | "village" | "epic" | "skills" | "hours" | "occupation" | "email" | "referredBy"> & { updates: boolean };

function answersOf(v: Sent, memberNo?: string): AppSubmission["answers"] {
  const f = en.forms;
  const a = (fieldId: string, label: string, value: string | string[] | undefined, type: AppSubmission["answers"][number]["type"] = "text") => ({ fieldId, label, type, value: value || "" });
  return [
    a("name", f.fullName, v.name),
    ...(memberNo ? [a("memberNo", en.join.memberNo, memberNo)] : []),
    a("mobile", f.mobile, `+91 ${v.mobile}`, "phone"),
    a("email", f.email, v.email, "email"),
    a("dob", f.dob, v.dob, "date"),
    a("gender", f.gender, pick(f.genders, v.gender)),
    a("state", f.state, states[v.state as StateCode]?.en ?? v.state),
    a("district", f.district, v.district),
    a("constituency", f.constituency, v.constituency),
    a("village", f.village, v.village),
    a("epic", f.epic, v.epic),
    a("occupation", f.occupation, v.occupation),
    a("skills", f.skills, (v.skills || []).map((s) => pick(f.skillList, s)), "checkboxes"),
    a("hours", f.hours, pick(f.hoursList, v.hours)),
    a("ref", f.referral, v.referredBy),
    a("updates", "Agreed to updates on WhatsApp and SMS", v.updates ? "Yes" : "No"),
  ];
}

/** Keeps one volunteer application. The member number is printed only when it was given out with this application. */
export function addVolunteerApp(db: DB, sent: Sent, member: Member, at: string, showMemberNo: boolean): VolunteerApplication {
  db.counters.volunteer = (db.counters.volunteer || 0) + 1;
  const app: VolunteerApplication = {
    id: newId(),
    formId: "volunteer",
    refNo: `VOL-${String(db.counters.volunteer).padStart(5, "0")}`,
    formTitle: "Volunteer",
    answers: answersOf(sent, showMemberNo ? member.memberNo : undefined),
    memberId: member.id,
    state: sent.state,
    district: sent.district,
    skills: sent.skills,
    hours: sent.hours,
    declaration: en.forms.consentMember,
    consentAt: at,
    source: "online",
    status: "new",
    notes: [],
    createdAt: at,
    updatedAt: at,
  };
  db.volunteerApps.push(app);
  return app;
}

/** Volunteers who signed up before applications were kept, oldest first. */
export function withoutApp(db: DB): Member[] {
  const have = new Set(db.volunteerApps.map((a) => a.memberId));
  return db.members.filter((m) => m.kind.includes("volunteer") && !have.has(m.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Makes the missing applications from the member records, so earlier volunteers have a PDF too. */
export function fillVolunteerApps(db: DB) {
  for (const m of withoutApp(db)) {
    // Someone who was a member first became a volunteer later; the audit log has that date.
    const later = m.kind[0] === "volunteer" ? undefined : db.audit.find((x) => x.action === "volunteer.update" && x.target === m.memberNo)?.at;
    addVolunteerApp(db, { ...m, updates: !!m.consent.updates }, m, later || m.createdAt, true);
  }
}
