"use client";

import { useState } from "react";
import { states } from "@/lib/places";
import { input } from "./ui";

/** State + district pickers. Locked to the staff member's own area when they have one. */
export default function StateDistrict({ state, district, lockState, lockDistrict, required = true }: { state?: string; district?: string; lockState?: string; lockDistrict?: string; required?: boolean }) {
  const [st, setSt] = useState(lockState || state || "");
  const list = st === "AP" || st === "TG" ? states[st].districts : [];
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <select name="state" required={required} value={st} disabled={!!lockState} onChange={(e) => setSt(e.target.value)} className={input}>
        <option value="">State</option>
        <option value="AP">Andhra Pradesh</option>
        <option value="TG">Telangana</option>
      </select>
      {lockState && <input type="hidden" name="state" value={lockState} />}
      <select name="district" defaultValue={lockDistrict || district || ""} disabled={!!lockDistrict || !list.length} className={input} key={st}>
        <option value="">Whole state</option>
        {list.map((d) => <option key={d} value={d}>{d}</option>)}
      </select>
      {lockDistrict && <input type="hidden" name="district" value={lockDistrict} />}
    </div>
  );
}
