import type { CheckStep, Member } from "./types";

/* The verification process, shared by the server (which enforces it) and the control room (which shows it). */

export const checkSteps: { key: CheckStep; title: string; how: string; pass: string; fail: string }[] = [
  { key: "mobile", title: "Mobile number", how: "Call or WhatsApp the number and make sure this person answers.", pass: "Confirmed", fail: "Wrong or no answer" },
  { key: "details", title: "Name, age and area", how: "Ask for their full name, date of birth and village, and compare with what is written here.", pass: "All correct", fail: "Something is wrong" },
  { key: "voterId", title: "Voter ID", how: "Search the number on the ECI electoral search. The name and age must match.", pass: "Found and matches", fail: "Not found or different" },
  { key: "duplicate", title: "Not registered twice", how: "Another record has the same voter ID, or the same name and date of birth.", pass: "Different person", fail: "Same person" },
];

/** none = nothing to check (no voter ID given, and the founder does not require one). */
export type StepState = "open" | "passed" | "failed" | "none";

export function stepStates(m: Pick<Member, "mobileVerified" | "checks" | "epic">, openDuplicates: number, voterIdRequired: boolean): Record<CheckStep, StepState> {
  const c = m.checks || {};
  return {
    mobile: c.mobile?.result === "failed" ? "failed" : m.mobileVerified ? "passed" : "open",
    details: c.details?.result || "open",
    voterId: m.epic ? c.voterId?.result || "open" : voterIdRequired ? "open" : "none",
    duplicate: c.duplicate?.result === "failed" ? "failed" : openDuplicates ? "open" : "passed",
  };
}

export const allClear = (s: Record<CheckStep, StepState>) => Object.values(s).every((x) => x === "passed" || x === "none");

type Reason = { label: string; en: string; te: string };

/** What the team can ask a member for. `en` and `te` go into the message. */
export const askReasons: Record<string, Reason> = {
  voter_id: { label: "Correct voter ID number", en: "your voter ID (EPIC) number, as printed on the card", te: "మీ ఓటరు ఐడీ (EPIC) నంబర్, కార్డుపై ఉన్నట్లుగా" },
  name: { label: "Full name", en: "your full name, as on your voter ID", te: "ఓటరు ఐడీలో ఉన్నట్లుగా మీ పూర్తి పేరు" },
  dob: { label: "Date of birth", en: "your correct date of birth", te: "మీ సరైన పుట్టిన తేదీ" },
  area: { label: "District and village", en: "your district, mandal and village", te: "మీ జిల్లా, మండలం, గ్రామం" },
  call: { label: "A good time to call", en: "a good time for us to call you", te: "మేము మీకు ఫోన్ చేయడానికి వీలైన సమయం" },
  joined_before: { label: "Whether they joined before", en: "whether you have already joined with another number", te: "మీరు ఇంతకుముందే వేరే నంబర్‌తో చేరారా అనేది" },
  other: { label: "Something else", en: "", te: "" },
};

export const rejectReasons: Record<string, Reason> = {
  duplicate: { label: "Already registered", en: "you are already registered with us", te: "మీరు ఇప్పటికే మా వద్ద నమోదై ఉన్నారు" },
  not_on_roll: { label: "Voter ID does not match", en: "the voter ID details did not match the electoral roll", te: "ఓటరు ఐడీ వివరాలు ఓటర్ల జాబితాతో సరిపోలలేదు" },
  unreachable: { label: "Wrong number or never answers", en: "we could not reach you to confirm your details", te: "వివరాలు నిర్ధారించడానికి మిమ్మల్ని సంప్రదించలేకపోయాం" },
  false_details: { label: "Details are not true", en: "the details could not be confirmed", te: "వివరాలను నిర్ధారించలేకపోయాం" },
  own_request: { label: "The person asked to leave", en: "you asked us to", te: "మీరు కోరినందున" },
  other: { label: "Other (write a note)", en: "", te: "" },
};

const labelsOf = (list: Record<string, Reason>, keys: string[] = []) => keys.map((k) => list[k]?.label || k).join(", ");
export const reasonText = (m: Pick<Member, "status" | "statusReasons" | "statusAsk" | "statusNote">) =>
  [labelsOf(m.status === "rejected" ? rejectReasons : askReasons, m.statusReasons), m.statusAsk, m.statusNote].filter(Boolean).join(". ");

/** Decided or asked through this process, and the member has not been told yet. */
export const needsTelling = (m: Pick<Member, "status" | "verifyLog" | "toldAt">) => m.status !== "pending" && !!m.verifyLog?.length && !m.toldAt;

/** The WhatsApp message about the member's present status, in the language they chose. */
export function statusMessage(m: Pick<Member, "name" | "memberNo" | "language" | "status" | "statusReasons" | "statusAsk">, site: string): string {
  const te = m.language === "te";
  const pick = (list: Record<string, Reason>) => (m.statusReasons || []).map((k) => list[k]?.[te ? "te" : "en"]).filter(Boolean) as string[];
  if (m.status === "verified")
    return te
      ? `నమస్కారం ${m.name} గారు, ప్రజా విశ్వాస్ పార్టీలో మీ సభ్యత్వం ధృవీకరించబడింది. మీ సభ్యత్వ నంబర్ ${m.memberNo}. ఇక్కడ చూడవచ్చు: ${site}/te/verify/${m.memberNo}`
      : `Namaste ${m.name}, your Praja Vishwas Party membership is now verified. Your membership number is ${m.memberNo}. You can check it here: ${site}/en/verify/${m.memberNo}`;
  if (m.status === "needs_info") {
    const items = [...pick(askReasons), ...(m.statusAsk ? [m.statusAsk] : [])].map((x) => `• ${x}`).join("\n");
    return te
      ? `నమస్కారం ${m.name} గారు, ప్రజా విశ్వాస్ పార్టీలో మీ సభ్యత్వాన్ని (${m.memberNo}) ధృవీకరించడానికి మాకు ఇవి కావాలి:\n${items}\nదయచేసి ఈ సందేశానికి జవాబు ఇవ్వండి. మేము ఎప్పుడూ ఆధార్, OTP లేదా డబ్బు అడగం.`
      : `Namaste ${m.name}, to verify your Praja Vishwas Party membership (${m.memberNo}) we need:\n${items}\nPlease reply to this message. We never ask for Aadhaar, an OTP or money.`;
  }
  const why = pick(rejectReasons)[0];
  return te
    ? `నమస్కారం ${m.name} గారు, ప్రజా విశ్వాస్ పార్టీలో మీ సభ్యత్వ నమోదును (${m.memberNo}) మూసివేశాం${why ? `: ${why}` : ""}. ఇది పొరపాటు అని మీరు భావిస్తే, దయచేసి ఈ సందేశానికి జవాబు ఇవ్వండి.`
    : `Namaste ${m.name}, we have closed your Praja Vishwas Party membership registration (${m.memberNo})${why ? ` because ${why}` : ""}. If you think this is a mistake, please reply to this message.`;
}
