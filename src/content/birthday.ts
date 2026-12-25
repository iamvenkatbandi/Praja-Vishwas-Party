/* Words of the birthday greetings (/admin/birthday-wishes). The Telugu is a draft: a native speaker should check it. */

export const birthdayText = {
  te: {
    warm: "హృదయపూర్వక",
    heading: ["జన్మదిన", "శుభాకాంక్షలు"],
    party: "ప్రజా విశ్వాస్ పార్టీ",
    name: "నాయకుని పేరు",
    post: "పదవి, ప్రాంతం",
    wishes: [
      "మీరు ఆయురారోగ్యాలతో, సుఖసంతోషాలతో నిండు నూరేళ్లు వర్ధిల్లాలని మనస్ఫూర్తిగా కోరుకుంటున్నాం.",
      "ప్రజాసేవలో మీరు మరిన్ని విజయాలు సాధించాలని, మీ కుటుంబం సుఖసంతోషాలతో ఉండాలని కోరుకుంటున్నాం.",
      "ప్రజల కోసం మీరు చేస్తున్న కృషి మా అందరికీ స్ఫూర్తి. మీరు సంపూర్ణ ఆరోగ్యంతో ఉండాలని ఆకాంక్షిస్తున్నాం.",
    ],
  },
  en: {
    warm: "Wishing you a very",
    heading: ["Happy", "Birthday"],
    party: "Praja Vishwas Party",
    name: "Leader's name",
    post: "Post, place",
    wishes: [
      "May you be blessed with good health, happiness and a long life.",
      "We wish you many more successes in public service, and joy to you and your family.",
      "Your work for the people inspires us all. We wish you good health and strength in the year ahead.",
    ],
  },
} as const;

/** The name as it is written on a Telugu greeting: with గారు, unless the writer already ended it in a respectful form. */
export const respectful = (name: string) => (/[\u0C00-\u0C7F]/.test(name) && !/గార(ు|ికి)$/.test(name) ? `${name} గారు` : name);
