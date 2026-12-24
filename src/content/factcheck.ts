/*
 * Words of the fact check page (/fact-check), the control room desk and the release cards.
 * The keys of the lists are what is stored, so keep a key once it is in use; the words can change freely.
 * The Telugu is a working draft for a native editor to check.
 */

export const verdictKeys = ["false", "misleading", "altered", "partly", "unproven", "true"] as const;
export type Verdict = (typeof verdictKeys)[number];

/** result = a claim checked and given a verdict; info = facts people should know; counter = a short answer to fake or misleading news. */
export const releaseKinds = ["result", "counter", "info"] as const;
export type ReleaseKind = (typeof releaseKinds)[number];

/** What was checked. message = a WhatsApp forward or social media post. */
export const mediaKeys = ["news", "message", "video", "audio", "press", "photo"] as const;
export type Media = (typeof mediaKeys)[number];
/** What a proof can be. */
export const proofKinds = ["document", "news", "photo", "video", "audio", "press"] as const;
export type ProofKind = Media | "document";

/** Verdict colours, dark enough for white text on them. */
export const verdictColors: Record<Verdict, string> = {
  false: "#b3261e",
  misleading: "#b84a0a",
  altered: "#8a1c46",
  partly: "#8f6400",
  unproven: "#47585a",
  true: "#17744a",
};

const en = {
  nav: "Fact check",
  kicker: "Fact Check Wing",
  title: "Check first. Then believe.",
  lead: "We check what is being said about public issues and about our party, and show the proof so that you can check it too.",
  notIndependent: "The Fact Check Wing is part of Praja Vishwas Party. It is not an independent fact-checking organisation, so every release lists its sources for you to judge.",
  latest: "Latest releases",
  all: "All",
  kinds: { result: "Fact check", counter: "Fake news answered", info: "Information" },
  verdicts: { false: "False", misleading: "Misleading", altered: "Altered", partly: "Partly true", unproven: "No proof", true: "True" },
  media: { news: "Newspaper clipping", message: "Forwarded message", video: "Video clip", audio: "Audio clip", press: "Press meet", photo: "Photograph", document: "Document" },
  verdictMeaning: {
    false: "The facts show that the claim is wrong.",
    misleading: "Something real is presented in a way that gives a wrong idea.",
    altered: "A photo, video or document was edited, or made by a computer.",
    partly: "Some of it is right and some of it is wrong.",
    unproven: "We found no reliable proof for or against it.",
    true: "The facts support the claim.",
  },
  verdictsTitle: "What our results mean",
  claim: "The claim",
  shared: "What is being shared",
  verdict: "Result",
  truth: "What is true",
  facts: "The facts",
  explain: "In detail",
  sources: "Proof and sources",
  seenOn: "Seen on",
  updated: "Correction",
  read: "Read the proof",
  back: "All fact checks",
  empty: "The first fact checks will appear here soon.",
  emptyFilter: "Nothing here yet under this heading.",
  howTitle: "How we check",
  how: [
    { t: "Find where it began", d: "We look for the first post, speech or document, not a forwarded copy." },
    { t: "Go to the source", d: "Government orders, official figures, court records and full recordings come first." },
    { t: "Judge the claim, not the person", d: "We say whether the words are true. We do not attack whoever shared them." },
    { t: "A second person approves", d: "Checks written by the wing go out only after a party leader has read the proof." },
  ],
  sendTitle: "Seen something doubtful?",
  sendText: "Send us the message or link before you forward it. Tell us where you saw it.",
  sendButton: "Send it to us",
  wrongTitle: "Did we get something wrong?",
  wrongText: "Tell us and send your proof. If we made a mistake, we correct it on the same page and say what changed.",
  share: "Share on WhatsApp",
  copy: "Copy link",
  copied: "Copied",
  card: {
    wing: "Fact Check Wing",
    result: "Fact check",
    counter: "Beware of false news",
    info: "Know the facts",
    fake: "False news",
    fakeOther: { misleading: "Misleading news", altered: "Altered picture or video", partly: "Half-true news", unproven: "News without proof" } as Partial<Record<Verdict, string>>,
    foot: "Check before you forward",
    dont: "Please do not forward this. Share the truth.",
    forwarded: "Forwarded many times",
    source: "Source",
    sources: "Sources",
    proof: "Proof",
    found: "What the proof shows",
  },
  letter: {
    result: "FACT CHECK RELEASE",
    counter: "STATEMENT ON FALSE NEWS",
    info: "INFORMATION RELEASE",
    release: "For release to the press and the public",
  },
};

export type FactText = typeof en;

