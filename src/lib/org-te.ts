/*
 * Telugu names for Party chart committees and seats, for Telugu letters and letterheads.
 * Drafted by Claude: a native Telugu speaker should check them. A name not listed stays in English.
 */
import type { Committee, CommitteeSeat, LetterHead, OrgUnit, UnitType } from "./types";

/** Committee names by their org-plan.ts key. */
export const committeeTe: Record<string, string> = {
  "gb-presidium": "జనరల్ బాడీ అధ్యక్ష మండలి",
  "gb-credentials": "అర్హతల పరిశీలన కమిటీ",
  "gb-steering": "స్టీరింగ్ కమిటీ",
  "gb-resolutions": "తీర్మానాల కమిటీ",
  "founding-committee": "వ్యవస్థాపక కమిటీ",
  "political-affairs": "రాజకీయ వ్యవహారాల కమిటీ",
  ethics: "నైతికత మరియు క్రమశిక్షణ కమిటీ",
  "internal-election": "అంతర్గత ఎన్నికల ప్రాధికార సంస్థ",
  "party-election-commission": "పార్టీ ఎన్నికల సంఘం",
  "finance-audit": "ఆర్థిక మరియు ఆడిట్ కమిటీ",
  "candidate-screening": "అభ్యర్థుల ఎంపిక పరిశీలన కమిటీ",
  "appeals-tribunal": "అప్పీళ్ల ట్రిబ్యునల్",
  "promise-tracker": "హామీల పర్యవేక్షణ కమిషన్",
  "integrity-officer": "సమగ్రతా అధికారి",
  "central-office": "కేంద్ర కార్యాలయం",
  finance: "ఆర్థిక విభాగం",
  organisation: "సంస్థాగత మరియు సభ్యత్వ విభాగం",
  "election-management": "ఎన్నికల నిర్వహణ విభాగం",
  "it-team": "సోషల్ మీడియా మరియు సాంకేతిక (ఐటీ) బృందం",
  research: "పరిశోధన బృందం",
  training: "శిక్షణ బృందం",
  "leaders-outreach": "నాయకుల ఆహ్వాన బృందం",
  programmes: "కార్యక్రమాలు మరియు సభల నిర్వహణ బృందం",
  "wing-fact-check": "నిజ నిర్ధారణ విభాగం",
  "wing-media": "మీడియా మరియు కమ్యూనికేషన్స్ విభాగం",
  "wing-social": "సోషల్ మీడియా విభాగం",
  "legal-advisers": "న్యాయ విభాగం సలహాదారుల మండలి",
  "legal-election": "ఎన్నికల చట్ట బృందం",
  "legal-court": "కోర్టు కేసుల బృందం",
  "legal-papers": "పత్రాలు మరియు నోటీసుల బృందం",
  "legal-emergency": "అత్యవసర న్యాయ సహాయ బృందం",
  "legal-advice": "న్యాయ సలహా మరియు శిక్షణ బృందం",
  "legal-cyber": "సైబర్ మరియు పరువు నష్టం కేసుల బృందం",
  "legal-zones": "న్యాయ విభాగం జోన్ల అధిపతులు",
  "social-content": "కంటెంట్ మరియు స్క్రిప్ట్ బృందం",
  "social-design": "డిజైన్ బృందం",
  "social-video": "వీడియో మరియు రీల్స్ బృందం",
  "social-channels": "ఛానెళ్లు మరియు ప్రచురణ బృందం",
  "social-replies": "కమ్యూనిటీ మరియు సమాధానాల బృందం",
  "social-listening": "ప్రజాభిప్రాయ పరిశీలన మరియు నివేదికల బృందం",
  "social-network": "జిల్లా వాలంటీర్ల బృందం",
  "wing-it": "ఐటీ విభాగం",
  "wing-legal": "న్యాయ విభాగం",
  "wing-grievance": "ప్రజా సమస్యల విభాగం",
  "wing-youth": "యువజన విభాగం",
  "wing-students": "విద్యార్థి విభాగం",
  "wing-women": "మహిళా విభాగం",
  "wing-farmers": "రైతు విభాగం",
  "wing-workers": "కార్మిక విభాగం",
  "wing-social-justice": "సామాజిక న్యాయ విభాగం",
  "wing-professionals": "వృత్తి నిపుణుల విభాగం",
  "wing-nri": "ప్రవాస తెలుగువారి విభాగం",
  "nri-membership": "ఎన్నారై సభ్యత్వ బృందం",
  "nri-help": "ఎన్నారై సహాయ బృందం",
  "nri-media": "ఎన్నారై మీడియా మరియు కార్యక్రమాల బృందం",
  "nri-money": "ఎన్నారై ఆర్థిక మరియు న్యాయ బృందం",
  "nri-gulf": "ఎన్నారై గల్ఫ్ ప్రాంతం",
  "nri-america": "ఎన్నారై అమెరికా ప్రాంతం",
  "nri-europe": "ఎన్నారై యూరప్ ప్రాంతం",
  "nri-asia": "ఎన్నారై ఆస్ట్రేలియా మరియు ఆసియా ప్రాంతం",
  "nri-africa": "ఎన్నారై ఆఫ్రికా మరియు ఇతర దేశాల ప్రాంతం",
  "wing-seniors": "వయోవృద్ధుల విభాగం",
  "wing-fishermen": "మత్స్యకారుల విభాగం",
  "wing-weavers": "చేనేత మరియు కళాకారుల విభాగం",
  "wing-traders": "వ్యాపారులు మరియు చిన్న పరిశ్రమల విభాగం",
  "wing-ex-servicemen": "మాజీ సైనికుల విభాగం",
  "wing-divyang": "దివ్యాంగుల విభాగం",
  "wing-culture": "సాంస్కృతిక మరియు క్రీడా విభాగం",
};

