import type { Bilingual } from "@/lib/types";

/*
 * Words of the Research and Script writing pages in the control room.
 * The keys are what is stored, so keep a key once it is in use; the words can change freely.
 * The Telugu is a draft by Claude: a native speaker should check it.
 */

export const researchAreas = {
  farmers: "Farmers and irrigation",
  jobs: "Jobs and industry",
  education: "Education",
  health: "Health",
  women: "Women and children",
  welfare: "Welfare schemes",
  roads: "Roads, power and water",
  budget: "Budget and government spending",
  safety: "Law, order and corruption",
  local: "Local problems of an area",
  politics: "Elections and other parties",
  other: "Other",
} as const;
export type ResearchArea = keyof typeof researchAreas;
export const areaKeys = Object.keys(researchAreas) as [ResearchArea, ...ResearchArea[]];

export const findingKinds = {
  number: "Number",
  fact: "Fact",
  quote: "Quote or promise",
  story: "People's example",
  proposal: "What we propose",
} as const;
export type FindingKind = keyof typeof findingKinds;
export const findingKeys = Object.keys(findingKinds) as [FindingKind, ...FindingKind[]];

export const occasions = {
  press: { en: "Press meet", te: "పత్రికా సమావేశం" },
  speech: { en: "Public speech", te: "బహిరంగ ప్రసంగం" },
  meeting: { en: "Party meeting", te: "పార్టీ సమావేశం" },
  debate: { en: "TV debate", te: "టీవీ చర్చ" },
  interview: { en: "Interview", te: "ఇంటర్వ్యూ" },
  statement: { en: "Short statement", te: "ప్రకటన" },
  video: { en: "Video message", te: "వీడియో సందేశం" },
  other: { en: "Other", te: "ఇతర" },
} as const satisfies Record<string, Bilingual>;
export type OccasionKey = keyof typeof occasions;
export const occasionKeys = Object.keys(occasions) as [OccasionKey, ...OccasionKey[]];

export const speakerKinds = { leader: "Founder or President", spokesperson: "Spokesperson", other: "Another speaker" } as const;
export type SpeakerKind = keyof typeof speakerKinds;
export const speakerKeys = Object.keys(speakerKinds) as [SpeakerKind, ...SpeakerKind[]];

export type ScriptLang = "te" | "en" | "both";
