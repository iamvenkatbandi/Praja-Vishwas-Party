import { fmtLongDate } from "./canvas";

/*
 * Words printed on letters in English and Telugu. The Telugu is a working draft for a native editor to check.
 * Standard phrases (the template's default text, column names, role names) are put into Telugu on their own,
 * so a Telugu PDF needs no typing unless the letter has text of its own.
 */

export type Lang = "en" | "te";
export const langNames: Record<Lang, string> = { en: "English", te: "తెలుగు" };

/** Default texts of the appointment order template, in both languages. */
export const appointmentText = {
  title: { en: "APPOINTMENT ORDER", te: "నియామక ఉత్తర్వు" },
  body: {
    en: "Praja Vishwas Party is pleased to appoint the following members to the positions shown against their names, with immediate effect. They will work under the guidance of the party leadership and follow the party's code of conduct.",
    te: "ప్రజా విశ్వాస్ పార్టీ క్రింద పేర్కొన్న సభ్యులను వారి పేర్ల ఎదుట చూపిన పదవులకు తక్షణమే నియమిస్తున్నది. వారు పార్టీ నాయకత్వ మార్గదర్శకత్వంలో పనిచేస్తూ, పార్టీ ప్రవర్తనా నియమావళిని పాటిస్తారు.",
  },
  after: {
    en: "The appointees are requested to take charge at the earliest and report to the undersigned.",
    te: "నియమితులైనవారు వీలైనంత త్వరగా బాధ్యతలు స్వీకరించి, క్రింద సంతకం చేసినవారికి నివేదించవలసిందిగా కోరుతున్నాము.",
  },
  afterOne: {
    en: "The appointee is requested to take charge at the earliest and report to the undersigned.",
    te: "నియమితులైనవారు వీలైనంత త్వరగా బాధ్యతలు స్వీకరించి, క్రింద సంతకం చేసినవారికి నివేదించవలసిందిగా కోరుతున్నాము.",
  },
  closing: { en: "Yours sincerely,", te: "భవదీయులు," },
};

/** English phrase → Telugu, for text the writer left as the template gave it. */
const phrases: Record<string, string> = {
  [appointmentText.title.en]: appointmentText.title.te,
  [appointmentText.body.en]: appointmentText.body.te,
  [appointmentText.after.en]: appointmentText.after.te,
  [appointmentText.afterOne.en]: appointmentText.afterOne.te,
  "Yours sincerely,": "భవదీయులు,",
  "Yours faithfully,": "భవదీయులు,",
  "With regards,": "గౌరవంతో,",
  Name: "పేరు",
  "Member no.": "సభ్యత్వ నంబర్",
  Position: "పదవి",
  "Committee / Unit": "కమిటీ / యూనిట్",
  District: "జిల్లా",
  Mobile: "మొబైల్",
  State: "రాష్ట్రం",
  "Not a member yet": "ఇంకా సభ్యులు కాదు",
  All: "అన్ని",
  Founder: "వ్యవస్థాపకులు",
  "State coordinator": "రాష్ట్ర సమన్వయకర్త",
  "District coordinator": "జిల్లా సమన్వయకర్త",
  "Verification officer": "ధృవీకరణ అధికారి",
  "Recruitment panel": "నియామక ప్యానెల్",
  "Andhra Pradesh": "ఆంధ్రప్రదేశ్",
  Telangana: "తెలంగాణ",
};

