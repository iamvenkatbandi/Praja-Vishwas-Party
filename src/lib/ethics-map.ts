import type { ItLevel } from "./it-map";
import { legalZones } from "./legal-map";
import { states } from "./places";
import type { UnitType } from "./types";

/** The Ethics and Discipline Committee's organisation map (Founder, 31 Dec 2026). It answers to the General Body, so only the Founder adds or changes its people, at every level. */

export const ethicsLevels: ItLevel[] = [
  {
    key: "state", name: "State", role: "Hears serious cases, and cases against district leaders", places: { AP: 1, TG: 1 }, one: "state", many: "states",
    jobs: [
      { people: 1, title: "State Ethics Chair", does: "A retired judge or senior lawyer." },
      { people: 2, title: "Members", seat: "State Ethics Member", does: "At least one is a woman." },
      { people: 2, title: "Outside citizens", seat: "State Outside Citizen", does: "Respected people who are not party members. At least one is a woman." },
      { people: 1, title: "State Ethics Secretary", does: "Keeps the dates and papers. No vote." },
      { people: 1, title: "State Settlement Guide", does: "Ends quarrels between leaders by talking. No vote." },
      { people: 1, title: "State Care Guide", does: "A woman who helps people who complain. No vote." },
    ],
  },
  {
    key: "district", name: "District", role: "Hears small cases only", places: { AP: states.AP.districts.length, TG: states.TG.districts.length }, one: "district", many: "districts",
    jobs: [
      { people: 1, title: "Ethics Panel Chair", does: "A lawyer, retired teacher or retired officer." },
      { people: 1, title: "Ethics Panel Member", does: "A woman, if the Chair is a man." },
      { people: 1, title: "Panel Outside Citizen", does: "A respected person who is not a party member." },
      { people: 1, title: "District Care Contact", does: "A woman who stays with the person who complained. No vote." },
    ],
    note: "The panel can give advice, ask for an apology or give a written warning. Until a district has its own panel, the state committee hears its cases.",
  },
  {
    key: "constituency", name: "Constituency", role: "Helps people to complain", places: { AP: 175, TG: 119 }, one: "constituency", many: "constituencies",
    jobs: [
      { people: 1, title: "Ethics Contact (woman)", does: "Helps a person write the complaint and sends it to the Complaints Desk the same day." },
      { people: 1, title: "Ethics Contact (man)", does: "Does the same work. They do not check facts or decide, and they tell no local leader." },
    ],
    note: "Both Contacts sit in every mandal once in 3 months, on a Listening Day.",
  },
];

/** The seats of a new team at one level; none where the committee has no post. */
export const ethicsSeatTitles = (type: UnitType) =>
  (ethicsLevels.find((l) => l.key === type)?.jobs ?? []).flatMap((j) => Array.from({ length: j.people }, () => j.seat ?? j.title));

/** The committee uses the Legal Wing's zones. Each zone has these three people; the Telugu titles are drafts. */
export const ethicsZoneJobs: { title: string; te: string }[] = [
  { title: "Zone Fact-Finder (woman)", te: "జోన్ వాస్తవ సేకరణ అధికారి (మహిళ)" },
  { title: "Zone Fact-Finder (man)", te: "జోన్ వాస్తవ సేకరణ అధికారి (పురుషుడు)" },
  { title: "Zone Rules Trainer", te: "జోన్ నియమాల శిక్షకులు" },
];
export const ethicsZoneSeat = (zone: string, job = ethicsZoneJobs[0].title) => `${job}, ${zone}`;
export const ethicsZoneSeats = legalZones.flatMap((z) => ethicsZoneJobs.map((j) => ethicsZoneSeat(z.name, j.title)));

