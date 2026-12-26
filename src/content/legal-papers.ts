import type { LegalPaper } from "@/lib/legal";

/*
 * First drafts of the Legal Wing's ready papers. They are added to the wing's own list with one button, and stay drafts
 * there until a senior lawyer has read them. What a person must fill in is in [square brackets].
 * Changing this file does not change papers that were already added.
 */

const BNSS_ARREST = "https://www.aaptaxlaw.com/criminal-law/rights-of-arrested-person-india-bnss.html";
const BNSS_FIR = "https://www.taxmann.com/post/blog/fir-under-section-173-bnss";
const NOISE = "https://pcb.assam.gov.in/sites/default/files/swf_utility_folder/departments/pcb_lipl_in_oid_8/menu/document/Noise%20Rule.pdf";
const MCC = "https://ceodelhi.gov.in/PDFFolders/TrgMaterial/Model_Code_of_Conduct.pdf";

export const legalStarters: (Pick<LegalPaper, "kind" | "title" | "body" | "sources"> & { key: string })[] = [
  {
    key: "arrest-guide", kind: "guide", sources: [BNSS_ARREST],
    title: { en: "When a member is arrested", te: "సభ్యుడిని అరెస్టు చేసినప్పుడు" },
    body: {
      en: `Stay calm. Do not argue with the police or stop them from doing their work.

1. Phone the Legal Wing helpline at once. Say who was arrested, when, and which police station.
2. Write down the time of the arrest. Police must bring the person before a magistrate within 24 hours, not counting travel time (BNSS section 58).
3. Ask for the reasons for the arrest, in writing (section 47).
4. Police must tell a relative or friend about the arrest and the place where the person is kept (section 48).
5. Ask for the arrest memo. It must be signed by a witness and by the arrested person (section 36).
6. The person may meet a lawyer of their choice during questioning, but not all through it (section 38).
7. A woman may not be arrested after sunset and before sunrise, except in special cases with a magistrate's permission (section 43).
8. The person must be examined by a doctor (section 53). Tell the doctor about any injury.

Do not sign a blank paper. Do not post about the arrest on social media before the lawyer agrees.`,
      te: `ప్రశాంతంగా ఉండండి. పోలీసులతో వాదించవద్దు, వారి పనిని అడ్డుకోవద్దు.

1. వెంటనే లీగల్ వింగ్ హెల్ప్‌లైన్‌కు ఫోన్ చేయండి. ఎవరిని, ఎప్పుడు అరెస్టు చేశారో, ఏ పోలీస్ స్టేషనో చెప్పండి.
2. అరెస్టు చేసిన సమయం రాసుకోండి. ప్రయాణ సమయం కాకుండా 24 గంటల్లోపు మేజిస్ట్రేట్ ముందు హాజరుపరచాలి (BNSS సెక్షన్ 58).
3. అరెస్టుకు కారణాలు రాతపూర్వకంగా అడగండి (సెక్షన్ 47).
4. అరెస్టు గురించి, ఎక్కడ ఉంచారో బంధువుకు లేదా స్నేహితునికి పోలీసులు తెలియజేయాలి (సెక్షన్ 48).
5. అరెస్టు మెమో అడగండి. దానిపై ఒక సాక్షి, అరెస్టయిన వ్యక్తి సంతకాలు ఉండాలి (సెక్షన్ 36).
6. విచారణ సమయంలో తమకు నచ్చిన న్యాయవాదిని కలవవచ్చు, కానీ విచారణ అంతటా కాదు (సెక్షన్ 38).
7. మేజిస్ట్రేట్ అనుమతి ఉన్న ప్రత్యేక సందర్భాల్లో తప్ప, సూర్యాస్తమయం తర్వాత, సూర్యోదయానికి ముందు మహిళను అరెస్టు చేయకూడదు (సెక్షన్ 43).
8. వైద్యుడు పరీక్షించాలి (సెక్షన్ 53). గాయాలు ఉంటే వైద్యునికి చెప్పండి.

ఖాళీ కాగితంపై సంతకం చేయవద్దు. న్యాయవాది అంగీకరించే వరకు అరెస్టు గురించి సోషల్ మీడియాలో పోస్ట్ చేయవద్దు.`,
    },
  },
  {
    key: "proof-guide", kind: "guide", sources: ["https://www.taxmann.com/post/blog/section-63-bsa-certificate"],
    title: { en: "How to keep proof", te: "ఆధారాలు ఎలా భద్రపరచాలి" },
    body: {
      en: `1. Keep the original phone, memory card or paper safe. Do not delete, cut or edit anything.
2. Write down who took the photo or video, when and where.
3. Do not send the only copy on WhatsApp. WhatsApp makes files smaller and changes them.
4. For a post on social media, save the full link, the account name, the date and a screenshot.
5. Note the names and phone numbers of people who saw it happen.
6. Get treated for injuries at a hospital and keep the papers.
7. Give copies to the lawyer. Give the original only when the lawyer asks, and take a receipt.

For the lawyer: a phone video, photo or message given in court needs a certificate under section 63(4) of the Bharatiya Sakshya Adhiniyam. Part A is filled by the person in charge of the device and Part B by an expert. Both need the hash value of the file.`,
      te: `1. అసలు ఫోన్, మెమరీ కార్డ్ లేదా పత్రాన్ని భద్రంగా ఉంచండి. దేన్నీ తొలగించవద్దు, కత్తిరించవద్దు, మార్చవద్దు.
2. ఫోటో లేదా వీడియో ఎవరు, ఎప్పుడు, ఎక్కడ తీశారో రాసుకోండి.
3. ఉన్న ఒక్క కాపీని WhatsAppలో పంపవద్దు. WhatsApp ఫైళ్ల పరిమాణం తగ్గించి మారుస్తుంది.
4. సోషల్ మీడియా పోస్ట్ అయితే పూర్తి లింక్, ఖాతా పేరు, తేదీ, స్క్రీన్‌షాట్ భద్రపరచండి.
5. సంఘటన చూసిన వారి పేర్లు, ఫోన్ నంబర్లు రాసుకోండి.
6. గాయాలకు ఆసుపత్రిలో చికిత్స తీసుకుని ఆ పత్రాలు ఉంచుకోండి.
7. కాపీలు న్యాయవాదికి ఇవ్వండి. న్యాయవాది అడిగినప్పుడే అసలు ఇచ్చి, రసీదు తీసుకోండి.

న్యాయవాదికి: ఫోన్ వీడియో, ఫోటో లేదా సందేశాన్ని కోర్టుకు ఇవ్వాలంటే భారతీయ సాక్ష్య అధినియం సెక్షన్ 63(4) కింద ధృవపత్రం అవసరం. పార్ట్ A ను ఆ పరికరం బాధ్యత ఉన్న వ్యక్తి, పార్ట్ B ను నిపుణుడు నింపాలి. రెండింటిలోనూ ఫైల్ హాష్ విలువ ఉండాలి.`,
    },
  },
  {
    key: "speech-guide", kind: "guide", sources: [MCC],
    title: { en: "Before you give a speech", te: "ప్రసంగించే ముందు" },
    body: {
      en: `Safe to say
- What a government did or did not do, with the source in your hand.
- The other party's policies, programmes, past record and work.
- What our party will do.

Do not say
- Anything about a person's private or family life.
- A charge you cannot prove. Say "the report says", and name the report.
- Anything that asks for votes in the name of caste or religion, or sets people against each other.
- Threats, or calls to stop, attack or damage anything.

Do not use a temple, mosque, church or other place of worship for election speeches.
Do not hold public meetings in the last 48 hours before voting ends.

Not sure? Phone the Legal Wing before the speech.`,
      te: `చెప్పవచ్చు
- ప్రభుత్వం చేసింది, చేయనిది. ఆధారం మీ చేతిలో ఉండాలి.
- ఇతర పార్టీ విధానాలు, కార్యక్రమాలు, గత పనితీరు.
- మన పార్టీ ఏమి చేస్తుందో.

చెప్పకూడదు
- ఎవరి వ్యక్తిగత లేదా కుటుంబ జీవితం గురించి.
- నిరూపించలేని ఆరోపణ. "నివేదిక ప్రకారం" అని చెప్పి, ఆ నివేదిక పేరు చెప్పండి.
- కులం లేదా మతం పేరుతో ఓట్లు అడగడం, ప్రజల మధ్య ద్వేషం పెంచడం.
- బెదిరింపులు, దేన్నైనా అడ్డుకోమని, దాడి చేయమని, నష్టం చేయమని పిలుపులు.

ఎన్నికల ప్రసంగాలకు గుడి, మసీదు, చర్చి వంటి ప్రార్థనా స్థలాలను ఉపయోగించవద్దు.
పోలింగ్ ముగిసే ముందు చివరి 48 గంటల్లో బహిరంగ సభలు పెట్టవద్దు.

సందేహం ఉందా? ప్రసంగానికి ముందే లీగల్ వింగ్‌కు ఫోన్ చేయండి.`,
    },
  },
  {
    key: "meeting-permission", kind: "form", sources: [NOISE, MCC],
    title: { en: "Permission for a public meeting and loudspeaker", te: "బహిరంగ సభ, లౌడ్‌స్పీకర్ అనుమతి" },
    body: {
      en: `To
The [Officer], [Police station or office]
[Place]

Date: [Date]

Subject: Permission for a public meeting and use of a loudspeaker

Sir or Madam,

Praja Vishwas Party wishes to hold a public meeting.

Date and time: [Date], from [time] to [time]
Place: [Full address or survey number]
Owner of the place: [Name]. The owner's consent letter is attached.
People expected: about [number]
Main speakers: [Names]
Vehicles and parking: [Details]
Loudspeaker: [number] boxes, from [time] to [time]. It will not be used between 10 pm and 6 am.

We will keep a way open for traffic and ambulances, and follow every condition you set. Our volunteers will help the police. The person in charge is:

[Name], [post in the party], mobile [number]

Please give us written permission. If you need anything more, please tell us in time for us to provide it.

Yours faithfully,
[Signature, name and post]

Attached: [Owner's consent, sketch of the place, identity proof]`,
      te: `గౌరవనీయులైన
[అధికారి హోదా], [పోలీస్ స్టేషన్ లేదా కార్యాలయం] గారికి
[ఊరు]

తేదీ: [తేదీ]

విషయం: బహిరంగ సభకు, లౌడ్‌స్పీకర్ వాడకానికి అనుమతి కోసం

అయ్యా / అమ్మా,

ప్రజా విశ్వాస్ పార్టీ ఒక బహిరంగ సభ నిర్వహించాలనుకుంటోంది.

తేదీ, సమయం: [తేదీ], [సమయం] నుంచి [సమయం] వరకు
స్థలం: [పూర్తి చిరునామా లేదా సర్వే నంబర్]
స్థల యజమాని: [పేరు]. యజమాని అంగీకార పత్రం జతచేశాం.
హాజరయ్యే వారు: సుమారు [సంఖ్య]
ప్రధాన వక్తలు: [పేర్లు]
వాహనాలు, పార్కింగ్: [వివరాలు]
లౌడ్‌స్పీకర్: [సంఖ్య] బాక్సులు, [సమయం] నుంచి [సమయం] వరకు. రాత్రి 10 నుంచి ఉదయం 6 గంటల మధ్య వాడం.

ట్రాఫిక్‌కు, అంబులెన్సులకు దారి ఉంచుతాం. మీరు విధించే ప్రతి షరతును పాటిస్తాం. మా వాలంటీర్లు పోలీసులకు సహకరిస్తారు. బాధ్యులు:

[పేరు], [పార్టీలో బాధ్యత], మొబైల్ [నంబర్]

దయచేసి రాతపూర్వక అనుమతి ఇవ్వండి. ఇంకా ఏమైనా కావాలంటే, మేము అందించడానికి వీలుగా ముందుగా తెలియజేయండి.

ఇట్లు,
[సంతకం, పేరు, బాధ్యత]

జతపరచినవి: [యజమాని అంగీకార పత్రం, స్థల పటం, గుర్తింపు పత్రం]`,
    },
  },
  {
    key: "police-complaint", kind: "form", sources: [BNSS_FIR],
    title: { en: "Police complaint about an attack on a member", te: "సభ్యునిపై దాడి గురించి పోలీసు ఫిర్యాదు" },
    body: {
      en: `To
The Station House Officer
[Police station]

Date: [Date]

Subject: Complaint about an attack on [date] at [place]

Sir or Madam,

I am [name], aged [age], of [address], mobile [number].

On [date] at about [time], at [place], [say what happened, in the order it happened].

The people who did this: [names, or what they looked like]
Vehicle: [number, or "not seen"]
Injuries: [details, and the hospital]
Loss: [things broken or taken, and their value]
People who saw it: [names and mobile numbers]
Proof I have: [photos, videos, hospital papers]

Please register an FIR under section 173 of the Bharatiya Nagarik Suraksha Sanhita, 2023, give me a free copy, and protect me and the witnesses.

What I have written is true to my knowledge.

[Signature and name]

Note: any police station must take this complaint, even if the event was in another area. If it is sent online, sign it at the station within 3 days.`,
      te: `స్టేషన్ హౌస్ ఆఫీసర్ గారికి
[పోలీస్ స్టేషన్]

తేదీ: [తేదీ]

విషయం: [తేదీ]న [స్థలం]లో జరిగిన దాడిపై ఫిర్యాదు

అయ్యా / అమ్మా,

నేను [పేరు], వయసు [వయసు], చిరునామా [చిరునామా], మొబైల్ [నంబర్].

[తేదీ]న సుమారు [సమయం]కు [స్థలం]లో [ఏమి జరిగిందో జరిగిన క్రమంలో రాయండి].

ఇది చేసిన వారు: [పేర్లు, లేదా వారి ఆనవాళ్లు]
వాహనం: [నంబర్, లేదా "చూడలేదు"]
గాయాలు: [వివరాలు, ఆసుపత్రి పేరు]
నష్టం: [పగిలిన లేదా తీసుకెళ్లిన వస్తువులు, వాటి విలువ]
చూసిన వారు: [పేర్లు, మొబైల్ నంబర్లు]
నా దగ్గర ఉన్న ఆధారాలు: [ఫోటోలు, వీడియోలు, ఆసుపత్రి పత్రాలు]

భారతీయ నాగరిక్ సురక్షా సంహిత, 2023 సెక్షన్ 173 కింద FIR నమోదు చేసి, ఉచిత కాపీ ఇచ్చి, నాకు, సాక్షులకు రక్షణ కల్పించమని కోరుతున్నాను.

పైన రాసినది నాకు తెలిసినంత వరకు నిజం.

[సంతకం, పేరు]

గమనిక: సంఘటన వేరే పరిధిలో జరిగినా ఏ పోలీస్ స్టేషన్ అయినా ఈ ఫిర్యాదు తీసుకోవాలి. ఆన్‌లైన్‌లో పంపితే 3 రోజుల్లోపు స్టేషన్‌లో సంతకం చేయాలి.`,
    },
  },
  {
    key: "sp-complaint", kind: "form", sources: [BNSS_FIR],
    title: { en: "Letter to the SP when the police do not register an FIR", te: "FIR నమోదు చేయనప్పుడు SP గారికి లేఖ" },
    body: {
      en: `To
The Superintendent of Police (or Commissioner of Police)
[District or city]

By registered post
Date: [Date]

Subject: FIR not registered by [police station]

Sir or Madam,

On [date] I gave a written complaint at [police station] about [event, date and place]. The officer [name or post, if known] did not register an FIR. A copy of my complaint is attached.

The complaint shows a cognizable offence. Under section 173(4) of the Bharatiya Nagarik Suraksha Sanhita, 2023, please look into it yourself or direct an officer to investigate it, and let me know what is done.

Yours faithfully,
[Signature, name, address and mobile]

Attached: copy of the complaint and [proof]

For the lawyer: keep the postal receipt. If nothing is done, the next step is an application to the magistrate, with an affidavit.`,
      te: `పోలీస్ సూపరింటెండెంట్ (లేదా పోలీస్ కమిషనర్) గారికి
[జిల్లా లేదా నగరం]

రిజిస్టర్డ్ పోస్ట్ ద్వారా
తేదీ: [తేదీ]

విషయం: [పోలీస్ స్టేషన్]లో FIR నమోదు చేయకపోవడం

అయ్యా / అమ్మా,

[సంఘటన, తేదీ, స్థలం] గురించి [తేదీ]న [పోలీస్ స్టేషన్]లో రాతపూర్వక ఫిర్యాదు ఇచ్చాను. అధికారి [తెలిస్తే పేరు లేదా హోదా] FIR నమోదు చేయలేదు. నా ఫిర్యాదు కాపీ జతచేశాను.

ఈ ఫిర్యాదు కాగ్నిజబుల్ నేరాన్ని చూపుతోంది. భారతీయ నాగరిక్ సురక్షా సంహిత, 2023 సెక్షన్ 173(4) కింద మీరే పరిశీలించండి, లేదా దర్యాప్తు చేయమని ఒక అధికారిని ఆదేశించండి. తీసుకున్న చర్య నాకు తెలియజేయండి.

ఇట్లు,
[సంతకం, పేరు, చిరునామా, మొబైల్]

జతపరచినవి: ఫిర్యాదు కాపీ, [ఆధారాలు]

న్యాయవాదికి: పోస్టల్ రసీదు ఉంచుకోండి. చర్య తీసుకోకపోతే, తదుపరి దశ అఫిడవిట్‌తో మేజిస్ట్రేట్‌కు దరఖాస్తు.`,
    },
  },
  {
    key: "more-time", kind: "reply", sources: [BNSS_ARREST],
    title: { en: "First reply to a notice, asking for more time", te: "నోటీసుకు తొలి జవాబు, గడువు కోరుతూ" },
    body: {
      en: `To
[Officer or advocate who sent the notice]
[Address]

Date: [Date]

Subject: Your notice no. [number], dated [date]

Sir or Madam,

We received your notice on [date].

We are collecting the papers needed to give a full answer. Please give us time until [date], and send us copies of the papers your notice relies on: [list them].

This letter is not an admission of anything in the notice. All our rights are kept.

Yours faithfully,
[Signature, name and post]

For the lawyer: send this before the last day in the notice, and keep proof of sending. Do not use it for a police notice to appear (BNSS section 35(3)). A person who does not follow that notice can be arrested, so go on the date, or let the lawyer ask for another date in writing before it.`,
      te: `[నోటీసు పంపిన అధికారి లేదా న్యాయవాది] గారికి
[చిరునామా]

తేదీ: [తేదీ]

విషయం: మీ నోటీసు నం. [నంబర్], తేదీ [తేదీ]

అయ్యా / అమ్మా,

మీ నోటీసు [తేదీ]న మాకు అందింది.

పూర్తి జవాబు ఇవ్వడానికి అవసరమైన పత్రాలు సేకరిస్తున్నాం. దయచేసి [తేదీ] వరకు గడువు ఇవ్వండి. మీ నోటీసుకు ఆధారమైన పత్రాల కాపీలు పంపండి: [జాబితా].

ఈ లేఖ నోటీసులోని ఏ విషయాన్నీ అంగీకరించినట్లు కాదు. మా హక్కులన్నీ అలాగే ఉంటాయి.

ఇట్లు,
[సంతకం, పేరు, బాధ్యత]

న్యాయవాదికి: నోటీసులోని చివరి తేదీకి ముందే పంపి, పంపినట్లు ఆధారం ఉంచుకోండి. పోలీసుల ముందు హాజరు కావాలనే నోటీసుకు (BNSS సెక్షన్ 35(3)) దీన్ని వాడవద్దు. ఆ నోటీసును పాటించని వ్యక్తిని అరెస్టు చేయవచ్చు. కాబట్టి ఆ తేదీన వెళ్లాలి, లేదా న్యాయవాది ముందుగానే రాతపూర్వకంగా వేరే తేదీ అడగాలి.`,
    },
  },
  {
    key: "fake-video", kind: "form", sources: ["https://www.khaitanco.com/thought-leadership/MeitY-notifies-the-IT-Amendment-Rules-2026"],
    title: { en: "Complaint about a fake video or false post", te: "నకిలీ వీడియో లేదా తప్పుడు పోస్ట్‌పై ఫిర్యాదు" },
    body: {
      en: `To
The Grievance Officer
[Name of the app or website]

Date: [Date]

Subject: Fake content about [name], please remove it

Sir or Madam,

I am [name], [the person shown / writing for the person shown, with their consent].

Link: [full link]
Account: [name of the account]
First seen: [date and time]

This is false because: [say in one or two lines what is fake. For example: the voice is not of this person; the video was made by computer; the words were never said].
Proof: [link to the original video, or our fact check number FC-]

Please remove it, keep its records for the police, and tell me in writing what you did.

[Signature or name, email and mobile]

For the lawyer: under the IT Rules as changed in February 2026, a platform must settle a user's complaint within 7 days, and act within 3 hours of a court or government order. Save the link and a screenshot before you complain, because the post may disappear. For a crime, also complain to the cyber crime police.`,
      te: `గ్రీవెన్స్ ఆఫీసర్ గారికి
[యాప్ లేదా వెబ్‌సైట్ పేరు]

తేదీ: [తేదీ]

విషయం: [పేరు] గురించి నకిలీ కంటెంట్, తొలగించమని వినతి

అయ్యా / అమ్మా,

నేను [పేరు], [ఇందులో చూపిన వ్యక్తిని / ఆ వ్యక్తి అంగీకారంతో వారి తరపున రాస్తున్నాను].

లింక్: [పూర్తి లింక్]
ఖాతా: [ఖాతా పేరు]
మొదట చూసింది: [తేదీ, సమయం]

ఇది అబద్ధం, ఎందుకంటే: [ఏది నకిలీయో ఒకటి రెండు వాక్యాల్లో రాయండి. ఉదాహరణకు: గొంతు ఈ వ్యక్తిది కాదు; వీడియోను కంప్యూటర్‌తో తయారు చేశారు; ఈ మాటలు ఎప్పుడూ అనలేదు].
ఆధారం: [అసలు వీడియో లింక్, లేదా మన ఫ్యాక్ట్ చెక్ నంబర్ FC-]

దీన్ని తొలగించండి, పోలీసుల కోసం దాని రికార్డులు భద్రపరచండి, తీసుకున్న చర్యను రాతపూర్వకంగా తెలియజేయండి.

[సంతకం లేదా పేరు, ఈమెయిల్, మొబైల్]

న్యాయవాదికి: 2026 ఫిబ్రవరిలో మారిన IT నియమాల ప్రకారం వినియోగదారు ఫిర్యాదును 7 రోజుల్లోపు పరిష్కరించాలి; కోర్టు లేదా ప్రభుత్వ ఆదేశంపై 3 గంటల్లోపు చర్య తీసుకోవాలి. పోస్ట్ కనిపించకుండా పోవచ్చు కాబట్టి, ఫిర్యాదుకు ముందే లింక్, స్క్రీన్‌షాట్ భద్రపరచండి. నేరమైతే సైబర్ క్రైమ్ పోలీసులకు కూడా ఫిర్యాదు చేయండి.`,
    },
  },
  {
    key: "election-complaint", kind: "form", sources: [MCC, "https://pib.gov.in/PressReleasePage.aspx?PRID=2240566"],
    title: { en: "Complaint about breaking the election code", te: "ఎన్నికల నియమావళి ఉల్లంఘనపై ఫిర్యాదు" },
    body: {
      en: `To
The Returning Officer (or District Election Officer)
[Constituency or district]

Date: [Date], time: [time]

Subject: Complaint about breaking the Model Code of Conduct

Sir or Madam,

On [date] at [time], at [exact place], [say what happened, in two or three lines].

Who did it: [name and party, if known]
Proof: [photos, video, names of people who saw it]

This breaks the Model Code of Conduct. Please send a team now, take action, and give me a receipt for this complaint.

Yours faithfully,
[Signature, name, post and mobile]

Fast ways to complain: the cVIGIL app, with a photo or video from the place, or phone 1950.`,
      te: `రిటర్నింగ్ ఆఫీసర్ (లేదా జిల్లా ఎన్నికల అధికారి) గారికి
[నియోజకవర్గం లేదా జిల్లా]

తేదీ: [తేదీ], సమయం: [సమయం]

విషయం: ఎన్నికల ప్రవర్తనా నియమావళి ఉల్లంఘనపై ఫిర్యాదు

అయ్యా / అమ్మా,

[తేదీ]న [సమయం]కు [ఖచ్చితమైన స్థలం]లో [ఏమి జరిగిందో రెండు మూడు వాక్యాల్లో రాయండి].

చేసిన వారు: [తెలిస్తే పేరు, పార్టీ]
ఆధారాలు: [ఫోటోలు, వీడియో, చూసిన వారి పేర్లు]

ఇది ఎన్నికల ప్రవర్తనా నియమావళి ఉల్లంఘన. వెంటనే బృందాన్ని పంపి, చర్య తీసుకుని, ఈ ఫిర్యాదుకు రసీదు ఇవ్వండి.

ఇట్లు,
[సంతకం, పేరు, బాధ్యత, మొబైల్]

త్వరగా ఫిర్యాదు చేయడానికి: అక్కడి ఫోటో లేదా వీడియోతో cVIGIL యాప్, లేదా 1950కి ఫోన్.`,
    },
  },
];
