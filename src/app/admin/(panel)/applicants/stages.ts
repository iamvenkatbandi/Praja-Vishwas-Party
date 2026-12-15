import en from "@/content/en";

export const stageCols = [
  ["applied", "Applied"],
  ["eligibility", "Eligibility check"],
  ["panel", "Panel scoring"],
  ["interview", "Interview"],
  ["background", "Background check"],
  ["approval", "Founder approval"],
  ["onboarded", "Onboarded"],
] as const;

export const roleTitle = (slug: string) => en.roles.find((r) => r.slug === slug)?.title ?? slug;

