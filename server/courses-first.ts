import type { Bi, Course, Lesson, Question } from "@/lib/courses";

/*
 * The courses of the plan (31 December 2026), put in once as drafts. After that the Training Team changes them in the
 * control room, and this file is not read again. The Telugu words are drafts until a native speaker has read them.
 * "Introduction to Politics" is a school lesson, not a campaign: it praises and blames no party and no leader, and it
 * gives no number of seats, because those change when the seats are drawn again.
 */

type Opt = [en: string, te: string];
/** The right answer is written first here. Its place is then turned, so that it is not always the first one. */
let turn = 0;
const q = (id: string, en: string, te: string, right: Opt, ...wrong: Opt[]): Question => {
  const all = [right, ...wrong].map(([a, b]): Bi => ({ en: a, te: b }));
  const at = turn++ % all.length;
  const options = all.slice(1);
  options.splice(at, 0, all[0]);
  return { id, q: { en, te }, options, answer: at };
};

const lesson = (n: number, minutes: number, title: Opt, about: Opt, questions: Question[]): Lesson => ({
  id: `politics-${n}`, title: { en: title[0], te: title[1] }, about: { en: about[0], te: about[1] }, minutes, video: {}, questions,
});

const politics = (): Lesson[] => [
  lesson(1, 5, ["What is politics?", "రాజకీయం అంటే ఏమిటి?"],
    ["Politics is how people who live together decide things for everyone: water, roads, schools, safety.", "కలిసి జీవించే ప్రజలు నీరు, రోడ్లు, బడులు, భద్రత వంటి విషయాల్లో అందరి కోసం నిర్ణయాలు తీసుకునే పద్ధతే రాజకీయం."], [
      q("p1a", "What is politics, in simple words?", "సులభంగా చెప్పాలంటే, రాజకీయం అంటే ఏమిటి?", ["How people decide things for everyone", "అందరి కోసం ప్రజలు నిర్ణయాలు తీసుకునే పద్ధతి"], ["Only fighting an election", "ఎన్నికల్లో పోటీ చేయడం మాత్రమే"], ["A job only for leaders", "నాయకులకు మాత్రమే చెందిన పని"]),
      q("p1b", "Which of these is decided through politics?", "వీటిలో ఏది రాజకీయ నిర్ణయాల ద్వారా జరుగుతుంది?", ["Where a new road is built", "కొత్త రోడ్డు ఎక్కడ వేయాలో"], ["The time of sunrise", "సూర్యుడు ఉదయించే సమయం"], ["The name of your child", "మీ బిడ్డ పేరు"]),
      q("p1c", "In a democracy, where does the power of the government come from?", "ప్రజాస్వామ్యంలో ప్రభుత్వానికి అధికారం ఎవరి నుండి వస్తుంది?", ["From the people", "ప్రజల నుండి"], ["From rich families", "ధనిక కుటుంబాల నుండి"], ["From the police", "పోలీసుల నుండి"]),
    ]),
  lesson(2, 6, ["Our Constitution", "మన రాజ్యాంగం"],
    ["The highest law of India: our rights, our duties, and the limits on every government.", "భారతదేశ అత్యున్నత చట్టం: మన హక్కులు, మన విధులు, ప్రతి ప్రభుత్వానికి ఉన్న హద్దులు."], [
      q("p2a", "What is the highest law of India?", "భారతదేశంలో అత్యున్నత చట్టం ఏది?", ["The Constitution", "రాజ్యాంగం"], ["The order of a minister", "మంత్రి ఆదేశం"], ["The rules of a party", "ఒక పార్టీ నియమాలు"]),
      q("p2b", "From which day has our Constitution been in force?", "మన రాజ్యాంగం ఏ రోజు నుండి అమలులోకి వచ్చింది?", ["26 January 1950", "1950 జనవరి 26"], ["15 August 1947", "1947 ఆగస్టు 15"], ["2 October 1950", "1950 అక్టోబర్ 2"]),
      q("p2c", "Who was the chairman of the committee that drafted the Constitution?", "రాజ్యాంగ ముసాయిదా కమిటీ అధ్యక్షుడు ఎవరు?", ["Dr B. R. Ambedkar", "డాక్టర్ బి. ఆర్. అంబేద్కర్"], ["Mahatma Gandhi", "మహాత్మా గాంధీ"], ["Sardar Vallabhbhai Patel", "సర్దార్ వల్లభభాయ్ పటేల్"]),
    ]),
  lesson(3, 6, ["Who does what", "ఎవరి పని ఏమిటి"],
    ["The Central government, the State government and the local bodies each have their own work.", "కేంద్ర ప్రభుత్వం, రాష్ట్ర ప్రభుత్వం, స్థానిక సంస్థలు: ఒక్కొక్కరికి తమ సొంత పనులు ఉన్నాయి."], [
      q("p3a", "Who looks after the defence of the country?", "దేశ రక్షణను ఎవరు చూసుకుంటారు?", ["The Central government", "కేంద్ర ప్రభుత్వం"], ["The Gram Panchayat", "గ్రామ పంచాయతీ"], ["The Municipality", "మునిసిపాలిటీ"]),
      q("p3b", "Who runs the police of a State?", "రాష్ట్ర పోలీసు శాఖ ఎవరి కింద పనిచేస్తుంది?", ["The State government", "రాష్ట్ర ప్రభుత్వం"], ["The Gram Panchayat", "గ్రామ పంచాయతీ"], ["The Election Commission", "ఎన్నికల సంఘం"]),
      q("p3c", "A street light in your village does not work. Whom do you ask first?", "మీ గ్రామంలో వీధి దీపం వెలగడం లేదు. ముందుగా ఎవరిని అడగాలి?", ["The Gram Panchayat", "గ్రామ పంచాయతీని"], ["The Prime Minister", "ప్రధానమంత్రిని"], ["The High Court", "హైకోర్టును"]),
    ]),
  lesson(4, 7, ["The people we elect", "మనం ఎన్నుకునే ప్రతినిధులు"],
    ["Ward member, Sarpanch, councillor, MLA and MP: whom we elect and what each one can do for us.", "వార్డు సభ్యుడు, సర్పంచ్, కౌన్సిలర్, ఎమ్మెల్యే, ఎంపీ: మనం ఎవరిని ఎన్నుకుంటాం, వారు మన కోసం ఏమి చేయగలరు."], [
      q("p4a", "Who makes laws in the Legislative Assembly of our State?", "మన రాష్ట్ర శాసనసభలో చట్టాలు చేసేది ఎవరు?", ["MLAs", "ఎమ్మెల్యేలు"], ["Sarpanches", "సర్పంచ్‌లు"], ["Collectors", "కలెక్టర్లు"]),
      q("p4b", "Whom do the voters of a constituency elect to the Lok Sabha?", "లోక్‌సభకు నియోజకవర్గ ఓటర్లు ఎవరిని ఎన్నుకుంటారు?", ["An MP", "ఎంపీని"], ["An MLA", "ఎమ్మెల్యేని"], ["A Collector", "కలెక్టర్‌ను"]),
      q("p4c", "Who becomes the Chief Minister of a State?", "రాష్ట్ర ముఖ్యమంత్రి ఎవరు అవుతారు?", ["The leader who has the support of most MLAs", "ఎక్కువ మంది ఎమ్మెల్యేల మద్దతు ఉన్న నాయకుడు"], ["The oldest MLA", "వయసులో అందరికంటే పెద్ద ఎమ్మెల్యే"], ["The officer with the highest rank", "అత్యున్నత హోదా ఉన్న అధికారి"]),
    ]),
  lesson(5, 6, ["Laws and budgets", "చట్టాలు, బడ్జెట్"],
    ["How a bill becomes a law, where the government's money comes from, and how it is spent.", "బిల్లు చట్టంగా ఎలా మారుతుంది, ప్రభుత్వ డబ్బు ఎక్కడి నుండి వస్తుంది, ఎలా ఖర్చవుతుంది."], [
      q("p5a", "What is a bill?", "బిల్లు అంటే ఏమిటి?", ["A proposal for a new law", "కొత్త చట్టం కోసం చేసే ప్రతిపాదన"], ["A tax receipt", "పన్ను రసీదు"], ["The order of a court", "కోర్టు ఉత్తర్వు"]),
      q("p5b", "What is the State budget?", "రాష్ట్ర బడ్జెట్ అంటే ఏమిటి?", ["The yearly plan of the State's income and spending", "రాష్ట్ర ఆదాయం, ఖర్చుల వార్షిక ప్రణాళిక"], ["A list of voters", "ఓటర్ల జాబితా"], ["A loan for a minister", "మంత్రికి ఇచ్చే రుణం"]),
      q("p5c", "Whose money does the government spend?", "ప్రభుత్వం ఖర్చు చేసేది ఎవరి డబ్బు?", ["The people's money", "ప్రజల డబ్బు"], ["The ruling party's money", "అధికార పార్టీ డబ్బు"], ["The Chief Minister's own money", "ముఖ్యమంత్రి సొంత డబ్బు"]),
    ]),
  lesson(6, 7, ["Your vote", "మీ ఓటు"],
    ["Who can vote, how to get your name on the list, and why the vote is secret and cannot be sold.", "ఎవరు ఓటు వేయవచ్చు, జాబితాలో పేరు ఎలా చేర్చుకోవాలి, ఓటు ఎందుకు రహస్యం, ఎందుకు అమ్మకూడదు."], [
      q("p6a", "From what age can an Indian citizen vote?", "భారత పౌరులు ఏ వయసు నుండి ఓటు వేయవచ్చు?", ["18 years", "18 సంవత్సరాలు"], ["21 years", "21 సంవత్సరాలు"], ["25 years", "25 సంవత్సరాలు"]),
      q("p6b", "What must you have done before you can vote?", "ఓటు వేయాలంటే ముందుగా ఏమి చేసి ఉండాలి?", ["Have your name on the voter list", "ఓటర్ల జాబితాలో మీ పేరు ఉండాలి"], ["Join a party", "ఒక పార్టీలో చేరాలి"], ["Pay a fee", "రుసుము చెల్లించాలి"]),
      q("p6c", "Somebody offers you money for your vote. What does the law say?", "మీ ఓటుకు డబ్బు ఇస్తామని ఎవరైనా అంటే చట్టం ఏమంటుంది?", ["Giving and taking are both offences", "ఇవ్వడం, తీసుకోవడం రెండూ నేరమే"], ["Only giving is an offence", "ఇవ్వడం మాత్రమే నేరం"], ["It is allowed in a village", "గ్రామాల్లో అయితే అనుమతి ఉంది"]),
    ]),
  lesson(7, 7, ["How an election runs", "ఎన్నికలు ఎలా జరుగుతాయి"],
    ["From the announcement to the result: nomination papers, campaign, the voting day and the count.", "ప్రకటన నుండి ఫలితం వరకు: నామినేషన్ పత్రాలు, ప్రచారం, పోలింగ్ రోజు, ఓట్ల లెక్కింపు."], [
      q("p7a", "Who conducts the elections to the Lok Sabha and the Assembly?", "లోక్‌సభ, శాసనసభ ఎన్నికలను ఎవరు నిర్వహిస్తారు?", ["The Election Commission of India", "భారత ఎన్నికల సంఘం"], ["The ruling party", "అధికార పార్టీ"], ["The State police", "రాష్ట్ర పోలీసులు"]),
      q("p7b", "What is a nomination paper for?", "నామినేషన్ పత్రం దేనికి?", ["To stand as a candidate", "అభ్యర్థిగా పోటీ చేయడానికి"], ["To add a voter", "ఓటరును చేర్చడానికి"], ["To complain about a road", "రోడ్డు గురించి ఫిర్యాదు చేయడానికి"]),
      q("p7c", "When must the public campaign stop?", "బహిరంగ ప్రచారం ఎప్పుడు ఆగిపోవాలి?", ["48 hours before voting ends", "పోలింగ్ ముగియడానికి 48 గంటల ముందు"], ["When the result is declared", "ఫలితం ప్రకటించినప్పుడు"], ["It never has to stop", "ఎప్పుడూ ఆగనవసరం లేదు"]),
    ]),
  lesson(8, 6, ["What a political party is", "రాజకీయ పార్టీ అంటే ఏమిటి"],
    ["Why people form parties, what a manifesto is, and what members do between elections.", "ప్రజలు పార్టీలను ఎందుకు ఏర్పాటు చేస్తారు, మేనిఫెస్టో అంటే ఏమిటి, ఎన్నికల మధ్య సభ్యులు ఏమి చేస్తారు."], [
      q("p8a", "What is a political party?", "రాజకీయ పార్టీ అంటే ఏమిటి?", ["People who join together for shared public goals", "ఉమ్మడి ప్రజా లక్ష్యాల కోసం కలిసిన ప్రజలు"], ["An office of the government", "ఒక ప్రభుత్వ కార్యాలయం"], ["A company that sells things", "వస్తువులు అమ్మే సంస్థ"]),
      q("p8b", "What is a manifesto?", "మేనిఫెస్టో అంటే ఏమిటి?", ["A party's written promises and plans", "పార్టీ రాతపూర్వకంగా ఇచ్చే హామీలు, ప్రణాళికలు"], ["The list of voters", "ఓటర్ల జాబితా"], ["The result of an election", "ఎన్నికల ఫలితం"]),
      q("p8c", "What should the members of a party do between elections?", "ఎన్నికలు లేనప్పుడు పార్టీ సభ్యులు ఏమి చేయాలి?", ["Listen to people and help with their problems", "ప్రజల మాట విని, వారి సమస్యలకు సాయం చేయాలి"], ["Nothing until the next election", "తదుపరి ఎన్నికల వరకు ఏమీ చేయనవసరం లేదు"], ["Collect money from shops", "దుకాణాల నుండి డబ్బు వసూలు చేయాలి"]),
    ]),
  lesson(9, 6, ["Clean politics", "స్వచ్ఛ రాజకీయం"],
    ["No money for votes, no hate, no false news. How to stay clean, and where to complain.", "ఓటుకు డబ్బు లేదు, ద్వేషం లేదు, తప్పుడు వార్తలు లేవు. స్వచ్ఛంగా ఎలా ఉండాలి, ఎక్కడ ఫిర్యాదు చేయాలి."], [
      q("p9a", "A message on your phone may be false. What do you do first?", "మీ ఫోన్‌కు వచ్చిన సందేశం అబద్ధం కావచ్చు. ముందుగా ఏమి చేయాలి?", ["Check it before sending it on", "ఇతరులకు పంపే ముందు నిజమో కాదో సరిచూడాలి"], ["Send it to every group", "అన్ని గ్రూపులకు పంపాలి"], ["Add your own words to it", "దానికి మీ సొంత మాటలు చేర్చాలి"]),
      q("p9b", "May a candidate ask for votes in the name of religion or caste?", "మతం లేదా కులం పేరుతో అభ్యర్థి ఓట్లు అడగవచ్చా?", ["No, the law does not allow it", "లేదు, చట్టం అనుమతించదు"], ["Yes, in a village", "అవును, గ్రామాల్లో అడగవచ్చు"], ["Yes, on the last day", "అవును, చివరి రోజున అడగవచ్చు"]),
      q("p9c", "What is a clean way to win support?", "మద్దతు పొందడానికి స్వచ్ఛమైన మార్గం ఏది?", ["Good work and honest words", "మంచి పని, నిజాయితీ గల మాటలు"], ["Gifts before the voting day", "పోలింగ్ రోజుకు ముందు కానుకలు"], ["Fear", "భయపెట్టడం"]),
    ]),
  lesson(10, 5, ["How you can take part", "మీరు ఎలా పాల్గొనవచ్చు"],
    ["Vote, go to the Gram Sabha or ward meeting, ask questions, help neighbours, and stand for election.", "ఓటు వేయండి, గ్రామసభకు లేదా వార్డు సమావేశానికి వెళ్లండి, ప్రశ్నలు అడగండి, పొరుగువారికి సాయం చేయండి, ఎన్నికల్లో పోటీ చేయండి."], [
      q("p10a", "Who can attend the Gram Sabha?", "గ్రామసభలో ఎవరు పాల్గొనవచ్చు?", ["Every voter of the village", "గ్రామంలోని ప్రతి ఓటరు"], ["Only the ward members", "వార్డు సభ్యులు మాత్రమే"], ["Only members of a party", "పార్టీ సభ్యులు మాత్రమే"]),
      q("p10b", "How can you ask a government office for its records?", "ప్రభుత్వ కార్యాలయం నుండి సమాచారం ఎలా అడగవచ్చు?", ["With a Right to Information request", "సమాచార హక్కు దరఖాస్తు ద్వారా"], ["By paying an officer", "అధికారికి డబ్బు ఇచ్చి"], ["It is not possible", "అది సాధ్యం కాదు"]),
      q("p10c", "When can a citizen take part in public life?", "పౌరులు ప్రజా జీవితంలో ఎప్పుడు పాల్గొనవచ్చు?", ["All through the year", "ఏడాది పొడవునా"], ["Only on the voting day", "పోలింగ్ రోజున మాత్రమే"], ["Only after the age of 40", "40 ఏళ్ల తర్వాత మాత్రమే"]),
    ]),
];

