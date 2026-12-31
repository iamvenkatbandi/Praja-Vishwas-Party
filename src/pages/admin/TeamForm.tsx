
import { useActionState, useState } from "react";
import { addTeamMember } from "@/actions";
import { input } from "./ui";
import { states, stateCodes } from "@/lib/places";
import { legalZones } from "@/lib/legal-map";

const cls = `w-full ${input}`;

const socialHelp: Record<string, string> = {
  main_social_lead: "Plans, approves and stops the main party's posts, and sends them down to the states and constituencies.",
  main_social_team: "Makes the main party's posts and sends them for approval.",
  social_lead: "Plans, approves and stops the posts of the state below, and keeps the list of accounts.",
  social_team: "Makes the posts of the state below and sends them for approval.",
  social_district: "Sees every constituency of the district, who has posted and who has not, and can help them.",
  social_place: "Gets each approved post on the phone, adds a line about their own place, posts it and pastes the link.",
};

const farmersHelp: Record<string, string> = {
  farmers_president: "Sees and does everything in the Farmers' Wing, in both states, with the closed records of families in trouble.",
  farmers_state: "Sees the wing's work in the state below: gives work, closes problems and sends the monthly report. Families' records stay closed.",
  farmers_helpline: "Writes down calls in the state below and gives them to a place. Cannot open photos and papers.",
  farmers_district: "Sees the wing's work in the district below: gives work, follows it up and keeps the list of local leaders.",
  farmers_place: "Works on the problems of one constituency: diary, photos, answer, buying centres and village meetings.",
  farmers_family: "Opens only the closed records of families in trouble, in the area below.",
};

const youthHelp: Record<string, string> = {
  youth_president: "Sees and does everything in the Youth Wing, in both states, with the private records.",
  youth_state: "Sees the wing's work in the state below: gives work, closes problems, checks jobs and agents, and sends the monthly report. Private records stay closed.",
  youth_helpline: "Writes down calls in the state below, gives them to a place, reads jobs and agents, and finds blood donors. Cannot open photos and papers.",
  youth_district: "Sees the wing's work in the district below: gives work, follows it up, and keeps jobs, job fairs and local teams.",
  youth_place: "Works on the problems of one constituency: diary, papers, answer, jobs and local teams.",
  youth_care: "Opens only the private records (drugs, betting), in the area below. Also for a trained counsellor.",
};

const professionalsHelp: Record<string, string> = {
  professionals_president: "Sees and does everything in the Professionals' Wing, in both states.",
  professionals_state: "Sees the wing's work in the state below: gives work, closes questions, plans Service Days and sends the monthly report.",
  professionals_helpline: "Writes down questions in the state below, finds an expert for each and gives them to a place. Cannot open photos and papers.",
  professionals_district: "Sees the wing's work in the district below: experts, Service Days, council voters and local teams.",
  professionals_place: "Works on the questions of one constituency: expert, diary, papers, answer, Service Days and local teams.",
};

const womenHelp: Record<string, string> = {
  women_president: "Sees and does everything in the Women's Wing, in both states, with the private records.",
  women_state: "Sees the wing's work in the state below: gives work, closes problems and sends the monthly report. Private records stay closed.",
  women_helpline: "Writes down calls in the state below and gives them to a place. Cannot open photos and papers, or a private record after it is saved.",
  women_district: "Sees the wing's work in the district below: help calls, meetings, women leaders and local teams. Private records stay closed.",
  women_place: "Works on the help calls of one constituency: diary, papers, answer, meetings, women leaders and local teams.",
  women_safety: "Only for a trained woman. Opens only the private records (violence at home, harassment, dowry, online abuse), in the area below. Private help starts in an area once she is added.",
};

const workersHelp: Record<string, string> = {
  workers_president: "Sees and does everything in the Workers' Wing, in both states.",
  workers_state: "Sees the wing's work in the state below: gives work, closes problems and sends the monthly report.",
  workers_helpline: "Writes down calls and accidents in the state below and gives them to a place. Cannot open photos and papers.",
  workers_district: "Sees the wing's work in the district below: help calls, accidents, card camps, work groups and local teams.",
  workers_place: "Works on the help calls and accidents of one constituency: diary, papers, answer, card camps, work groups and local teams.",
};

const tradersHelp: Record<string, string> = {
  traders_president: "Sees and does everything in the Traders' Wing, in both states. Only the Founder opens complaints about money taken in the party's name.",
  traders_state: "Sees the wing's work in the state below: gives work, closes problems and sends the monthly report.",
  traders_helpline: "Writes down calls, losses and online fraud in the state below and gives them to a place. Cannot open photos and papers.",
  traders_district: "Sees the wing's work in the district below: help calls, losses, papers and loans, market groups and local teams.",
  traders_place: "Works on the problems of one constituency: diary, papers, answer, help days, market groups and local teams.",
};

