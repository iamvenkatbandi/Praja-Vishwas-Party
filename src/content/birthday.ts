/* Words of the birthday greetings (/admin/birthday-wishes). In wishes of three lines the middle line is shown large.
 * The Telugu is a draft: a native speaker should check it. */

export const birthdayText = {
  te: {
    warm: "హృదయపూర్వక",
    heading: ["జన్మదిన", "శుభాకాంక్షలు"],
    party: "ప్రజా విశ్వాస్ పార్టీ",
    name: "నాయకుని పేరు",
    post: "పదవి, ప్రాంతం",
    wishes: [
      "మీరు ఆయురారోగ్యాలతో, సుఖసంతోషాలతో\nనిండు నూరేళ్లు వర్ధిల్లాలని\nమనస్ఫూర్తిగా కోరుకుంటున్నాం",
      "ప్రజాసేవలో మీరు మరెన్నో\nఘన విజయాలు సాధించాలని\nహృదయపూర్వకంగా ఆకాంక్షిస్తున్నాం",
      "ప్రజల కోసం మీరు చేస్తున్న కృషి\nమా అందరికీ స్ఫూర్తి\nమీరు సంపూర్ణ ఆరోగ్యంతో ఉండాలని కోరుకుంటున్నాం",
    ],
  },
  en: {
    warm: "Wishing you a very",
    heading: ["Happy", "Birthday"],
    party: "Praja Vishwas Party",
    name: "Leader's name",
    post: "Post, place",
    wishes: [
      "Wishing you a life full of\nHealth, Happiness and Success\ntoday and in the years ahead",
      "May your service to the people bring\nMany More Victories\nand joy to you and your family",
      "Your work for the people\nInspires Us All\nWe wish you good health and strength",
    ],
  },
} as const;

/** The name as it is written on a Telugu greeting: with గారు, unless the writer already ended it in a respectful form. */
export const respectful = (name: string) => (/[\u0C00-\u0C7F]/.test(name) && !/గార(ు|ికి)$/.test(name) ? `${name} గారు` : name);
