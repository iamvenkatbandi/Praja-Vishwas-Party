import { useState } from "react";
import { useSearchParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { saveVerifyRule } from "@/actions";
import { PhotoCheck } from "./MemberPhoto";
import VerifyPanel, { StepDots } from "./VerifyPanel";
import { Badge, Card, PageHead, btn, cx, fmtDate, primary, secondary } from "./ui";

const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
const ago = (iso: string) => {
  const d = daysSince(iso);
  return d < 1 ? "today" : d === 1 ? "1 day" : `${d} days`;
};

export default function Verification() {
  const { me: u } = useView("admin.panel");
  const [sp] = useSearchParams();
  const { tab, counts, rows, voterIdRequired } = useView("admin.verification", { tab: sp.get("tab") || undefined });
  const [open, setOpen] = useState("");
  const [notice, setNotice] = useState("");
  const total = counts[tab];
  const tabs = [
    ["check", "To check", counts.check],
    ["waiting", "Waiting for the member", counts.waiting],
    ["decided", "Decided", counts.decided],
    ["photos", "New photos", counts.photos],
  ] as const;
  const empty = { check: "All clear. Nobody is waiting to be checked.", waiting: "We are not waiting for an answer from anyone.", decided: "No decisions yet.", photos: "No new photos to check." }[tab];
  return (
    <div className="pb-8">
      <AdminTitle title="Verification desk" />
      <PageHead title="Verification desk" sub="Do the four checks, decide, then tell the member. Every step is kept with the name of the person who did it." />
      <nav aria-label="Verification lists" className="mb-4 flex flex-wrap gap-2">
        {tabs.map(([key, label, n]) => (
          <Link key={key} href={key === "check" ? "/admin/verification" : `/admin/verification?tab=${key}`} aria-current={tab === key ? "page" : undefined} className={cx(btn, tab === key ? primary : secondary)}>
            {label} ({n})
          </Link>
        ))}
      </nav>
      {counts.untold > 0 && tab !== "decided" && (
        <p className="mb-4 text-sm"><Link href="/admin/verification?tab=decided" className="font-semibold text-teal-700 underline">{counts.untold} decided {counts.untold === 1 ? "member has" : "members have"} not been told yet</Link></p>
      )}
      {notice && <p role="status" className="mb-4 rounded-md border border-teal-600/30 bg-teal-50 px-4 py-3 text-sm text-teal-900">{notice}</p>}
      <div className="space-y-3">
        {rows.length === 0 && <p className="rounded-lg border border-line bg-white p-10 text-center text-muted">{empty}</p>}
        {rows.map((m) => (
          <section key={m.id} className="rounded-lg border border-line bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 space-y-2">
                <div>
                  <Link href={`/admin/members/${m.id}`} className="font-semibold text-teal-800 hover:underline">{m.name}</Link>
                  <p className="text-[13px] text-muted">{m.memberNo} · {m.kind.join(", ")} · {m.district}, {m.state} · joined {fmtDate(m.createdAt)}</p>
                  {m.referredBy && <p className="text-[13px] text-muted">Referred by {m.referredBy.name || "a member outside your area"} ({m.referredBy.memberNo})</p>}
                </div>
                {tab === "photos" ? <Badge value={m.status} /> : tab === "decided" ? (
                  <p className="flex flex-wrap items-center gap-2 text-[13px] text-muted"><Badge value={m.status} />{m.review.decidedBy && `${m.review.decidedBy}, ${fmtDate(m.review.decidedAt)}`}{m.review.untold && <Badge value="needs_info" label="Not told yet" />}</p>
                ) : <StepDots r={m.review} />}
                {tab === "waiting" && <p className="text-[13px] text-orange-800">{m.review.untold ? "Message not sent yet" : "Asked"}: {m.review.reason}</p>}
              </div>
              <div className="flex items-center gap-3">
                {tab !== "decided" && <span className={cx("text-[13px]", daysSince(m.since) >= 3 ? "font-semibold text-orange-800" : "text-muted")}>Waiting: {ago(m.since)}</span>}
                {tab !== "photos" && <button type="button" aria-expanded={open === m.id} onClick={() => { setNotice(""); setOpen(open === m.id ? "" : m.id); }} className={cx(btn, open === m.id ? secondary : primary)}>
                  {open === m.id ? "Close" : tab === "check" ? "Check" : "Open"}
                </button>}
              </div>
            </div>
            {tab === "photos" && m.review.photoNew && <div className="mt-4"><PhotoCheck id={m.id} name={m.name} photo={m.review.photo} photoNew={m.review.photoNew} onDone={setNotice} /></div>}
            {tab !== "photos" && open === m.id && <div className="mt-5 border-t border-line pt-5"><VerifyPanel onDesk r={m.review} onDone={setNotice} /></div>}
          </section>
        ))}
        {total > rows.length && <p className="text-sm text-muted">Showing {rows.length} of {total}. {tab === "decided" ? "Find the others under Members." : "The rest appear as you finish these."}</p>}
      </div>
      {u.role === "founder" && (
        <Card title="Rule for voter ID" className="mt-6">
          <form action={saveVerifyRule} className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="max-w-xl">{voterIdRequired ? "Compulsory: nobody can be verified without a voter ID that matches the electoral roll." : "Optional: people without a voter ID can be verified by the other checks. If a number is given, it must match."}</p>
            <input type="hidden" name="voterIdRequired" value={voterIdRequired ? "no" : "yes"} />
            <button className={cx(btn, secondary)}>{voterIdRequired ? "Make it optional" : "Make it compulsory"}</button>
          </form>
        </Card>
      )}
    </div>
  );
}
