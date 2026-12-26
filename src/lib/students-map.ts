import type { ItLevel } from "./it-map";
import { legalZones } from "./legal-map";
import { states } from "./places";
import type { UnitType } from "./types";

/**
 * The Students Wing's organisation map (Founder, 26 Dec 2026): for students aged 18 and above. Below the constituency it reaches students in two ways:
 * in their college, and at home through the mandal and the village. People aged 18 to 35 who are not studying belong to the Youth Wing.
 */
export const studentsLevels: ItLevel[] = [
  {
    key: "state", name: "State", role: "The helpline and the departments", places: { AP: 1, TG: 1 }, one: "state", many: "states",
    jobs: [
      { people: 1, title: "State Students Head", does: "Leads the wing in the state and meets the education departments." },
      { people: 1, title: "Deputy Head", does: "Helps the State Students Head and stands in when needed." },
      { people: 1, title: "Fees in-charge", does: "Late fee money and scholarships." },
      { people: 1, title: "Hostels and buses in-charge", does: "Food, rooms and bus passes." },
      { people: 1, title: "Exams and careers in-charge", does: "Results, seats and internships." },
      { people: 1, title: "Safety and care in-charge", does: "Ragging, harassment and stress." },
      { people: 1, title: "Women students in-charge", does: "Guides the woman student in every district." },
      { people: 1, title: "Student helpline in-charge", does: "Answers students' calls in Telugu." },
      { people: 1, title: "College teams in-charge", does: "Tracks the colleges with no team." },
      { people: 1, title: "New voters in-charge", does: "Voter forms in every college." },
    ],
  },
  {
    key: "district", name: "District", role: "Starts and trains the college teams", places: { AP: states.AP.districts.length, TG: states.TG.districts.length }, one: "district", many: "districts",
    jobs: [
      { people: 1, title: "District Students Head", does: "Meets the Collector and the heads of colleges." },
      { people: 1, title: "Fees in-charge", does: "Collects late fee cases and takes them up together." },
      { people: 1, title: "Hostels and buses in-charge", does: "Visits problem hostels, if allowed." },
      { people: 1, title: "Exams and careers in-charge", does: "Job fairs and guidance." },
      { people: 1, title: "Safety and care in-charge", does: "Calls back the same day and keeps names private." },
      { people: 1, title: "Woman student", does: "Leads the women students of the district." },
      { people: 1, title: "College teams in-charge", does: "Starts the college teams and trains them." },
      { people: 1, title: "Talent and training in-charge", does: "Debates, sports and training camps." },
    ],
  },
  {
    key: "constituency", name: "Constituency", role: "Fees, hostels and voter forms", places: { AP: 175, TG: 119 }, one: "constituency", many: "constituencies",
    jobs: [
      { people: 1, title: "Students Coordinator", does: "Works with the constituency committee." },
      { people: 1, title: "Fees and hostels in-charge", does: "Goes to the office with the student." },
      { people: 1, title: "Woman student", does: "Brings women students into the wing." },
      { people: 1, title: "New voters in-charge", does: "Helps students fill the voter form. Never asks who they vote for." },
    ],
  },
  {
    // Colleges in the All India Survey on Higher Education 2022-23.
    key: "college", name: "College", role: "Where students study", places: { AP: 2591, TG: 2100 }, one: "college", many: "colleges", holders: "college leaders",
    jobs: [
      { people: 1, title: "College Student Leader", does: "The first person every student calls." },
      { people: 1, title: "Woman student", does: "Speaks for women students." },
      { people: 1, title: "Hostel student", does: "Speaks for hostel students." },
      { people: 1, title: "Day student", does: "Buses, passes and travel." },
      { people: 1, title: "First-year guide", does: "Helps new students settle." },
    ],
    note: "Start with the College Student Leader and grow to the team of 5. College teams are not counted in the full plan. One student in each class also shares news and problems; this is not a post.",
  },
  {
    key: "mandal", name: "Mandal", role: "Reaches students at home", places: { AP: 671, TG: 587 }, one: "mandal", many: "mandals",
    jobs: [
      { people: 1, title: "Mandal Students Coordinator", does: "Guides the village helpers." },
      { people: 1, title: "Woman student", does: "Meets the parents of girls." },
    ],
    note: "Every mandal holds a parents' meeting once in 3 months: scholarships, admissions and careers, explained in Telugu.",
  },
  {
    key: "village", name: "Village", role: "Closest to the family", places: { AP: 15431, TG: 10735 }, one: "village", many: "villages", holders: "village helpers",
    jobs: [{ people: 1, title: "Village Student Helper", does: "Helps students and parents with forms and last dates." }],
    note: "Village helpers are not counted in the full plan.",
  },
];

/** The seats of a new Students Wing team at one level. */
export const studentsSeatTitles = (type: UnitType | "college") =>
  (studentsLevels.find((l) => l.key === type)?.jobs ?? []).flatMap((j) => Array.from({ length: j.people }, () => j.seat ?? j.title));

/** The Students Wing uses the Legal Wing's zones. Each zone has a head, a University Coordinator and three Course Leads. */
export const studentsZoneSeat = (zone: string) => `Zone Students Head, ${zone}`;
export const universitySeat = (zone: string) => `University Coordinator, ${zone}`;
/** The kinds of course, each with its Course Lead's Telugu title (drafts). */
export const courses: { name: string; te: string }[] = [
  { name: "Engineering and diploma", te: "ఇంజనీరింగ్, డిప్లొమా కోర్సుల ప్రతినిధి" },
  { name: "Degree and PG", te: "డిగ్రీ, పీజీ కోర్సుల ప్రతినిధి" },
  { name: "Medical, law and others", te: "వైద్య, న్యాయ, ఇతర కోర్సుల ప్రతినిధి" },
];
export const courseSeat = (course: string, zone: string) => `Course Lead (${course}), ${zone}`;
export const studentsZoneSeats = legalZones.flatMap((z) => [studentsZoneSeat(z.name), universitySeat(z.name), ...courses.map((c) => courseSeat(c.name, z.name))]);

export const studentsPanels: { title: string; items: [string, string][] }[] = [
  { title: "Rules for everyone in the wing", items: [["18 or older", "No member or post below 18. Younger students get help through their parents, and none of their details are kept"], ["Studies first", "No party work during exams"], ["Respect the college", "No party flags or speeches on campus"], ["Peaceful", "No forced bandh, no damage, no ragging"], ["Clean help", "No money taken, never asks who a student votes for"]] },
  { title: "The student year", items: [["June to August", "Admissions, fees and helping first-years"], ["September to October", "New leaders chosen, voter forms"], ["November to January", "Training camps, debates and sports"], ["February to April", "Exams: only study help, no party work"], ["May", "Students who pass out move to the Youth Wing"]] },
  { title: "5 numbers checked every month", items: [["Problems", "Answered within 7 days"], ["Fees", "Students helped with late fee money"], ["New voters", "Students helped with the form"], ["Colleges", "With an active team"], ["Women", "Share of posts held by women"]] },
  { title: "How it stays strong", items: [["Every week", "The district calls its college leaders"], ["Every month", "Student meeting in each constituency"], ["Every 3 months", "Training, and inactive posts are refilled"], ["Every year", "New leaders as students pass out"], ["Always", "Every head has a stand-in, from a junior year"]] },
  { title: "Who it works with", items: [["Youth Wing", "Takes in students who pass out"], ["Women's Wing", "Safety of women students"], ["Legal Wing", "Checks college rules and protest papers"], ["IT Wing", "Phone and cyber safety lessons"], ["Research Team", "Education policy and promises"]] },
];