export const areaCommitteeTe: Record<UnitType, string> = {
  state: "రాష్ట్ర కమిటీ",
  district: "జిల్లా కమిటీ",
  constituency: "నియోజకవర్గ కమిటీ",
  mandal: "మండల కమిటీ",
  village: "గ్రామ కమిటీ",
  booth: "బూత్ కమిటీ",
};

const seatWords: Record<string, string> = {
  "Founder (permanent seat)": "వ్యవస్థాపకులు",
  Founder: "వ్యవస్థాపకులు",
  "State President": "రాష్ట్ర అధ్యక్షులు",
  "District President": "జిల్లా అధ్యక్షులు",
  "Mandal President": "మండల అధ్యక్షులు",
  "Village President": "గ్రామ అధ్యక్షులు",
  "Booth President": "బూత్ అధ్యక్షులు",
  President: "అధ్యక్షులు",
  "Vice-President": "ఉపాధ్యక్షులు",
  "General Secretary": "ప్రధాన కార్యదర్శి",
  "Secretary (General Secretary, ex officio)": "కార్యదర్శి (ప్రధాన కార్యదర్శి, పదవి రీత్యా)",
  Secretary: "కార్యదర్శి",
  Treasurer: "కోశాధికారి",
  "Organisation Secretary": "సంస్థాగత కార్యదర్శి",
  "Media Secretary": "మీడియా కార్యదర్శి",
  "IT and Social Media Secretary": "ఐటీ మరియు సోషల్ మీడియా కార్యదర్శి",
  "Research and Training Secretary": "పరిశోధన మరియు శిక్షణ కార్యదర్శి",
  "Youth Wing President": "యువజన విభాగం అధ్యక్షులు",
  "Women's Wing President": "మహిళా విభాగం అధ్యక్షులు",
  "Farmers' Wing President": "రైతు విభాగం అధ్యక్షులు",
  "Legal Wing President": "న్యాయ విభాగం అధ్యక్షులు",
  "Grievance Wing President": "ప్రజా సమస్యల విభాగం అధ్యక్షులు",
  "Youth Wing": "యువజన విభాగం",
  "Women's Wing": "మహిళా విభాగం",
  "Farmers' Wing": "రైతు విభాగం",
  "Media and Social Media": "మీడియా మరియు సోషల్ మీడియా",
  "Executive member": "కార్యవర్గ సభ్యులు",
  "Constituency In-charge": "నియోజకవర్గ ఇన్‌చార్జి",
  "Booth volunteer": "బూత్ వాలంటీర్",
  Member: "సభ్యులు",
  "Outside citizen": "బయటి పౌర సభ్యులు",
  "Legal member": "న్యాయ సభ్యులు",
  Head: "అధిపతి",
  "Head, Andhra Pradesh": "అధిపతి, ఆంధ్రప్రదేశ్",
  "Head, Telangana": "అధిపతి, తెలంగాణ",
  "Deputy head": "ఉప అధిపతి",
  Chair: "అధ్యక్షులు",
  "Chair (chartered accountant)": "అధ్యక్షులు (చార్టర్డ్ అకౌంటెంట్)",
  "Chair (retired judge or senior lawyer)": "అధ్యక్షులు (విశ్రాంత న్యాయమూర్తి లేదా సీనియర్ న్యాయవాది)",
  Chairperson: "చైర్‌పర్సన్",
  "Deputy Chairperson": "డిప్యూటీ చైర్‌పర్సన్",
  Convenor: "కన్వీనర్",
  "Presiding member": "అధ్యక్షత వహించే సభ్యులు",
  "Chief Election Officer": "ముఖ్య ఎన్నికల అధికారి",
  "Integrity Officer": "సమగ్రతా అధికారి",
  "Legal Fund in-charge": "న్యాయ నిధి ఇన్‌చార్జి",
  Adviser: "సలహాదారు",
  "Election Commission lawyer": "ఎన్నికల సంఘం వ్యవహారాల న్యాయవాది",
  "Nominations lawyer": "నామినేషన్ల న్యాయవాది",
  "Supreme Court lawyer, Delhi": "సుప్రీంకోర్టు న్యాయవాది, ఢిల్లీ",
  "High Court coordinator": "హైకోర్టు సమన్వయకర్త",
  "Registration lawyer": "రిజిస్ట్రేషన్ వ్యవహారాల న్యాయవాది",
  "Notices lawyer": "నోటీసుల న్యాయవాది",
  "Accounts and filing lawyer": "ఖాతాలు మరియు నివేదికల న్యాయవాది",
  "Arrest and bail lawyer": "అరెస్టు మరియు బెయిల్ కేసుల న్యాయవాది",
  "Member safety lawyer": "సభ్యుల రక్షణ న్యాయవాది",
  "Leaders' adviser": "నాయకుల న్యాయ సలహాదారు",
  Trainer: "శిక్షకులు",
  "Cyber crime lawyer": "సైబర్ నేరాల న్యాయవాది",
  "Defamation lawyer": "పరువు నష్టం కేసుల న్యాయవాది",
  "State Legal Head": "రాష్ట్ర న్యాయ విభాగం అధిపతి",
  "Deputy Head": "ఉప అధిపతి",
  "High Court lawyer": "హైకోర్టు న్యాయవాది",
  "Helpline in-charge": "హెల్ప్‌లైన్ ఇన్‌చార్జి",
  "Records in-charge": "రికార్డుల ఇన్‌చార్జి",
  "District Legal Head": "జిల్లా న్యాయ విభాగం అధిపతి",
  "Criminal lawyer": "క్రిమినల్ కేసుల న్యాయవాది",
  "Civil and election lawyer": "సివిల్ మరియు ఎన్నికల కేసుల న్యాయవాది",
  "Emergency in-charge": "అత్యవసర సహాయ ఇన్‌చార్జి",
  "Woman lawyer": "మహిళా న్యాయవాది",
  "Lead lawyer": "ప్రధాన న్యాయవాది",
  "Second lawyer": "రెండవ న్యాయవాది",
  "Reserve lawyer": "రిజర్వ్ న్యాయవాది",
  "Mandal Legal Coordinator": "మండల న్యాయ సమన్వయకర్త",
  "Senior advocate": "సీనియర్ న్యాయవాది",
  Advocate: "న్యాయవాది",
  "Chief Spokesperson": "ముఖ్య అధికార ప్రతినిధి",
  Spokesperson: "అధికార ప్రతినిధి",
  "Spokesperson (legal matters)": "అధికార ప్రతినిధి (న్యాయ అంశాలు)",
  "Spokesperson (policy)": "అధికార ప్రతినిధి (విధానాలు)",
  "Spokesperson (election matters)": "అధికార ప్రతినిధి (ఎన్నికల అంశాలు)",
  "On-screen presenter": "ఆన్-స్క్రీన్ ప్రజెంటర్",
  "On-screen presenter (training videos)": "ఆన్-స్క్రీన్ ప్రజెంటర్ (శిక్షణ వీడియోలు)",
  "Outreach coordinator, Andhra Pradesh": "ఆహ్వాన సమన్వయకర్త, ఆంధ్రప్రదేశ్",
  "Outreach coordinator, Telangana": "ఆహ్వాన సమన్వయకర్త, తెలంగాణ",
  "Background check member": "నేపథ్య పరిశీలన సభ్యులు",
  "Venue and permissions": "వేదిక మరియు అనుమతులు",
  "Stage, sound and screens": "వేదిక, సౌండ్ మరియు స్క్రీన్లు",
  "Volunteers and crowd safety": "వాలంటీర్లు మరియు జన భద్రత",
  "Travel and hospitality": "ప్రయాణం మరియు ఆతిథ్యం",
  "Stage anchor": "వ్యాఖ్యాత",
  "Chief fact-checker": "ముఖ్య నిజ నిర్ధారకులు",
  "Fact-checker": "నిజ నిర్ధారకులు",
  "Spokesperson (fact checks)": "అధికార ప్రతినిధి (నిజ నిర్ధారణ)",
  "Presenters' coordinator": "ప్రజెంటర్ల సమన్వయకర్త",
  "Voice and camera coach": "వాయిస్ మరియు కెమెరా శిక్షకులు",
  "Leaders outreach in-charge": "నాయకుల ఆహ్వాన ఇన్‌చార్జి",
  "Programmes in-charge": "కార్యక్రమాల ఇన్‌చార్జి",
  "Region Head": "ప్రాంత అధిపతి",
  "Country Convener": "దేశ కన్వీనర్",
  "City Coordinator": "నగర సమన్వయకర్త",
  "Membership in-charge": "సభ్యత్వ ఇన్‌చార్జి",
  "Help in-charge": "సహాయ ఇన్‌చార్జి",
  "Media and Events in-charge": "మీడియా మరియు కార్యక్రమాల ఇన్‌చార్జి",
  "Events in-charge": "కార్యక్రమాల ఇన్‌చార్జి",
  "Content planner": "కంటెంట్ ప్రణాళిక బాధ్యులు",
  Lead: "బాధ్యులు",
  Coordinator: "సమన్వయకర్త",
  Writer: "రచయిత",
  Designer: "డిజైనర్",
  "Video maker": "వీడియో రూపకర్త",
  Publisher: "ప్రచురణ బాధ్యులు",
  "Local reporter": "స్థానిక విలేకరి",
  "Village supporter": "గ్రామ మద్దతుదారు",
  "Telugu writer": "తెలుగు రచయిత",
  "English writer": "ఆంగ్ల రచయిత",
  "Graphic designer": "గ్రాఫిక్ డిజైనర్",
  "Video editor": "వీడియో ఎడిటర్",
  "Camera and sound": "కెమెరా మరియు సౌండ్",
  "Instagram and Facebook manager": "ఇన్‌స్టాగ్రామ్ మరియు ఫేస్‌బుక్ నిర్వాహకులు",
  "YouTube manager": "యూట్యూబ్ నిర్వాహకులు",
  "X manager": "ఎక్స్ నిర్వాహకులు",
  "WhatsApp and Telegram manager": "వాట్సాప్ మరియు టెలిగ్రామ్ నిర్వాహకులు",
  "Account security in-charge": "ఖాతాల భద్రత ఇన్‌చార్జి",
  "Reply team member": "సమాధానాల బృంద సభ్యులు",
  "Listening member": "పరిశీలన సభ్యులు",
  "Reports analyst": "నివేదికల విశ్లేషకులు",
  "Volunteers coordinator, Andhra Pradesh": "వాలంటీర్ల సమన్వయకర్త, ఆంధ్రప్రదేశ్",
  "Volunteers coordinator, Telangana": "వాలంటీర్ల సమన్వయకర్త, తెలంగాణ",
  "Volunteer trainer": "వాలంటీర్ల శిక్షకులు",
};