export const ethicsPanels: { title: string; items: [string, string][] }[] = [
  { title: "From complaint to decision: 45 days", items: [["Day 1", "The complaint gets a number"], ["By day 7", "The desk checks if it belongs here"], ["By day 14", "The person gets a written notice and replies"], ["By day 30", "Fact-Finders meet both sides"], ["By day 45", "Hearing, and a written decision with reasons"], ["Urgent case", "The post can be paused within 48 hours, for 60 days at most. A pause is not a punishment"], ["Appeal", "Within 30 days, to the level above, heard by other people"]] },
  { title: "Who decides about whom", items: [["Member or local leader, small case", "District panel: advice, apology or warning"], ["Member or local leader, serious case", "State committee: suspend, remove from the post, or expel"], ["District and zone leaders", "State committee"], ["State and main leaders, wing presidents, candidates", "Main committee"], ["MLA, MP or other elected leader", "Main committee, after asking a lawyer"], ["Founding members", "Main committee. The Founder can block an expulsion"], ["The President", "Main committee reports to the General Body. Removal needs a secret ballot of all paid members"], ["A person on an ethics committee", "Main committee, without that person. Removal needs two-thirds of the General Body"]] },
  { title: "Three steps of punishment", items: [["1. Warning", "A small or first mistake"], ["2. Suspension", "Up to 6 months"], ["3. Expulsion", "Bribes, violence, sexual harassment or hate speech"], ["Always first", "A written notice and a hearing"]] },
  { title: "The code of conduct", items: [["Money", "No bribe, and no money for a post or a ticket. Never collect money without a receipt"], ["Voters", "No cash, liquor or gifts"], ["People", "No violence, threats, sexual harassment or hate against any religion, caste, region or language"], ["Words", "No false news, and respectful words online"], ["Honesty", "Tell the party about your assets and any criminal case"], ["Disputes", "Party disputes go to the party first. Crimes go to the police"], ["Complaints", "Never harm a person who complained"]] },
  { title: "Who can sit on this committee", items: [["No other post", "Nobody here holds any other party post"], ["No ticket", "Nobody here contests an election while in the post"], ["Women", "At least 2 on the main and state committees, 1 on every district panel"], ["Fixed term", "3 years, and 2 terms at most"], ["Steps aside", "If the case is about a relative, friend or rival. A reserve member sits in"]] },
  { title: "When a quarrel can be settled by talking", items: [["Yes", "Rude words, credit for work, a seat on the stage, who leads a programme"], ["Never", "Money, violence, threats, sexual harassment or hate speech"], ["Both agree", "Nobody is forced to settle"], ["15 days", "If there is no agreement, the case goes to a hearing"]] },
  { title: "At election time", items: [["Within 24 hours", "The Election Watch Team looks at every complaint"], ["Proof first", "Photos, videos and names of witnesses are saved"], ["Serious case", "The person is kept away from the campaign"], ["Lawyer told", "The Committee Lawyer says if the police or the Election Commission must know"]] },
  { title: "Habits that keep it strong", items: [["Check your case", "Call with the number and hear where the case is"], ["Safety call", "After 30 and 90 days, to see that no one is troubling the person"], ["Yearly promise", "Every leader signs the code again each January"], ["Assets paper", "Top leaders write down assets and court cases every year"], ["Test complaint", "Twice a year, to see if the desk answers"], ["Conflict paper", "Signed before each case: not a friend or rival"], ["Lesson of the month", "One proved mistake explained to all leaders, without names"], ["Clean post check", "No post or ticket without asking about proved cases"], ["Yearly outside check", "A retired judge from outside reads 20 closed cases"]] },
  { title: "When it is a crime", items: [["Police first", "The committee never replaces the police or a court"], ["No pressure", "Nobody in the party asks a person to take back a police complaint"], ["Sexual crime against a child", "The police must be told. This is the law"], ["Danger now", "Call 112"]] },
  { title: "What goes to someone else", items: [["Public Grievance Wing", "Problems with a government office"], ["Internal Election Authority", "Disputes about a party election"], ["Finance and Audit Committee", "Checking the party's accounts"], ["Legal Wing", "Court cases. It does not advise the committee on a member's case"], ["Fact Check Wing", "False news from outside the party"]] },
];