const labels = {
  en: {
    ref: "Ref",
    date: "Date",
    to: "To,",
    subject: "Subject",
    serial: "S.No.",
    party: "Praja Vishwas Party",
    registration: "Registration pending with the Election Commission of India",
    continued: "(continued)",
    phone: "Phone",
    email: "Email",
    page: (n: number, of: number) => `Page ${n} of ${of}`,
    fmtDate: (d: string) => fmtLongDate(d),
    known: <T extends string | undefined>(x: T) => x,
  },
  te: {
    ref: "సంఖ్య",
    date: "తేదీ",
    to: "వీరికి,",
    subject: "విషయం",
    serial: "క్ర.సం.",
    party: "ప్రజా విశ్వాస్ పార్టీ",
    registration: "భారత ఎన్నికల సంఘం వద్ద నమోదు ప్రక్రియలో ఉంది",
    continued: "(కొనసాగింపు)",
    phone: "ఫోన్",
    email: "ఇమెయిల్",
    page: (n: number, of: number) => `పేజీ ${n} / ${of}`,
    fmtDate: (d: string) => {
      const date = /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00+05:30`) : new Date(d);
      return date.toLocaleDateString("te-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
    },
    known: <T extends string | undefined>(x: T) => ((x !== undefined && phrases[x.trim()]) || x) as T,
  },
};

export const labelsFor = (lang: Lang) => labels[lang];

/**
 * Offices letters often go to, in English and Telugu. Words in [brackets] are filled in by the writer.
 * Check an office's address before sending: offices move.
 */
export const addressBook: { label: string; en: string; te: string }[] = [
  {
    label: "Chief Electoral Officer, Andhra Pradesh",
    // From a document on ceoandhra.nic.in (its contact page could not be opened), checked 24 Dec 2026.
    en: "The Chief Electoral Officer\nAndhra Pradesh\nGround Floor, 5th Building, A.P. Secretariat\nVelagapudi, Amaravati 522238",
    te: "ముఖ్య ఎన్నికల అధికారి గారు\nఆంధ్రప్రదేశ్\nగ్రౌండ్ ఫ్లోర్, 5వ భవనం, ఆం.ప్ర. సచివాలయం\nవెలగపూడి, అమరావతి 522238",
  },
  {
    label: "Chief Electoral Officer, Telangana",
    // ceotelangana.nic.in/ContactUs.html, checked 24 Dec 2026.
    en: "The Chief Electoral Officer\nTelangana\n9th Floor, B.R.K.R. Building, Adarsh Nagar\nHyderabad 500063",
    te: "ముఖ్య ఎన్నికల అధికారి గారు\nతెలంగాణ\n9వ అంతస్తు, బి.ఆర్.కె.ఆర్. భవనం, ఆదర్శ్ నగర్\nహైదరాబాద్ 500063",
  },
  {
    label: "Secretary, Election Commission of India",
    // eci.gov.in contact page, checked 24 Dec 2026.
    en: "The Secretary\nElection Commission of India\nNirvachan Sadan, Ashoka Road\nNew Delhi 110001",
    te: "కార్యదర్శి గారు\nభారత ఎన్నికల సంఘం\nనిర్వాచన్ సదన్, అశోకా రోడ్\nన్యూ ఢిల్లీ 110001",
  },
  {
    label: "District Collector and District Election Officer",
    en: "The District Collector and District Election Officer\n[District] District\n[Town]",
    te: "జిల్లా కలెక్టర్ మరియు జిల్లా ఎన్నికల అధికారి గారు\n[జిల్లా] జిల్లా\n[పట్టణం]",
  },
  {
    label: "Superintendent of Police (district)",
    en: "The Superintendent of Police\n[District] District\n[Town]",
    te: "జిల్లా పోలీసు సూపరింటెండెంట్ గారు\n[జిల్లా] జిల్లా\n[పట్టణం]",
  },
  { label: "Commissioner of Police (city)", en: "The Commissioner of Police\n[City]", te: "పోలీసు కమిషనర్ గారు\n[నగరం]" },
  {
    label: "Station House Officer (police station)",
    en: "The Station House Officer\n[Name] Police Station\n[Town]",
    te: "స్టేషన్ హౌస్ ఆఫీసర్ గారు\n[పేరు] పోలీస్ స్టేషన్\n[పట్టణం]",
  },
  {
    label: "Municipal Commissioner",
    en: "The Commissioner\n[Town] Municipal Corporation\n[Town]",
    te: "కమిషనర్ గారు\n[పట్టణం] మున్సిపల్ కార్పొరేషన్\n[పట్టణం]",
  },
  { label: "Revenue Divisional Officer", en: "The Revenue Divisional Officer\n[Division] Revenue Division\n[Town]", te: "రెవెన్యూ డివిజనల్ అధికారి గారు\n[డివిజన్] రెవెన్యూ డివిజన్\n[పట్టణం]" },
  { label: "Tahsildar (mandal)", en: "The Tahsildar\n[Mandal] Mandal\n[District] District", te: "తహసీల్దార్ గారు\n[మండలం] మండలం\n[జిల్లా] జిల్లా" },
  { label: "Editor (newspaper or TV channel)", en: "The Editor\n[Newspaper or channel]\n[City]", te: "సంపాదకులు గారు\n[పత్రిక లేదా ఛానల్]\n[నగరం]" },
  { label: "All party members", en: "All members of Praja Vishwas Party", te: "ప్రజా విశ్వాస్ పార్టీ సభ్యులందరికీ" },
];