/** A seat title in Telugu, or the English title when it is not known. */
export function seatTe(title: string): string {
  const zone = title.trim().match(/^Zone Legal Head, (Andhra Pradesh|Telangana) (\d+)$/);
  if (zone) return `జోన్ న్యాయ అధిపతి, ${zone[1] === "Telangana" ? "తెలంగాణ" : "ఆంధ్రప్రదేశ్"} ${zone[2]}`;
  const city = title.trim().match(/^City Coordinator, (.+)$/);
  if (city) return `నగర సమన్వయకర్త, ${city[1]}`;
  const contact = title.trim().match(/^Country Contact, (.+)$/);
  if (contact) return `దేశ ప్రతినిధి, ${contact[1]}`;
  return seatWords[title.trim()] ?? title;
}

/** A committee's name in Telugu: by its plan key, with the area's name in front for an area's own committees. */
export function committeeNameTe(c: Committee, unit?: OrgUnit): string {
  // NRI Wing country and city committees keep the place name in English.
  if (c.key?.startsWith("nri-country-") && c.name.endsWith(" Committee")) return `${c.name.slice(0, -" Committee".length)} దేశ కమిటీ`;
  if (c.key?.startsWith("nri-city-") && c.name.endsWith(" City Committee")) return `${c.name.slice(0, -" City Committee".length)} నగర కమిటీ`;
  const base = c.key === "area" && unit ? areaCommitteeTe[unit.type] : c.key ? committeeTe[c.key] : undefined;
  if (!base) return c.name;
  return unit ? `${unit.name} ${base}` : base;
}

