"use client";

import { useActionState, useState } from "react";
import { addTeamMember } from "../../actions";
import { states, stateCodes } from "@/lib/places";

const cls = "w-full rounded-xl bg-white px-3.5 py-2.5 text-sm ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-teal-600";

export default function TeamForm() {
  const [state, action, pending] = useActionState(addTeamMember, null);
  const [st, setSt] = useState("");
  return (
    <form action={action} className="space-y-3">
      {state?.error && <p className="rounded-xl bg-red-50 text-red-800 px-3 py-2 text-sm">{state.error}</p>}
      {state?.ok && <p className="rounded-xl bg-teal-50 text-teal-800 px-3 py-2 text-sm">Added. Share the password with them privately.</p>}
      <input name="name" required placeholder="Full name" className={cls} />
      <input name="email" type="email" required placeholder="Email" className={cls} />
      <select name="role" required className={cls} defaultValue="">
        <option value="" disabled>Role</option>
        <option value="state_coordinator">State coordinator</option>
        <option value="district_coordinator">District coordinator</option>
        <option value="verification_officer">Verification officer</option>
        <option value="recruitment_panel">Recruitment panel</option>
      </select>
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
      <input name="password" type="password" required minLength={12} placeholder="Temporary password (12+ characters)" className={cls} autoComplete="new-password" />
      <button disabled={pending} className="rounded-xl bg-teal-700 text-white px-4 py-2.5 text-sm font-semibold">Add to team</button>
    </form>
  );
}
