
import { useActionState, useState } from "react";
import { addTeamMember } from "@/actions";
import { input } from "./ui";
import { states, stateCodes } from "@/lib/places";
import { legalZones } from "@/lib/legal-map";

const cls = `w-full ${input}`;

export default function TeamForm() {
  const [state, action, pending] = useActionState(addTeamMember, null);
  const [st, setSt] = useState("");
  const [role, setRole] = useState("");
  const legal = ["legal_head", "lawyer", "legal_helpline", "legal_fund"].includes(role);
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
        <option value="legal_head">Legal head</option>
        <option value="lawyer">Lawyer</option>
        <option value="legal_helpline">Legal helpline</option>
        <option value="legal_fund">Legal Fund in-charge</option>
      </select>
      {legal && (
        <>
          <p className="text-[13px] text-muted">
            {role === "legal_head" ? "Sees every case in the area below, gives cases to lawyers and closes them. Without an area: the whole wing." : role === "lawyer" ? "Sees only the cases given to them. The area helps to suggest the nearest lawyer." : role === "legal_fund" ? "Approves the costs of the whole wing and marks them as paid. Sees only case numbers, never the cases." : "Writes down help calls, and sees the stage and dates of cases in the area below, not the papers."}
          </p>
          <input name="mobile" type="tel" placeholder="Mobile, so the wing can call them" className={cls} />
        </>
      )}
      {role !== "legal_fund" && (
        <div className="grid grid-cols-2 gap-2">
          <select name="scopeState" value={st} onChange={(e) => setSt(e.target.value)} className={cls}>
            <option value="">All states</option>
            {stateCodes.filter((c) => c !== "OTHER").map((c) => <option key={c} value={c}>{states[c].en}</option>)}
          </select>
          <select name="scopeDistrict" className={cls} disabled={!st} defaultValue="">
            <option value="">All districts</option>
            {st && states[st as "AP" | "TG"].districts.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      )}
      {role === "legal_head" && st && (
        <select name="scopeZone" className={cls} defaultValue="" aria-label="Zone">
          <option value="">No zone (all of the state, or the district above)</option>
          {legalZones.filter((z) => z.state === st).map((z) => <option key={z.name} value={z.name}>Zone: {z.name}</option>)}
        </select>
      )}
      <input name="password" type="password" required minLength={12} placeholder="Temporary password (12+ characters)" className={cls} autoComplete="new-password" />
      <button disabled={pending} className="rounded-md bg-teal-700 text-white px-4 py-2.5 text-sm font-semibold">Add to team</button>
    </form>
  );
}
