import type { PartyEvent } from "@/lib/types";
import type { Me } from "@/lib/roles";
import { saveEvent } from "@/actions";
import StateDistrict from "./StateDistrict";
import { btn, input } from "./ui";

function ist(iso?: string) {
  if (!iso) return { date: "", time: "10:00" };
  const d = new Date(new Date(iso).getTime() + 5.5 * 3600 * 1000).toISOString();
  return { date: d.slice(0, 10), time: d.slice(11, 16) };
}

export default function EventForm({ u, e }: { u: Me; e?: PartyEvent }) {
  const when = ist(e?.startsAt);
  return (
    <form key={JSON.stringify(e)} action={saveEvent} className="space-y-4">
      {e && <input type="hidden" name="id" value={e.id} />}
      <div className="grid md:grid-cols-2 gap-3">
        <label className="block text-sm font-semibold">Title (Telugu)<input name="titleTe" defaultValue={e?.title.te} className={`${input} w-full mt-1 font-normal`} /></label>
        <label className="block text-sm font-semibold">Title (English)<input name="titleEn" defaultValue={e?.title.en} className={`${input} w-full mt-1 font-normal`} /></label>
        <label className="block text-sm font-semibold">Details (Telugu)<textarea name="bodyTe" rows={4} defaultValue={e?.body.te} className={`${input} w-full mt-1 font-normal`} /></label>
        <label className="block text-sm font-semibold">Details (English)<textarea name="bodyEn" rows={4} defaultValue={e?.body.en} className={`${input} w-full mt-1 font-normal`} /></label>
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="block text-sm font-semibold">Date<input type="date" name="date" required defaultValue={when.date} className={`${input} w-full mt-1 font-normal`} /></label>
        <label className="block text-sm font-semibold">Time (IST)<input type="time" name="time" defaultValue={when.time} className={`${input} w-full mt-1 font-normal`} /></label>
        <label className="block text-sm font-semibold">Volunteers needed<input type="number" min={0} name="volunteersNeeded" defaultValue={e?.volunteersNeeded ?? 0} className={`${input} w-full mt-1 font-normal`} /></label>
      </div>
      <label className="block text-sm font-semibold">Venue<input name="venue" required defaultValue={e?.venue} className={`${input} w-full mt-1 font-normal`} placeholder="Hall, village, address" /></label>
      <StateDistrict state={e?.state} district={e?.district} lockState={u.scopeState} lockDistrict={u.scopeDistrict} />
      <div className="flex flex-wrap items-center gap-3">
        <select name="status" defaultValue={e?.status || "draft"} className={input}>
          <option value="draft">Draft (only the team sees it)</option>
          <option value="published">Published on the website</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <button className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>{e ? "Save changes" : "Create event"}</button>
      </div>
      <p className="text-[12px] text-muted">Write in one language and the other is copied until you translate it.</p>
    </form>
  );
}