const te: FactText = {
  nav: "నిజ నిర్ధారణ",
  kicker: "నిజ నిర్ధారణ విభాగం",
  title: "ముందు సరిచూడండి. తర్వాతే నమ్మండి.",
  lead: "ప్రజా సమస్యల గురించి, మా పార్టీ గురించి ప్రచారమవుతున్న మాటలను పరిశీలించి, మీరూ సరిచూసుకునేలా ఆధారాలతో చూపిస్తాం.",
  notIndependent: "నిజ నిర్ధారణ విభాగం ప్రజా విశ్వాస్ పార్టీలో భాగం. ఇది స్వతంత్ర నిజ నిర్ధారణ సంస్థ కాదు. అందుకే ప్రతి ప్రకటనలో ఆధారాలు ఇస్తాం, మీరే చూసి నిర్ణయించుకోండి.",
  latest: "తాజా ప్రకటనలు",
  all: "అన్నీ",
  kinds: { result: "నిజ నిర్ధారణ", counter: "తప్పుడు వార్తకు జవాబు", info: "సమాచారం" },
  verdicts: { false: "తప్పు", misleading: "తప్పుదోవ పట్టించేది", altered: "మార్పు చేసినది", partly: "కొంతే నిజం", unproven: "రుజువు లేదు", true: "నిజం" },
  media: { news: "పేపర్ క్లిప్పింగ్", message: "ఫార్వర్డ్ సందేశం", video: "వీడియో క్లిప్", audio: "ఆడియో క్లిప్", press: "ప్రెస్ మీట్", photo: "ఫొటో", document: "పత్రం" },
  verdictMeaning: {
    false: "ఈ మాట తప్పని వాస్తవాలు చూపిస్తున్నాయి.",
    misleading: "నిజమైన విషయాన్నే తప్పుడు అర్థం వచ్చేలా చూపించారు.",
    altered: "ఫొటో, వీడియో లేదా పత్రాన్ని మార్చారు, లేదా కంప్యూటర్‌తో తయారు చేశారు.",
    partly: "ఇందులో కొంత నిజం, కొంత తప్పు ఉంది.",
    unproven: "ఇది నిజమని గానీ తప్పని గానీ చెప్పే నమ్మదగిన రుజువు దొరకలేదు.",
    true: "ఈ మాట నిజమని వాస్తవాలు చూపిస్తున్నాయి.",
  },
  verdictsTitle: "మా ఫలితాల అర్థం",
  claim: "ప్రచారంలో ఉన్న మాట",
  shared: "ప్రచారమవుతున్నది",
  verdict: "ఫలితం",
  truth: "నిజం ఏమిటి",
  facts: "వాస్తవాలు",
  explain: "వివరంగా",
  sources: "రుజువులు, ఆధారాలు",
  seenOn: "కనిపించిన చోటు",
  updated: "సవరణ",
  read: "రుజువు చదవండి",
  back: "అన్ని నిజ నిర్ధారణలు",
  empty: "మొదటి నిజ నిర్ధారణలు త్వరలో ఇక్కడ కనిపిస్తాయి.",
  emptyFilter: "ఈ విభాగంలో ఇంకా ఏమీ లేవు.",
  howTitle: "మేము ఎలా సరిచూస్తాం",
  how: [
    { t: "మొదలైన చోటు వెతుకుతాం", d: "ఫార్వర్డ్ అయిన కాపీ కాదు, మొదటి పోస్టు, ప్రసంగం లేదా పత్రం కోసం చూస్తాం." },
    { t: "అసలు ఆధారం చూస్తాం", d: "ప్రభుత్వ ఉత్తర్వులు, అధికారిక లెక్కలు, కోర్టు పత్రాలు, పూర్తి రికార్డింగులకే మొదటి ప్రాధాన్యం." },
    { t: "మాటను చూస్తాం, మనిషిని కాదు", d: "ఆ మాట నిజమా కాదా అని మాత్రమే చెబుతాం. పంచుకున్న వారిని విమర్శించం." },
    { t: "రెండో వ్యక్తి ఆమోదిస్తారు", d: "విభాగం రాసిన ప్రకటనను పార్టీ నాయకులు రుజువులు చదివిన తర్వాతే విడుదల చేస్తాం." },
  ],
  sendTitle: "సందేహంగా ఉన్నది ఏదైనా చూశారా?",
  sendText: "ఫార్వర్డ్ చేసే ముందు ఆ సందేశం లేదా లింక్ మాకు పంపండి. ఎక్కడ చూశారో చెప్పండి.",
  sendButton: "మాకు పంపండి",
  wrongTitle: "మా వల్ల పొరపాటు జరిగిందా?",
  wrongText: "మీ రుజువుతో మాకు చెప్పండి. పొరపాటు ఉంటే అదే పేజీలో సరిచేసి, ఏమి మారిందో చెబుతాం.",
  share: "వాట్సాప్‌లో పంచుకోండి",
  copy: "లింక్ కాపీ చేయండి",
  copied: "కాపీ అయింది",
  card: {
    wing: "నిజ నిర్ధారణ విభాగం",
    result: "నిజ నిర్ధారణ",
    counter: "తప్పుడు వార్తలతో జాగ్రత్త",
    info: "వాస్తవాలు తెలుసుకోండి",
    fake: "తప్పుడు వార్త",
    fakeOther: { misleading: "తప్పుదోవ పట్టించే వార్త", altered: "మార్పు చేసిన చిత్రం లేదా వీడియో", partly: "సగమే నిజమైన వార్త", unproven: "రుజువు లేని వార్త" },
    foot: "పంపే ముందు సరిచూడండి",
    dont: "దీన్ని ఫార్వర్డ్ చేయకండి. నిజాన్ని పంచుకోండి.",
    forwarded: "చాలాసార్లు ఫార్వర్డ్ అయింది",
    source: "ఆధారం",
    sources: "ఆధారాలు",
    proof: "ఆధారం",
    found: "ఆధారం ఏం చెబుతోంది",
  },
  letter: {
    result: "నిజ నిర్ధారణ ప్రకటన",
    counter: "తప్పుడు వార్తపై ప్రకటన",
    info: "సమాచార ప్రకటన",
    release: "పత్రికలు, ప్రజల కోసం విడుదల",
  },
};

export const factText = { en, te };
