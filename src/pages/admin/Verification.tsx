import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { setMemberStatus } from "@/actions";
import { PageHead, btn, input, fmtDate, MobileStatus } from "./ui";

export default function Verification() {
  const { queue } = useView("admin.verification");
  return (
    <div className="pb-8">
      <AdminTitle title="Verification desk" />
      <PageHead title="Verification desk" sub={`${queue.length} waiting, oldest first. Check each voter ID on the ECI electoral search, then decide.`} />
      <div className="space-y-3">
        {queue.length === 0 && <p className="rounded-lg bg-white border border-line p-10 text-center text-muted">All clear. Nobody is waiting.</p>}
        {queue.map((m) => (
          <div key={m.id} className="rounded-lg bg-white border border-line p-5 grid lg:grid-cols-[1.2fr_1fr_1.4fr] gap-4 items-center">
            <div>
              <Link href={`/admin/members/${m.id}`} className="font-semibold text-teal-800 hover:underline">{m.name}</Link>
              <p className="text-[13px] text-muted">{m.memberNo} · {m.kind.join(", ")} · {fmtDate(m.createdAt)}</p>
              {m.status === "needs_info" && <p className="text-[13px] text-orange-800 mt-1">Asked for info: {m.statusNote}</p>}
            </div>
            <div className="text-sm">
              {m.referredBy && <p className="text-muted">Referred by {m.referredBy.name || "a member outside your area"} ({m.referredBy.memberNo})</p>}
              <p>{m.district}, {m.state}</p>
              <p className="text-muted">DOB {m.dob} · {m.mobile}<MobileStatus mobile={m.mobile} verified={m.mobileVerified} /></p>
              {m.epic ? (
                <a href="https://electoralsearch.eci.gov.in/" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">EPIC {m.epic}</a>
              ) : (
                <p className="text-muted">No voter ID given</p>
              )}
            </div>
            <form action={setMemberStatus} className="flex flex-wrap gap-2 items-center">
              <input type="hidden" name="id" value={m.id} />
              <input name="note" placeholder="Note" className={`${input} flex-1 min-w-40`} />
              <button name="status" value="verified" className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Verify</button>
              <button name="status" value="needs_info" className={`${btn} border border-gold-500/40 bg-gold-50 text-ink hover:bg-gold-100`}>Needs info</button>
              <button name="status" value="rejected" className={`${btn} border border-red-200 bg-red-50 text-red-700 hover:bg-red-100`}>Reject</button>
            </form>
          </div>
        ))}
      </div>
    </div>
  );
}
