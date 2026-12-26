/* Names and groups of the slide templates. The slides themselves come from scripts/slides (see build.mjs there). */

export const slideGroups = {
  press: "Press meets",
  evidence: "Numbers and proof",
  policy: "Policy",
  meetings: "Meetings and training",
  wings: "Party wings and posts",
  campaign: "Campaign and elections",
  events: "Events and closing",
} as const;
export type SlideGroup = keyof typeof slideGroups;

const names: Record<SlideGroup, Record<string, string>> = {
  press: {
    "press-cover": "Press meet cover", "press-standby": "Starting shortly", "press-speakers": "Today’s speakers", "press-backdrop": "Backdrop behind the speaker",
    "press-headline": "Main message", "press-points": "Three key points", "press-timeline": "What happened, and when", "press-claim-fact": "The claim and the fact",
    "press-promise": "Promised and done", "press-demands": "Our demands", "press-questions": "Questions to the government", "press-quote": "Quote", "press-qa": "Your questions", "press-contact": "Media contact",
    "press-urgent": "Urgent statement", "press-then-now": "Then and now", "press-letter": "The letter we sent", "press-next": "What we will do next", "press-reply": "Our reply to an allegation", "press-invite": "Press meet invitation",
    "press-official": "Our official voice", "protest-call": "Protest announcement", "peace-appeal": "Appeal for peace and calm", condemn: "Condemning an attack", "debate-invite": "Invitation to a public debate",
    "protest-day": "Protest day count", solidarity: "Support for another group’s protest", "week-news": "This week’s main news", "press-kit": "Photos, videos and documents for the press",
  },
  evidence: {
    "big-number": "One big number", "three-numbers": "Three numbers", "bar-chart": "Bar chart", "line-chart": "Line chart", "share-chart": "Where each rupee goes", "data-table": "Table",
    "before-after": "Before and after", document: "Document as proof", "two-places": "Two places compared", survey: "Survey results", "rti-reply": "RTI question and reply", "photo-grid": "Four photos",
    "district-map": "Map of the districts", "mandal-map": "Map of the mandals", "village-map": "Map of the villages", "one-district": "Map of one district with mandals",
    "problem-days": "Calendar of problem days", "cause-tree": "Reasons behind a problem", "event-chain": "Chain of events",
  },
  policy: {
    divider: "Section start", "problem-plan": "Problem, cause, solution", "policy-page": "Policy on one page", "who-benefits": "Who benefits", roadmap: "100 days to five years", budget: "Cost and funding",
    promise: "Our promise", "photo-text": "People’s words with photo", "photo-full": "Full photo", video: "Video",
    manifesto: "Promises at a glance", "how-to-apply": "How to get a benefit", "today-our-way": "Today and our way", "policy-faq": "People’s questions, our answers",
  },
  meetings: {
    "meeting-cover": "Meeting cover", agenda: "Agenda", progress: "Progress", options: "Decision to take", "team-chart": "Team structure", actions: "Who does what, by when", training: "Training steps", "dos-donts": "Do and do not",
    decisions: "Decisions taken", strengths: "Strengths and gaps", quiz: "Training question", expenses: "Programme expenses",
    "party-values": "Values and code of conduct", "member-drive": "Membership drive by mandal", "social-rules": "Social media rules", feedback: "What went well, what to improve",
    "party-levels": "Party structure, booth to state", "office-bearers": "New office bearers", pledge: "Pledge", "post-duties": "Duties of one post", "month-plan": "Monthly calendar", "help-desk": "Whom to contact",
    "speak-well": "Speaking in public", "angry-question": "Answering an angry question", "form-booth": "Forming a booth committee", "district-targets": "District targets this month", "best-team": "Best team of the month",
    "ground-rules": "Ground rules for a meeting", "control-room": "Using the control room", "report-problem": "Reporting a citizen’s problem", "before-forward": "Check before you forward", "women-safety": "Respect and safety of women",
    "inside-complaint": "Complaint inside the party", "training-calendar": "Training calendar", certificate: "Training certificate",
    "data-safe": "Keeping members’ details safe", "lead-meeting": "Leading a village meeting", "write-minutes": "Writing the minutes", "phone-camera": "Good photos and videos on a phone",
    "talk-reporter": "Talking to a reporter", "welcome-volunteer": "Welcoming a new volunteer", "settle-dispute": "Settling a dispute", "join-online": "Joining an online meeting",
    "phone-safety": "Phone and password safety", "member-ideas": "Ideas from members", "vote-result": "Voting on a proposal", handover: "Handover of a post", "useful-words": "Useful words explained",
    "post-examples": "Good and bad social media posts",
  },
  wings: {
    "wing-levels": "One wing at a glance", "farmers-wing": "Farmers’ Wing", "youth-wing": "Youth Wing", "students-wing": "Students Wing", "womens-wing": "Women’s Wing", "legal-wing": "Legal Wing",
    "it-wing": "IT Wing", "social-wing": "Social Media Wing", "nri-wing": "NRI Wing", "nine-zones": "The nine zones and their districts", "posts-filled": "Posts filled and vacant",
    "wing-report": "Monthly report of one wing", "wing-year": "Year calendar of one wing", "wings-together": "Wings working together", "apply-post": "How to apply for a post",
    "first-month": "A new village leader’s first 30 days", "five-villages": "A group of five villages", "team-health": "Green, yellow and red teams",
  },
  campaign: {
    constituency: "Constituency at a glance", candidate: "Introduce the candidate", "booth-plan": "Booth plan", "week-plan": "This week’s programme",
    yatra: "Yatra route", "voter-check": "Check your name on the voters’ list", "help-us": "How you can help", "days-to-go": "Days to go",
    "door-script": "One minute at the door", "poll-duties": "Polling day duties", "how-to-vote": "How to vote", "village-team": "Village volunteer team",
    "thirty-days": "30-day campaign plan", "count-duties": "Counting day duties", material: "Campaign material",
    "why-us": "Why vote for us", "code-of-conduct": "Model Code of Conduct", "vehicle-route": "Campaign vehicle route", "street-meetings": "Street meeting plan", "vote-documents": "Identity for voting",
    "past-votes": "Votes in past elections", "phone-team": "Phone calling team", "poll-hours": "Votes hour by hour", "ec-complaint": "Complaint to the Election Commission", "result-thanks": "Result day thank you",
    "election-lessons": "Lessons after the election",
    "local-posts": "Posts in local elections", "election-dates": "Important election dates", "choose-candidates": "How our candidates are chosen", "candidate-list": "List of candidates",
    "nomination-day": "Nomination day", "candidate-day": "One day in the candidate’s diary", "leaders-tour": "Leaders’ tour", "seven-days": "Seven days before a public meeting", shifts: "Volunteer shifts",
    "booth-strength": "Booth strength", "booth-agent": "What a booth agent may and may not do", "five-homes": "Five homes each",
  },
  events: {
    "event-cover": "Public meeting cover", programme: "Programme", welcome: "Welcome a guest",
    "save-date": "Save the date", greeting: "Festival greeting", appreciation: "Thank a karyakarta", "new-members": "Welcome new members", "live-now": "Live now",
    "stage-plan": "Stage plan", "flag-hoisting": "Flag hoisting programme", "foundation-day": "Party foundation day", "party-launch": "Party launch", "national-day": "Republic Day and Independence Day",
    "leaders-join": "Welcome a leader", "joining-list": "Joining ceremony", "break-time": "Break", "next-event": "Next event",
    "starts-soon": "Programme starts in a few minutes", "name-strip": "Name strip for live video", "chief-guest": "Introducing the chief guest", "send-question": "Send your question",
    "volunteers-thanks": "Names of all volunteers, with thanks", "venue-map": "Venue map", "office-opening": "Opening of a party office",
    tribute: "Tribute", join: "Join us", thanks: "Thank you",
  },
};

