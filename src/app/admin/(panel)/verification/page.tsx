import Link from "next/link";
import { requireAdmin, inScope, mask } from "@/lib/auth";
import { read } from "@/lib/db";
import { setMemberStatus } from "../../actions";
import { PageHead, btn, input, fmtDate } from "../../ui";

export const metadata = { title: "Verification desk" };

export default async function Verification() {
  const u = await requireAdmin(["founder", "state_coordinator", "district_coordinator", "verification_officer"]);
  const queue = await read((db) =>
    db.members.filter((m) => inScope(u, m) && (m.status === "pending" || m.status === "needs_info")).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  );
  return (
    <div className="pb-16">
      <PageHead title="Verification desk" sub={`${queue.length} waiting, oldest first. Check each voter ID on the ECI electoral search, then decide.`} />
      <div className="px-6 lg:px-10 space-y-3">
        {queue.length === 0 && <p className="rounded-2xl bg-white ring-1 ring-line p-10 text-center text-muted">All clear. Nobody is waiting.</p>}
        {queue.map((m) => (
          <div key={m.id} className="rounded-2xl bg-white ring-1 ring-line p-5 grid lg:grid-cols-[1.2fr_1fr_1.4fr] gap-4 items-center">
            <div>
              <Link href={`/admin/members/${m.id}`} className="font-semibold text-teal-800 hover:underline">{m.name}</Link>
              <p className="text-[13px] text-muted">{m.memberNo} · {m.kind.join(", ")} · {fmtDate(m.createdAt)}</p>
              {m.status === "needs_info" && <p className="text-[13px] text-orange-800 mt-1">Asked for info: {m.statusNote}</p>}
            </div>
            <div className="text-sm">
              <p>{m.district}, {m.state}</p>
              <p className="text-muted">DOB {m.dob} · {mask(m.mobile, u)}</p>
              {m.epic ? (
                <a href="https://electoralsearch.eci.gov.in/" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">EPIC {m.epic}</a>
              ) : (
                <p className="text-muted">No voter ID given</p>
              )}
            </div>
            <form action={setMemberStatus} className="flex flex-wrap gap-2 items-center">
              <input type="hidden" name="id" value={m.id} />
              <input name="note" placeholder="Note" className={`${input} flex-1 min-w-40`} />
              <button name="status" value="verified" className={`${btn} bg-teal-700 text-white`}>Verify</button>
              <button name="status" value="needs_info" className={`${btn} bg-gold-100`}>Needs info</button>
              <button name="status" value="rejected" className={`${btn} bg-red-50 text-red-800`}>Reject</button>
            </form>
          </div>
        ))}
      </div>
    </div>
  );
}
