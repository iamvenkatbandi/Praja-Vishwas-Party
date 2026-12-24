/*
 * Kinds of party work, and the words of the member's own page (/my-work).
 * The keys are what is stored, so keep a key once it is in use; the words can change freely.
 * The Telugu is a draft by Claude: a native speaker should check it.
 */

/** Work a member can report, or a coordinator can record for them. */
export const workKinds = {
  door: { en: "Door-to-door visits, meeting people", te: "ఇంటింటి ప్రచారం, ప్రజలను కలవడం" },
  meeting: { en: "Attended a party meeting or programme", te: "పార్టీ సమావేశం లేదా కార్యక్రమానికి హాజరు" },
  organised: { en: "Organised a meeting or programme", te: "సమావేశం లేదా కార్యక్రమం నిర్వహణ" },
  help: { en: "Helped someone with a local problem", te: "స్థానిక సమస్యలో ఒకరికి సహాయం" },
  booth: { en: "Booth and voter list work", te: "బూత్, ఓటర్ల జాబితా పని" },
  outreach: { en: "Met people to invite them to the party", te: "పార్టీలోకి ఆహ్వానించడానికి కలవడం" },
  social: { en: "Social media work", te: "సోషల్ మీడియా పని" },
  media: { en: "Press, TV or video work", te: "పత్రికలు, టీవీ లేదా వీడియో పని" },
  training: { en: "Gave or attended training", te: "శిక్షణ ఇవ్వడం లేదా పొందడం" },
  research: { en: "Research or fact-checking", te: "పరిశోధన లేదా నిజ నిర్ధారణ" },
  office: { en: "Office, accounts or legal work", te: "కార్యాలయం, లెక్కలు లేదా న్యాయ పని" },
  other: { en: "Other party work", te: "ఇతర పార్టీ పని" },
} as const;
export type WorkKind = keyof typeof workKinds;
export const isWorkKind = (k: string): k is WorkKind => Object.hasOwn(workKinds, k);

/** Work the system already knows about, so nobody has to report it. */
export const autoKinds = {
  referral: { en: "Brought in a new member (verified)", te: "కొత్త సభ్యుని చేర్చారు (ధృవీకరణ పూర్తయింది)" },
  task: { en: "Finished a volunteer task", te: "వాలంటీర్ పని పూర్తి" },
  desk: { en: "Worked in the control room", te: "కంట్రోల్ రూమ్‌లో పని" },
} as const;
export type AnyWorkKind = WorkKind | keyof typeof autoKinds;
export const workLabel = (k: AnyWorkKind, lang: "en" | "te" = "en") => ({ ...workKinds, ...autoKinds })[k][lang];

const en = {
  kicker: "My party work",
  title: "Your work counts. Tell us about it.",
  lead: "Members and karyakartas can see the party work recorded for them, and report what they did.",
  formTitle: "Open my work record",
  show: "Show my work",
  days30: "Days of work, last 30 days",
  days90: "Days of work, last 90 days",
  posts: "Your posts",
  /** {n} of {target} */
  postDays: "{n} of about {target} days in the last 30 days",
  report: "Report party work",
  kind: "What did you do?",
  date: "Which day?",
  dateHint: "Any day in the last 60 days.",
  place: "Where?",
  placeHint: "Village, ward or booth.",
  note: "A few words about it",
  noteHint: "For example, how many homes you visited. Do not write other people's names, phone numbers, caste or religion.",
  send: "Send report",
  sent: "Thank you. Your coordinator will confirm it, and then it counts.",
  list: "Your record, last 90 days",
  empty: "Nothing recorded yet. Your first report can be the start.",
  waiting: "Waiting for your coordinator",
  confirmed: "Counted",
  declined: "Not counted",
  privacy: "Your coordinator, the state coordinator and the party leadership can see this record. It is used to thank people, to see who needs help, and to choose people for responsibilities. It is never published, and money given to anyone is never counted as work. If something is wrong, tell us through the Contact page.",
  errors: { kind: "Please choose what you did.", date: "Please choose a day in the last 60 days, not a future day.", already: "You have already reported this kind of work for that day.", many: "You have many reports waiting. Please wait until your coordinator confirms them." },
};
export type WorkText = typeof en;

const te: WorkText = {
  kicker: "నా పార్టీ పని",
  title: "మీ శ్రమకు విలువ ఉంది. మాకు చెప్పండి.",
  lead: "సభ్యులు, కార్యకర్తలు తమ పేరు మీద నమోదైన పార్టీ పనిని చూడవచ్చు, చేసిన పనిని తెలియజేయవచ్చు.",
  formTitle: "నా పని రికార్డు తెరవండి",
  show: "నా పని చూపించండి",
  days30: "పని చేసిన రోజులు, గత 30 రోజుల్లో",
  days90: "పని చేసిన రోజులు, గత 90 రోజుల్లో",
  posts: "మీ బాధ్యతలు",
  postDays: "గత 30 రోజుల్లో {n} రోజులు (సుమారు {target} రోజులు ఆశిస్తున్నాం)",
  report: "చేసిన పనిని తెలియజేయండి",
  kind: "మీరు ఏ పని చేశారు?",
  date: "ఏ రోజు?",
  dateHint: "గత 60 రోజుల్లో ఏ రోజైనా.",
  place: "ఎక్కడ?",
  placeHint: "గ్రామం, వార్డు లేదా బూత్.",
  note: "దాని గురించి కొన్ని మాటలు",
  noteHint: "ఉదాహరణకు, ఎన్ని ఇళ్లకు వెళ్లారు. ఇతరుల పేర్లు, ఫోన్ నంబర్లు, కులం, మతం రాయవద్దు.",
  send: "పంపండి",
  sent: "ధన్యవాదాలు. మీ సమన్వయకర్త నిర్ధారించిన తర్వాత ఇది లెక్కలోకి వస్తుంది.",
  list: "మీ రికార్డు, గత 90 రోజులు",
  empty: "ఇంకా ఏమీ నమోదు కాలేదు. మీ మొదటి పనితో ప్రారంభించండి.",
  waiting: "సమన్వయకర్త నిర్ధారించాలి",
  confirmed: "లెక్కించాం",
  declined: "లెక్కించలేదు",
  privacy: "ఈ రికార్డును మీ సమన్వయకర్త, రాష్ట్ర సమన్వయకర్త, పార్టీ నాయకత్వం చూడగలరు. కృతజ్ఞతలు తెలపడానికి, ఎవరికి సహాయం కావాలో తెలుసుకోవడానికి, బాధ్యతలకు వ్యక్తులను ఎంచుకోవడానికి దీన్ని ఉపయోగిస్తాం. దీన్ని ఎప్పుడూ బహిరంగంగా ప్రచురించం. ఎవరికైనా ఇచ్చిన డబ్బును పనిగా లెక్కించం. ఏదైనా తప్పు ఉంటే సంప్రదింపు పేజీ ద్వారా తెలియజేయండి.",
  errors: { kind: "మీరు చేసిన పనిని ఎంచుకోండి.", date: "గత 60 రోజుల్లో ఒక రోజును ఎంచుకోండి. రాబోయే రోజు కుదరదు.", already: "ఆ రోజుకు ఈ పనిని మీరు ఇప్పటికే తెలియజేశారు.", many: "మీ నివేదికలు చాలా నిర్ధారణ కోసం ఉన్నాయి. సమన్వయకర్త చూసే వరకు వేచి ఉండండి." },
};

export const workText = { en, te };
