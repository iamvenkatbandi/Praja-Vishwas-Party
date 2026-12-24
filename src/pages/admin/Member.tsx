import { useParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { can } from "@/lib/roles";
import { states } from "@/lib/places";
import { setMemberStatus, addMemberNote, setFounderStage, assignMemberUnit, makeFounder } from "@/actions";
import MembershipCard from "./docs/MembershipCard";
import { Badge, Card, PageHead, btn, input, fmtDate, MobileStatus } from "./ui";

const founderStages = [
  ["registered", "Registered"],
  ["affidavit_sent", "Affidavit sent"],
  ["affidavit_received", "Affidavit received"],
  ["notarised", "Notarised"],
  ["accepted", "Accepted (verified on roll)"],
] as const;

export default function MemberPage() {
  const { me: u } = useView("admin.panel");
  const { id } = useParams();
  const { member: m, card, volunteerApp, referred, unitPath, unitChoices } = useView("admin.member", { id });
  const row = (k: string, v?: string | number | null) => (
    <div className="grid grid-cols-[150px_1fr] gap-3 py-2 border-b border-line last:border-0">
      <dt className="text-muted">{k}</dt>
      <dd className="font-medium break-words">{v || "—"}</dd>
    </div>
  );
  return (
    <div className="pb-8">
      <AdminTitle title={m.name} />
      <PageHead title={m.name} sub={`${m.memberNo} · joined ${fmtDate(m.createdAt)}`} actions={<Link href="/admin/members" className="text-teal-700 font-semibold">← All members</Link>} />
      <div className="grid xl:grid-cols-[1.3fr_1fr] gap-5">
        <div className="space-y-5">
          <Card title="Details">
            <dl className="text-sm">
              {row("Status", m.status.replace("_", " "))}
              {row("Type", m.kind.join(", "))}
              <div className="grid grid-cols-[150px_1fr] gap-3 py-2 border-b border-line">
                <dt className="text-muted">Mobile</dt>
                <dd className="font-medium break-words">{m.mobile}<MobileStatus mobile={m.mobile} verified={m.mobileVerified} /></dd>
              </div>
              {row("Email", m.email)}
              {row("Date of birth", m.dob)}
              {row("Gender", m.gender)}
              {row("State", states[m.state as "AP"]?.en ?? m.state)}
              {row("District", m.district)}
              {row("Constituency", m.constituency)}
              {row("Village / ward", m.village)}
              {row("Voter ID (EPIC)", m.epic)}
              {row("Language", m.language)}
              {row("Occupation", m.occupation)}
              {row("Skills", m.skills?.join(", "))}
              {row("Hours a week", m.hours)}
              {row("Referral code", m.referralCode)}
              {row("Referred by", m.referredBy)}
              {row("People they brought in", referred)}
            </dl>
          </Card>
          <Card title="Consent">
            <dl className="text-sm">
              {row("Membership", fmtDate(m.consent.membership))}
              {row("WhatsApp / SMS updates", m.consent.updates ? fmtDate(m.consent.updates) : "Not given")}
              {row("Public founder listing", m.consent.publicListing ? fmtDate(m.consent.publicListing) : "Not given")}
            </dl>
          </Card>
        </div>
        <div className="space-y-5">
          {can.verify(u) && (
            <Card title="Verification">
              <p className="text-sm mb-3">Current: <Badge value={m.status} /> {m.verifiedBy && <span className="text-muted">by {m.verifiedBy}, {fmtDate(m.verifiedAt)}</span>}</p>
              {m.epicForCheck && (
                <a href="https://electoralsearch.eci.gov.in/" target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-teal-700 underline">
                  Open ECI electoral search to check {m.epicForCheck}
                </a>
              )}
              <form action={setMemberStatus} className="mt-4 space-y-3">
                <input type="hidden" name="id" value={m.id} />
                <input name="note" placeholder="Note (required for needs info or reject)" className={`${input} w-full`} />
                <div className="flex flex-wrap gap-2">
                  <button name="status" value="verified" className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Mark verified</button>
                  <button name="status" value="needs_info" className={`${btn} border border-gold-500/40 bg-gold-50 text-ink hover:bg-gold-100`}>Needs info</button>
                  <button name="status" value="rejected" className={`${btn} border border-red-200 bg-red-50 text-red-700 hover:bg-red-100`}>Reject</button>
                </div>
              </form>
            </Card>
          )}
          {m.kind.includes("founder") && can.verify(u) && (
            <Card title="Founding member progress">
              <form action={setFounderStage} className="space-y-2">
                <input type="hidden" name="id" value={m.id} />
                {founderStages.map(([v, label]) => (
                  <button key={v} name="stage" value={v} className={`w-full text-left ${btn} ${m.founderStage === v ? "bg-teal-700 text-white" : "bg-teal-50 text-ink hover:bg-teal-100"}`}>
                    {label}
                  </button>
                ))}
              </form>
            </Card>
          )}
          {!m.kind.includes("founder") && can.manageForms(u) && (
            <Card title="Founding member">
              <p className="text-sm text-muted mb-3">Invite this member to be one of the first 100 founding members. They join the Founding members board at the first step.</p>
              <form action={makeFounder}>
                <input type="hidden" name="id" value={m.id} />
                <button className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Add to Founding members</button>
              </form>
            </Card>
          )}
          {volunteerApp && (
            <Card title="Volunteer application">
              <Link href={`/admin/volunteers/applications/${volunteerApp.id}`} className="text-sm font-semibold text-teal-700 underline">Open {volunteerApp.refNo} and its PDF</Link>
            </Card>
          )}
          <Card title="Membership card">
            <MembershipCard card={card} />
          </Card>
          <Card title="Committee / booth">
            <p className="text-sm mb-3">{unitPath || "Not placed in a committee or booth yet."}</p>
            {can.editOrg(u) && (unitChoices.length ? (
              <form action={assignMemberUnit} className="flex flex-wrap gap-2">
                <input type="hidden" name="memberId" value={m.id} />
                <select name="unitId" defaultValue={m.unitId || ""} className={`${input} flex-1 min-w-0`}>
                  <option value="">Not placed</option>
                  {unitChoices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
                <button className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Save</button>
              </form>
            ) : <p className="text-[13px] text-muted">Add constituencies, mandals and booths for {m.district} under Organisation first.</p>)}
          </Card>
          <Card title="Notes and tags">
            <form action={addMemberNote} className="space-y-3">
              <input type="hidden" name="id" value={m.id} />
              <input name="tags" defaultValue={m.tags.join(", ")} placeholder="Tags, comma separated" className={`${input} w-full`} />
              <textarea name="text" rows={3} placeholder="Add a note" className={`${input} w-full`} />
              <button className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Save</button>
            </form>
            <ul className="mt-5 space-y-3 text-sm">
              {m.notes.map((n, i) => (
                <li key={i} className="rounded-md bg-paper p-3">
                  <p>{n.text}</p>
                  <p className="text-[12px] text-muted mt-1">{n.by} · {fmtDate(n.at)}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