export const slides = (Object.keys(names) as SlideGroup[]).flatMap((group) => Object.entries(names[group]).map(([id, name]) => ({ id, name, group })));

/** Ready sets, in the order they are shown. */
export const slideSets: { name: string; ids: string[] }[] = [
  { name: "Press meet", ids: ["press-standby", "press-cover", "press-headline", "press-points", "press-claim-fact", "document", "press-demands", "press-qa", "press-contact"] },
  { name: "Holding the government to account", ids: ["press-cover", "press-timeline", "press-promise", "bar-chart", "press-questions", "press-qa", "press-contact"] },
  { name: "Village visit report", ids: ["press-cover", "photo-grid", "photo-text", "survey", "rti-reply", "press-letter", "press-next", "press-contact"] },
  { name: "Policy launch", ids: ["press-cover", "big-number", "problem-plan", "policy-page", "who-benefits", "budget", "roadmap", "promise", "press-qa"] },
  { name: "Party meeting", ids: ["meeting-cover", "agenda", "progress", "options", "team-chart", "decisions", "actions"] },
  { name: "Training", ids: ["meeting-cover", "agenda", "training", "dos-donts", "video", "quiz", "thanks"] },
  { name: "Campaign review", ids: ["meeting-cover", "constituency", "progress", "strengths", "booth-plan", "week-plan", "decisions"] },
  { name: "Public meeting", ids: ["event-cover", "programme", "welcome", "photo-full", "promise", "join", "thanks"] },
];
