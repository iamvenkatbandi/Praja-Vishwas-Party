import type { Bilingual } from "@/lib/types";
import type { OccasionKey, SpeakerKind } from "./scripts";
import data from "./script-templates.json";

/*
 * Script templates of the Script writing page. All their words are in script-templates.json:
 * to change a template, change or replace that file. The repository can be read by anyone, so prepared answers do not belong in it. A new template also needs its occasion below.
 */

const occasionOf: Record<string, OccasionKey> = {
  "press-meet": "press", "spokes-press-meet": "press",
  "public-speech": "speech", "party-launch": "speech",
  "workers-meeting": "meeting", "welcome-leaders": "meeting", "village-meeting": "meeting",
  interview: "interview", "video-message": "video", "tv-debate": "debate",
  crisis: "statement", condolence: "statement", greeting: "statement", "election-result": "statement",
  "press-statement": "statement", bytes: "statement", corrections: "statement",
};

export interface TemplateSection {
  heading: Bilingual;
  hint: string; // advice to the writer, never printed
  minutes: number; // 0 when there is no fixed time
  start: Bilingual; // words to start from, with the blanks in [square brackets]
}
export interface ScriptTemplate {
  key: string;
  name: string;
  about: string;
  speakerKind: SpeakerKind;
  occasion: OccasionKey;
  sections: TemplateSection[];
}

export const templates: ScriptTemplate[] = [
  ...data.templates.map((t) => ({
    key: t.id,
    name: t.name_en,
    about: t.note,
    speakerKind: t.speaker as SpeakerKind,
    occasion: occasionOf[t.id] ?? "other",
    sections: t.sections.map((s) => ({
      heading: { te: s.heading_te, en: s.heading_en },
      hint: s.optional ? `Leave this part out if it does not fit. ${s.instruction}` : s.instruction,
      minutes: s.minutes ?? 0,
      start: { te: s.starter_te, en: s.starter_en },
    })),
  })),
  {
    key: "blank", name: "Empty script", about: "One empty part. Add your own.", speakerKind: "other", occasion: "other",
    sections: [{ heading: { te: "భాగం 1", en: "Part 1" }, hint: "", minutes: 0, start: { te: "", en: "" } }],
  },
];

/** What the approver makes sure of. */
export const approvalChecks: string[] = data.approval;
