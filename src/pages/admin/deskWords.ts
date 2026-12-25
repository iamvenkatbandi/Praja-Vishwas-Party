import type { ResearchStatus, ScriptStatus } from "@/lib/types";

/** Names and badge colours of the statuses on the Research and Script writing pages. */
export const researchStatus: Record<ResearchStatus, { label: string; badge: string }> = {
  asked: { label: "Asked for", badge: "new" },
  working: { label: "In progress", badge: "closed" },
  review: { label: "Waiting for approval", badge: "pending" },
  ready: { label: "Ready to use", badge: "verified" },
};
export const scriptStatus: Record<ScriptStatus, { label: string; badge: string }> = {
  draft: { label: "Draft", badge: "closed" },
  ready: { label: "Waiting for approval", badge: "pending" },
  approved: { label: "Approved", badge: "verified" },
};

/** A stored day (YYYY-MM-DD) as people read it. */
export const fmtDay = (iso: string) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
export const NOT_SAVED = "It could not be saved. Your text is still here: check the internet connection and try again.";