const kindWords: Record<string, [string, string]> = {
  wing: ["Frontal wing", "అనుబంధ విభాగం"],
  department: ["Department", "విభాగం"],
};

/** The heading lines of a wing, department or committee's own letterhead: its name, then what it is. */
export function unitHead(c: Committee, unit?: OrgUnit): LetterHead {
  const [en, te] = c.under === "wing-legal" ? ["Legal Wing", committeeTe["wing-legal"]] : c.under === "wing-social" ? ["Social Media Wing", committeeTe["wing-social"]] : c.under === "it-team" ? ["Social Media and Technology (IT) Team", committeeTe["it-team"]] : kindWords[c.kind] ?? ["Committee", "కమిటీ"];
  return { kind: "unit", committeeId: c.id, en: [c.name, en], te: [committeeNameTe(c, unit), te] };
}

/** The header lines of an appointed person's own letterhead: their name, then their seat and committee. */
export function personHead(c: Committee, seat: CommitteeSeat, unit?: OrgUnit): LetterHead {
  const name = seat.name || "";
  return {
    kind: "person",
    committeeId: c.id,
    seatId: seat.id,
    en: [name, `${seat.title}, ${c.name}`],
    te: [name, `${committeeNameTe(c, unit)} ${seatTe(seat.title)}`],
  };
}
