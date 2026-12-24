import { skillsText } from "@/content/skills";
import en from "@/content/en";
import { states, type StateCode } from "@/lib/places";
import type { AppSubmission, DB, SkillsProfile } from "./db";

/* Skills and experience forms: which one counts for each person, and how one reads as a printed form. */

/** Forms known to be from one person share this; a form nobody has confirmed stands alone. */
const personKey = (p: SkillsProfile) => p.memberId || (p.mobileVerified ? p.mobile : p.id);

/** The newest form of each person, newest first. Earlier forms are kept, but no longer counted. */
export function currentProfiles(db: DB): SkillsProfile[] {
  const seen = new Set<string>();
  return [...db.skillsProfiles]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((p) => {
      const key = personKey(p);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** The short version for the member page. */
export function profileOfMember(db: DB, memberId: string, allowed: (p: SkillsProfile) => boolean) {
  const p = currentProfiles(db).find((x) => x.memberId === memberId);
  if (!p || !allowed(p)) return undefined;
  return { id: p.id, refNo: p.refNo, skills: p.skills, otherSkills: p.otherSkills, years: p.years, createdAt: p.createdAt };
}

/** The form with its questions and answers in English, for the page and the PDF. */
export function asSubmission(p: SkillsProfile, mobile: string): AppSubmission {
  const t = skillsText.en;
  const f = en.forms;
  const word = (list: Record<string, string>, key?: string) => (key ? list[key] || key : "");
  const words = (list: Record<string, string>, keys: string[]) => keys.map((k) => word(list, k));
  const a = (fieldId: string, label: string, value: string | string[] | undefined, type: AppSubmission["answers"][number]["type"] = "text") => ({ fieldId, label, type, value: value || "" });
  return {
    id: p.id,
    formId: "skills",
    refNo: p.refNo,
    formTitle: "Skills and experience",
    skillsForm: true,
    answers: [
      a("name", f.fullName, p.name),
      a("group", "Filled in as", word(t.groups, p.group)),
      a("memberNo", t.memberNo, p.typedMemberNo),
      a("mobile", f.mobile, `+91 ${mobile}`, "phone"),
      a("email", f.email, p.email, "email"),
      a("age", t.age, word(t.ages, p.age)),
      a("state", f.state, states[p.state as StateCode]?.en ?? p.state),
      a("district", f.district, p.district),
      a("constituency", f.constituency, p.constituency),
      a("mandal", t.mandal, p.mandal),
      a("village", f.village, p.village),
      a("position", "Present position in the party", p.position),
      a("education", t.education, word(t.educations, p.education)),
      a("occupation", t.occupation, p.occupation),
      a("languages", "Languages", words(t.languageList, p.languages), "checkboxes"),
      a("skills", "Skills", words(t.skillList, p.skills), "checkboxes"),
      a("otherSkills", "Other skills", p.otherSkills),
      a("interests", "Interested in", words(t.interestList, p.interests), "checkboxes"),
      a("years", t.years, word(t.yearsList, p.years)),
      a("areas", "Has worked in", words(t.areaList, p.areas), "checkboxes"),
      a("details", "Experience", p.details, "textarea"),
      a("abilities", "Ready to", words(t.abilityList, p.abilities), "checkboxes"),
      a("hours", "Hours a week", word(f.hoursList, p.hours)),
      a("updates", "Agreed to updates on WhatsApp and SMS", p.updates ? "Yes" : "No"),
    ],
    declaration: t.consent,
    consentAt: p.consentAt,
    source: "online",
    status: p.status,
    notes: [],
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