/** More questions for the final test, beside the thirty above. */
const politicsBank = (): Question[] => [
  q("b1", "How long is the normal term of an Assembly?", "శాసనసభ సాధారణ పదవీకాలం ఎంత?", ["5 years", "5 సంవత్సరాలు"], ["4 years", "4 సంవత్సరాలు"], ["6 years", "6 సంవత్సరాలు"]),
  q("b2", "What is the lowest age to become an MLA?", "ఎమ్మెల్యే కావడానికి కనీస వయసు ఎంత?", ["25 years", "25 సంవత్సరాలు"], ["18 years", "18 సంవత్సరాలు"], ["30 years", "30 సంవత్సరాలు"]),
  q("b3", "What is NOTA on the voting machine?", "ఓటింగ్ యంత్రంలో నోటా అంటే ఏమిటి?", ["None of the above candidates", "పై అభ్యర్థుల్లో ఎవరూ కాదు"], ["The name of a party", "ఒక పార్టీ పేరు"], ["A second vote", "రెండో ఓటు"]),
  q("b4", "Who is allowed to know whom you voted for?", "మీరు ఎవరికి ఓటు వేశారో తెలుసుకునే హక్కు ఎవరికి ఉంది?", ["Nobody. The vote is secret", "ఎవరికీ లేదు. ఓటు రహస్యం"], ["The booth agent", "బూత్ ఏజెంట్‌కు"], ["The head of the family", "కుటుంబ పెద్దకు"]),
  q("b5", "Which form adds a new voter to the voter list?", "ఓటర్ల జాబితాలో కొత్త ఓటరును చేర్చే ఫారం ఏది?", ["Form 6", "ఫారం 6"], ["Form 16", "ఫారం 16"], ["Form 26", "ఫారం 26"]),
  q("b6", "What is the number of the voter helpline?", "ఓటరు హెల్ప్‌లైన్ నంబర్ ఏది?", ["1950", "1950"], ["108", "108"], ["112", "112"]),
  q("b7", "When does the Model Code of Conduct begin?", "ఎన్నికల ప్రవర్తనా నియమావళి ఎప్పుడు మొదలవుతుంది?", ["When the election is announced", "ఎన్నికల తేదీలు ప్రకటించినప్పుడు"], ["On the voting day", "పోలింగ్ రోజున"], ["After the result", "ఫలితం తర్వాత"]),
  q("b8", "Which body decides whether a law goes against the Constitution?", "ఒక చట్టం రాజ్యాంగానికి విరుద్ధమో కాదో ఎవరు నిర్ణయిస్తారు?", ["The Supreme Court and the High Courts", "సుప్రీంకోర్టు, హైకోర్టులు"], ["The Collector", "కలెక్టర్"], ["The Election Commission", "ఎన్నికల సంఘం"]),
  q("b9", "The government of a State needs the support of which house?", "రాష్ట్ర ప్రభుత్వానికి ఏ సభ మద్దతు అవసరం?", ["The Legislative Assembly", "శాసనసభ"], ["The Rajya Sabha", "రాజ్యసభ"], ["The Zilla Parishad", "జిల్లా పరిషత్"]),
  q("b10", "Who leads a Gram Panchayat?", "గ్రామ పంచాయతీకి ఎవరు నాయకత్వం వహిస్తారు?", ["The Sarpanch", "సర్పంచ్"], ["The MLA", "ఎమ్మెల్యే"], ["The Tahsildar", "తహసీల్దార్"]),
  q("b11", "Which of these is a fundamental right?", "వీటిలో ప్రాథమిక హక్కు ఏది?", ["Equality before the law", "చట్టం ముందు సమానత్వం"], ["A free vehicle", "ఉచిత వాహనం"], ["A post in the government", "ప్రభుత్వంలో పదవి"]),
  q("b12", "Which of these is a fundamental duty of a citizen?", "వీటిలో పౌరుల ప్రాథమిక విధి ఏది?", ["To respect the Constitution", "రాజ్యాంగాన్ని గౌరవించడం"], ["To join a party", "పార్టీలో చేరడం"], ["To praise the government", "ప్రభుత్వాన్ని పొగడడం"]),
  q("b13", "What does the opposition do in the Assembly?", "శాసనసభలో ప్రతిపక్షం ఏమి చేస్తుంది?", ["Asks questions and checks the government's work", "ప్రశ్నలు అడిగి, ప్రభుత్వ పనిని పరిశీలిస్తుంది"], ["Runs the police", "పోలీసు శాఖను నడుపుతుంది"], ["Counts the votes", "ఓట్లను లెక్కిస్తుంది"]),
  q("b14", "Which of these does a Municipality look after?", "వీటిలో మునిసిపాలిటీ చూసుకునే పని ఏది?", ["Cleaning the streets of a town", "పట్టణ వీధుల పారిశుద్ధ్యం"], ["Printing money", "కరెన్సీ ముద్రణ"], ["Guarding the border", "సరిహద్దు కాపలా"]),
  q("b15", "What does a candidate's affidavit tell the voters?", "అభ్యర్థి అఫిడవిట్ ఓటర్లకు ఏమి తెలియజేస్తుంది?", ["Property, debts, education and criminal cases", "ఆస్తులు, అప్పులు, చదువు, క్రిమినల్ కేసులు"], ["The names of their voters", "వారి ఓటర్ల పేర్లు"], ["The result of the election", "ఎన్నికల ఫలితం"]),
];

