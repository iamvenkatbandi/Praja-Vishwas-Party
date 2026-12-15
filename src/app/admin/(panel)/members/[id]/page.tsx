import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin, inScope, mask, can } from "@/lib/auth";
import { read, tx, audit } from "@/lib/db";
import { states } from "@/lib/places";
import { setMemberStatus, addMemberNote, setFounderStage } from "../../../actions";
import { assignMemberUnit } from "../../../org-actions";
import { pathOf, unitLabels } from "@/lib/org";
import { Badge, Card, PageHead, btn, input, fmtDate } from "../../../ui";

export const metadata = { title: "Member" };

const founderStages = [
  ["registered", "Registered"],
  ["affidavit_sent", "Affidavit sent"],
  ["affidavit_received", "Affidavit received"],
  ["notarised", "Notarised"],
  ["accepted", "Accepted (verified on roll)"],
] as const;

export default async function MemberPage({ params }: PageProps<"/admin/members/[id]">) {
  const u = await requireAdmin();
  const { id } = await params;
  const m = await read((db) => db.members.find((x) => x.id === id));
  if (!m || !inScope(u, m) || !can.seeMembers(u)) notFound();
  await tx((db) => audit(db, { actor: u.email, action: "member.view", target: m.memberNo }));
  const referred = await read((db) => db.members.filter((x) => x.referredBy === m.referralCode).length);
  const { unitPath, unitChoices } = await read((db) => ({
    unitPath: pathOf(db.units, m.unitId).map((x) => x.name).join(" / "),
    unitChoices: db.units
      .filter((x) => x.state === m.state && x.district === m.district && ["constituency", "mandal", "village", "booth"].includes(x.type))
      .map((x) => ({ id: x.id, label: `${unitLabels[x.type]}: ${pathOf(db.units, x.id).slice(2).map((p) => (p.code ? `${p.code}. ${p.name}` : p.name)).join(" / ")}` }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  }));
  const row = (k: string, v?: string | number | null) => (
    <div className="grid grid-cols-[150px_1fr] gap-3 py-2 border-b border-line last:border-0">
      <dt className="text-muted">{k}</dt>
      <dd className="font-medium break-words">{v || "—"}</dd>
    </div>
  );
  return (
    <div className="pb-16">
      <PageHead title={m.name} sub={`${m.memberNo} · joined ${fmtDate(m.createdAt)}`} actions={<Link href="/admin/members" className="text-teal-700 font-semibold">← All members</Link>} />
      <div className="px-6 lg:px-10 grid xl:grid-cols-[1.3fr_1fr] gap-5">
        <div className="space-y-5">
          <Card title="Details">
            <dl className="text-sm">
              {row("Status", m.status.replace("_", " "))}
              {row("Type", m.kind.join(", "))}
              {row("Mobile", mask(m.mobile, u))}
              {row("Email", m.email && mask(m.email, u))}
              {row("Date of birth", m.dob)}
              {row("Gender", m.gender)}
              {row("State", states[m.state as "AP"]?.en ?? m.state)}
              {row("District", m.district)}
              {row("Constituency", m.constituency)}
              {row("Village / ward", m.village)}
              {row("Voter ID (EPIC)", m.epic && mask(m.epic, u))}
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
              {m.epic && (
                <a href="https://electoralsearch.eci.gov.in/" target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-teal-700 underline">
                  Open ECI electoral search to check {m.epic}
                </a>
              )}
              <form action={setMemberStatus} className="mt-4 space-y-3">
                <input type="hidden" name="id" value={m.id} />
                <input name="note" placeholder="Note (required for needs info or reject)" className={`${input} w-full`} />
                <div className="flex flex-wrap gap-2">
                  <button name="status" value="verified" className={`${btn} bg-teal-700 text-white`}>Mark verified</button>
                  <button name="status" value="needs_info" className={`${btn} bg-gold-100 text-ink`}>Needs info</button>
                  <button name="status" value="rejected" className={`${btn} bg-red-50 text-red-800`}>Reject</button>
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
          <Card title="Committee / booth">
            <p className="text-sm mb-3">{unitPath || "Not placed in a committee or booth yet."}</p>
            {can.editOrg(u) && (unitChoices.length ? (
              <form action={assignMemberUnit} className="flex flex-wrap gap-2">
                <input type="hidden" name="memberId" value={m.id} />
                <select name="unitId" defaultValue={m.unitId || ""} className={`${input} flex-1 min-w-0`}>
                  <option value="">Not placed</option>
                  {unitChoices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
                <button className={`${btn} bg-ink text-white`}>Save</button>
              </form>
            ) : <p className="text-[13px] text-muted">Add constituencies, mandals and booths for {m.district} under Organisation first.</p>)}
          </Card>
          <Card title="Notes and tags">
            <form action={addMemberNote} className="space-y-3">
              <input type="hidden" name="id" value={m.id} />
              <input name="tags" defaultValue={m.tags.join(", ")} placeholder="Tags, comma separated" className={`${input} w-full`} />
              <textarea name="text" rows={3} placeholder="Add a note" className={`${input} w-full`} />
              <button className={`${btn} bg-ink text-white`}>Save</button>
            </form>
            <ul className="mt-5 space-y-3 text-sm">
              {m.notes.map((n, i) => (
                <li key={i} className="rounded-xl bg-paper p-3">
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
