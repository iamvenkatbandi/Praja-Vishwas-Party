import { fetchView } from "@/lib/api";
import { getDict } from "@/lib/dict";
import type { Locale } from "@/lib/locales";
import { states } from "@/lib/places";
import { skillsText } from "@/content/skills";
import type { FormField, FormFieldType, LetterheadDetails } from "@/lib/types";
import { renderBlankForm } from "./application";
import { canvasesToPdf } from "./pdf";
import { download, fileSafe } from "./canvas";
import { A4 } from "./letterhead";

/* The skills and experience form on paper: the same questions as /skills, in the same order. */

function questions(lang: Locale): FormField[] {
  const s = skillsText[lang];
  const f = getDict(lang).forms;
  const q = (id: string, label: string, type: FormFieldType, required = false, list?: Record<string, string>): FormField => ({ id, label, type, required, options: list && Object.values(list) });
  return [
    q("group", s.group, "radio", true, s.groups),
    q("name", f.fullName, "text", true),
    q("mobile", f.mobile, "phone", true),
    q("typedMemberNo", s.memberNo, "text"),
    q("age", s.age, "radio", true, s.ages),
    q("email", f.email, "email"),
    q("state", f.state, "radio", true, Object.fromEntries(Object.entries(states).map(([k, v]) => [k, v[lang]]))),
    q("district", f.district, "text", true),
    q("constituency", f.constituency, "text"),
    q("mandal", s.mandal, "text"),
    q("village", f.village, "text"),
    q("position", s.position, "text"),
    q("education", s.education, "radio", false, s.educations),
    q("occupation", s.occupation, "text"),
    q("languages", s.languages, "checkboxes", false, s.languageList),
    q("skills", s.skills, "checkboxes", true, s.skillList),
    q("otherSkills", s.otherSkills, "text"),
    q("interests", s.interests, "checkboxes", false, s.interestList),
    q("years", s.years, "radio", true, s.yearsList),
    q("areas", s.areas, "checkboxes", false, s.areaList),
    q("details", s.details, "textarea"),
    q("abilities", s.abilities, "checkboxes", false, s.abilityList),
    q("hours", s.hours, "radio", true, f.hoursList),
    q("updates", s.paper.updates, "checkboxes", false, { yes: f.consentUpdates }),
  ];
}

export async function downloadBlankSkillsForm(lang: Locale) {
  const s = skillsText[lang];
  const p = s.paper;
  const details = (await fetchView("site.skillsPaper", {})) as LetterheadDetails;
  const form = { title: p.formTitle, description: s.avoid, fields: questions(lang) };
  const pages = await renderBlankForm(form, details, 1, { ...p, declaration: s.consent, officeUse: false });
  download(await canvasesToPdf(pages, A4.mmW, A4.mmH, skillsText.en.paper.formTitle), `${fileSafe(skillsText.en.paper.formTitle)} ${lang === "te" ? "Telugu" : "English"}.pdf`);
}