const studentsHelp: Record<string, string> = {
  students_president: "Sees and does everything in the Students Wing, in both states, with the private records.",
  students_state: "Sees the wing's work in the state below: gives work, closes problems, keeps the last dates and sends the monthly report. Private records stay closed.",
  students_helpline: "Writes down calls in the state below and gives them to a place. Cannot open photos and papers.",
  students_district: "Sees the wing's work in the district below: gives work, follows it up and keeps the list of colleges.",
  students_place: "Works on the problems of one constituency: diary, papers, answer, colleges and new voters.",
  students_care: "Opens only the private records (ragging, harassment, stress), in the area below. Also for a trained counsellor.",
};

export default function TeamForm({ constituencies }: { constituencies: { district: string; name: string }[] }) {
  const [state, action, pending] = useActionState(addTeamMember, null);
  const [st, setSt] = useState("");
  const [role, setRole] = useState("");
  const legal = ["legal_head", "lawyer", "legal_helpline", "legal_fund"].includes(role);
  const [district, setDistrict] = useState("");
  const social = socialHelp[role] ?? farmersHelp[role] ?? studentsHelp[role] ?? youthHelp[role] ?? professionalsHelp[role] ?? womenHelp[role] ?? workersHelp[role] ?? tradersHelp[role];
  const noArea = role === "main_social_lead" || role === "main_social_team" || role === "farmers_president" || role === "students_president" || role === "youth_president" || role === "professionals_president" || role === "women_president" || role === "workers_president" || role === "traders_president";
  const needDistrict = ["social_district", "social_place", "farmers_district", "farmers_place", "students_district", "students_place", "youth_district", "youth_place", "professionals_district", "professionals_place", "women_district", "women_place", "workers_district", "workers_place", "traders_district", "traders_place"].includes(role);
  const needState = needDistrict || ["farmers_state", "farmers_helpline", "farmers_family", "students_state", "students_helpline", "students_care", "youth_state", "youth_helpline", "youth_care", "professionals_state", "professionals_helpline", "women_state", "women_helpline", "women_safety", "workers_state", "workers_helpline", "traders_state", "traders_helpline"].includes(role);
  return (
    <form action={action} className="space-y-3">
      {state?.error && <p className="rounded-md bg-red-50 text-red-800 px-3 py-2 text-sm">{state.error}</p>}
      {state?.ok && <p className="rounded-md bg-teal-50 text-teal-800 px-3 py-2 text-sm">Added. Share the password with them privately.</p>}
      <input name="name" required placeholder="Full name" className={cls} />
      <input name="email" type="email" required placeholder="Email" className={cls} />
      <select name="role" required className={cls} value={role} onChange={(e) => setRole(e.target.value)}>
        <option value="" disabled>Role</option>
        <option value="state_coordinator">State coordinator</option>
        <option value="district_coordinator">District coordinator</option>
        <option value="verification_officer">Verification officer</option>
        <option value="recruitment_panel">Recruitment panel</option>
        <option value="fact_checker">Fact checker</option>
        <option value="researcher">Researcher</option>
        <option value="script_writer">Script writer</option>
        <option value="training_team">Training Team (courses)</option>
        <option value="legal_head">Legal head</option>
        <option value="lawyer">Lawyer</option>
        <option value="legal_helpline">Legal helpline</option>
        <option value="legal_fund">Legal Fund in-charge</option>
        <option value="social_lead">Social media lead (state)</option>
        <option value="social_team">Social media team member (state)</option>
        <option value="social_district">Social media district coordinator</option>
        <option value="social_place">Social media constituency lead</option>
        <option value="farmers_president">Farmers&rsquo; Wing President</option>
        <option value="farmers_state">State Farmers Head</option>
        <option value="farmers_helpline">Farmer helpline in-charge (state)</option>
        <option value="farmers_district">District Farmers Head</option>
        <option value="farmers_place">Farmers Coordinator (constituency)</option>
        <option value="farmers_family">Family support in-charge</option>
        <option value="students_president">Students Wing President</option>
        <option value="students_state">State Students Head</option>
        <option value="students_helpline">Student helpline in-charge (state)</option>
        <option value="students_district">District Students Head</option>
        <option value="students_place">Students Coordinator (constituency)</option>
        <option value="students_care">Student safety and care in-charge</option>
        <option value="youth_president">Youth Wing President</option>
        <option value="youth_state">State Youth Head</option>
        <option value="youth_helpline">Youth helpline in-charge (state)</option>
        <option value="youth_district">District Youth Head</option>
        <option value="youth_place">Youth Coordinator (constituency)</option>
        <option value="youth_care">Youth private help in-charge</option>
        <option value="professionals_president">Professionals&rsquo; Wing President</option>
        <option value="professionals_state">State Professionals Head</option>
        <option value="professionals_helpline">Expert help desk in-charge (state)</option>
        <option value="professionals_district">District Professionals Head</option>
        <option value="professionals_place">Professionals Coordinator (constituency)</option>
        <option value="women_president">Women&rsquo;s Wing President</option>
        <option value="women_state">State Women&rsquo;s Head</option>
        <option value="women_helpline">Women&rsquo;s Wing help desk in-charge (state)</option>
        <option value="women_district">District Women&rsquo;s Head</option>
        <option value="women_place">Women&rsquo;s Coordinator (constituency)</option>
        <option value="women_safety">Safety in-charge (private help)</option>
        <option value="workers_president">Workers&rsquo; Wing President</option>
        <option value="workers_state">State Workers&rsquo; Head</option>
        <option value="workers_helpline">Workers&rsquo; help desk in-charge (state)</option>
        <option value="workers_district">District Workers&rsquo; Head</option>
        <option value="workers_place">Workers&rsquo; Coordinator (constituency)</option>
        <option value="traders_president">Traders&rsquo; Wing President</option>
        <option value="traders_state">State Traders&rsquo; Head</option>
        <option value="traders_helpline">Traders&rsquo; help desk in-charge (state)</option>
        <option value="traders_district">District Traders&rsquo; Head</option>
        <option value="traders_place">Traders&rsquo; Coordinator (constituency)</option>
        <option value="main_social_lead">IT Team lead (main posts)</option>
        <option value="main_social_team">IT Team member (main posts)</option>
      </select>
      {legal && (
        <>
          <p className="text-[13px] text-muted">
            {role === "legal_head" ? "Sees every case in the area below, gives cases to lawyers and closes them. Without an area: the whole wing." : role === "lawyer" ? "Sees only the cases given to them. The area helps to suggest the nearest lawyer." : role === "legal_fund" ? "Approves the costs of the whole wing and marks them as paid. Sees only case numbers, never the cases." : "Writes down help calls, and sees the stage and dates of cases in the area below, not the papers."}
          </p>
          <input name="mobile" type="tel" placeholder="Mobile, so the wing can call them" className={cls} />
        </>
      )}
      {social && (
        <>
          <p className="text-[13px] text-muted">{social}</p>
          <input name="mobile" type="tel" placeholder="Mobile, so the wing can call them" className={cls} />
        </>
      )}
      {role !== "legal_fund" && !noArea && (
        <div className="grid grid-cols-2 gap-2">
          <select name="scopeState" value={st} onChange={(e) => { setSt(e.target.value); setDistrict(""); }} required={needState} aria-label="State" className={cls}>
            <option value="">{needState ? "State" : "All states"}</option>
            {stateCodes.filter((c) => c !== "OTHER").map((c) => <option key={c} value={c}>{states[c].en}</option>)}
          </select>
          {!["social_lead", "social_team", "farmers_state", "farmers_helpline", "students_state", "students_helpline", "youth_state", "youth_helpline", "professionals_state", "professionals_helpline", "women_state", "women_helpline", "workers_state", "workers_helpline", "traders_state", "traders_helpline"].includes(role) && <select name="scopeDistrict" className={cls} disabled={!st} value={district} onChange={(e) => setDistrict(e.target.value)} required={needDistrict} aria-label="District">
            <option value="">{needDistrict ? "District" : "All districts"}</option>
            {st && states[st as "AP" | "TG"].districts.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>}
        </div>
      )}
      {role === "legal_head" && st && (
        <select name="scopeZone" className={cls} defaultValue="" aria-label="Zone">
          <option value="">No zone (all of the state, or the district above)</option>
          {legalZones.filter((z) => z.state === st).map((z) => <option key={z.name} value={z.name}>Zone: {z.name}</option>)}
        </select>
      )}
      {["social_place", "farmers_place", "students_place", "youth_place", "professionals_place", "women_place", "workers_place", "traders_place"].includes(role) && (
        <>
          <input name="scopeConstituency" required maxLength={60} list="constituency-names" placeholder="Constituency" className={cls} />
          <datalist id="constituency-names">{constituencies.filter((c) => c.district === district).map((c) => <option key={c.name} value={c.name} />)}</datalist>
        </>
      )}
      <input name="password" type="password" required minLength={12} placeholder="Temporary password (12+ characters)" className={cls} autoComplete="new-password" />
      <button disabled={pending} className="rounded-md bg-teal-700 text-white px-4 py-2.5 text-sm font-semibold">Add to team</button>
    </form>
  );
}