const plan: [level: Course["level"], title: Opt, about: Opt][] = [
  [1, ["Our Party", "మన పార్టీ"], ["Our aims, our values, and how the party is built from village to state.", "మన లక్ష్యాలు, విలువలు, గ్రామం నుండి రాష్ట్రం వరకు పార్టీ నిర్మాణం."]],
  [1, ["Code of Conduct", "ప్రవర్తనా నియమాలు"], ["What a member must do, and must never do.", "సభ్యులు చేయాల్సినవి, ఎప్పుడూ చేయకూడనివి."]],
  [2, ["Booth and Voter List Work", "బూత్, ఓటర్ల జాబితా పని"], ["Checking the voter list and running a booth team.", "ఓటర్ల జాబితాను సరిచూడడం, బూత్ బృందాన్ని నడపడం."]],
  [2, ["Leading a Village, Ward or Mandal Team", "గ్రామ, వార్డు, మండల బృందానికి నాయకత్వం"], ["Meetings, work plans and looking after people.", "సమావేశాలు, పని ప్రణాళికలు, బృంద సభ్యుల బాగోగులు."]],
  [2, ["Speaking in Public", "ప్రజల ముందు మాట్లాడడం"], ["A short, clear and honest speech.", "చిన్నగా, స్పష్టంగా, నిజాయితీగా మాట్లాడడం."]],
  [2, ["Social Media and False News", "సోషల్ మీడియా, తప్పుడు వార్తలు"], ["Posting with care, and checking before sharing.", "జాగ్రత్తగా పోస్ట్ చేయడం, పంచుకునే ముందు సరిచూడడం."]],
  [2, ["Helping People: Schemes and Complaints", "ప్రజలకు సాయం: పథకాలు, ఫిర్యాదులు"], ["Helping a family to use a scheme or write a complaint.", "పథకం పొందడానికి లేదా ఫిర్యాదు రాయడానికి కుటుంబాలకు సాయం చేయడం."]],
  [3, ["TV Debates and Press Meets", "టీవీ చర్చలు, విలేకరుల సమావేశాలు"], ["For spokespersons.", "అధికార ప్రతినిధుల కోసం."]],
  [3, ["How a Village, Town and Assembly Run", "గ్రామం, పట్టణం, శాసనసభ ఎలా నడుస్తాయి"], ["For people who are elected or want to be.", "ఎన్నికైన వారికి, ఎన్నిక కావాలనుకునే వారికి."]],
  [3, ["Candidates' Course", "అభ్యర్థుల కోర్సు"], ["Papers, spending rules and conduct. Only for the members who are chosen for it.", "పత్రాలు, ఖర్చు నియమాలు, ప్రవర్తన. దీనికి ఎంపికైన సభ్యులకు మాత్రమే."]],
  [3, ["Trainers' Course", "శిక్షకుల కోర్సు"], ["How to teach a class and use these lessons.", "తరగతి ఎలా నిర్వహించాలి, ఈ పాఠాలను ఎలా ఉపయోగించాలి."]],
];

export function firstCourses(): Course[] {
  turn = 0;
  const at = new Date().toISOString();
  const base = { status: "draft" as const, only: [], updatedAt: at, updatedBy: "Plan" };
  const words = ([en, te]: Opt): Bi => ({ en, te });
  return [
    {
      ...base, id: "introduction-to-politics", order: 1, level: 1, title: { en: "Introduction to Politics", te: "రాజకీయాలకు పరిచయం" },
      about: { en: "How our democracy works, in ten short lessons. It is for everybody, and it does not ask you to vote for anyone.", te: "మన ప్రజాస్వామ్యం ఎలా పనిచేస్తుందో పది చిన్న పాఠాల్లో తెలుసుకోండి. ఇది అందరికీ. ఎవరికి ఓటు వేయాలో ఇది చెప్పదు." },
      lessons: politics(), bank: politicsBank(),
    },
    ...plan.map(([level, title, about], i): Course => ({ ...base, id: `course-${i + 2}`, order: i + 2, level, title: words(title), about: words(about), lessons: [], bank: [] })),
  ];
}
