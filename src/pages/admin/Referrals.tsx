import { Form, useSearchParams } from "react-router";
import { CalendarDays, Link2, Share2, BadgeCheck } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { inviteLink } from "@/lib/referral";
import { CopyLink } from "./formParts";
import { Badge, Card, PageHead, ReferredBy, StatCard, btn, cx, fmtDate, input, primary, table } from "./ui";

/** Who is bringing in new members through their referral links. */
export default function Referrals() {
  const [sp] = useSearchParams();
  const q = (sp.get("q") || "").trim();
  const data = useView("admin.referrals", { q });
  if (!data.allowed) return <PageHead title="Referrals" sub="Your role does not include members." />;
  const { stats, referrers, totalReferrers, recent } = data;
  return (
    <div className="pb-8">
      <AdminTitle title="Referrals" />
      <PageHead title="Referrals" sub="Every member has a personal link to the join form. This page shows who is bringing people in. Rejected sign-ups are not counted." />
      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Joined by referral" value={stats.joined} hint={`of ${stats.people} people in your area`} icon={<Share2 className="size-4" />} />
        <StatCard label="Verified" value={stats.verified} hint="of those who joined by referral" icon={<BadgeCheck className="size-4" />} />
        <StatCard label="Last 30 days" value={stats.last30} hint="joined by referral" icon={<CalendarDays className="size-4" />} />
        <StatCard label="Members inviting" value={stats.referrers} hint="brought in at least one person" icon={<Link2 className="size-4" />} />
      </div>
      <Card
        title="Members who brought people in"
        bodyClassName="p-0"
        actions={
          <Form role="search" className="flex flex-wrap gap-2">
            <input name="q" key={q} defaultValue={q} placeholder="Name, member no. or code" aria-label="Search members" className={cx(input, "min-w-56")} />
            <button className={cx(btn, primary)}>Search</button>
          </Form>
        }
      >
        <div className="overflow-x-auto">
          <table className={table.table}>
            <thead className={table.head}>
              <tr>{["Member", "Area", "Brought in", "Verified", "Last 30 days", "Their link"].map((h) => <th key={h} className={table.th}>{h}</th>)}</tr>
            </thead>
            <tbody className={table.body}>
              {referrers.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-muted">{q ? "No member matches that search." : "Nobody has joined through a referral link yet."}</td></tr>
              )}
              {referrers.map((m) => (
                <tr key={m.id} className={table.row}>
                  <td className={table.td}>
                    <Link href={`/admin/members/${m.id}`} className="font-semibold text-teal-800 hover:underline">{m.name}</Link>
                    <div className="text-[12px] text-muted">{m.memberNo}</div>
                  </td>
                  <td className={table.td}>{m.district}</td>
                  <td className={cx(table.td, "font-semibold tabular-nums")}>{m.joined}</td>
                  <td className={cx(table.td, "tabular-nums")}>{m.verified}</td>
                  <td className={cx(table.td, "tabular-nums")}>{m.last30}</td>
                  <td className={table.td}><CopyLink url={inviteLink(m.code)} compact /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalReferrers > referrers.length && <p className="border-t border-line px-4 py-3 text-[13px] text-muted">Showing the first {referrers.length} of {totalReferrers}. Search to find the others.</p>}
      </Card>
      <Card title="Newest people who joined by referral" className="mt-6" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className={table.table}>
            <thead className={table.head}>
              <tr>{["New member", "Area", "Referred by", "Status", "Joined"].map((h) => <th key={h} className={table.th}>{h}</th>)}</tr>
            </thead>
            <tbody className={table.body}>
              {recent.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted">None yet.</td></tr>}
              {recent.map((m) => (
                <tr key={m.id} className={table.row}>
                  <td className={table.td}>
                    <Link href={`/admin/members/${m.id}`} className="font-semibold text-teal-800 hover:underline">{m.name}</Link>
                    <div className="text-[12px] text-muted">{m.memberNo}</div>
                  </td>
                  <td className={table.td}>{m.district}</td>
                  <td className={table.td}><ReferredBy by={m.referredBy} /></td>
                  <td className={table.td}><Badge value={m.status} /></td>
                  <td className={cx(table.td, "whitespace-nowrap text-muted")}>{fmtDate(m.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
