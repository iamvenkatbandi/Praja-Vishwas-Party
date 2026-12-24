import { Form, useSearchParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { can } from "@/lib/roles";
import { states, stateCodes } from "@/lib/places";
import { Badge, PageHead, ReferredBy, btn, input, fmtDate } from "./ui";

export default function Members() {
  const { me: u } = useView("admin.panel");
  const [sp] = useSearchParams();
  const q = (sp.get("q") || "").trim().toLowerCase();
  const state = sp.get("state") || "";
  const status = sp.get("status") || "";
  const kind = sp.get("kind") || "";
  const photo = sp.get("photo") || "";
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const data = useView("admin.members", { q, state, status, kind, photo, page: String(page) });
  if (!data.allowed) return <PageHead title="Members" sub="Your role does not include members." />;
  const { rows, total, pageSize: PAGE } = data;
  const qs = (p: number) => `?${new URLSearchParams({ q, state, status, kind, photo, page: String(p) }).toString()}`;
  return (
    <div className="pb-8">
      <AdminTitle title="Members" />
      <PageHead
        title="Members"
        sub={`${total} ${total === 1 ? "person" : "people"} in your area`}
        actions={can.export(u) ? <a href={`/api/admin/export${qs(1)}`} className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Export CSV</a> : null}
      />
      <Form className="flex flex-wrap gap-2 mb-5">
        <input name="q" defaultValue={q} placeholder="Search name, mobile, member no, voter ID, village, tag" className={`${input} min-w-72 flex-1`} />
        <select name="state" defaultValue={state} className={input}>
          <option value="">All states</option>
          {stateCodes.map((c) => <option key={c} value={c}>{states[c].en}</option>)}
        </select>
        <select name="status" defaultValue={status} className={input}>
          <option value="">Any status</option>
          <option value="pending">Pending</option>
          <option value="verified">Verified</option>
          <option value="needs_info">Needs info</option>
          <option value="rejected">Rejected</option>
        </select>
        <select name="kind" defaultValue={kind} className={input}>
          <option value="">All types</option>
          <option value="member">Members</option>
          <option value="founder">Founding members</option>
          <option value="volunteer">Volunteers</option>
        </select>
        <select name="photo" defaultValue={photo} aria-label="Photo" className={input}>
          <option value="">With or without photo</option>
          <option value="yes">Has a photo</option>
          <option value="new">New photo to check</option>
          <option value="none">No photo</option>
        </select>
        <button className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Filter</button>
      </Form>
      <div className="overflow-x-auto rounded-lg bg-white border border-line">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-surface text-left text-xs font-semibold uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Mobile</th>
              <th className="px-4 py-3">Area</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Referred by</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-muted">No members match.</td></tr>
            )}
            {rows.map((m) => (
              <tr key={m.id} className="hover:bg-teal-50/40">
                <td className="px-4 py-3">
                  <Link href={`/admin/members/${m.id}`} className="font-semibold text-teal-800 hover:underline">{m.name}</Link>
                  <div className="text-[12px] text-muted">{m.memberNo}</div>
                </td>
                <td className="px-4 py-3 tabular-nums">{m.mobile}</td>
                <td className="px-4 py-3">{m.district}<div className="text-[12px] text-muted">{states[m.state as "AP"]?.en ?? m.state}</div></td>
                <td className="px-4 py-3 capitalize">{m.kind.join(", ")}</td>
                <td className="px-4 py-3"><ReferredBy by={m.referredBy} /></td>
                <td className="px-4 py-3"><Badge value={m.status} /></td>
                <td className="px-4 py-3 text-muted whitespace-nowrap">{fmtDate(m.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > PAGE && (
        <div className="mt-4 flex gap-2">
          {page > 1 && <Link href={qs(page - 1)} className={`${btn} border border-line bg-white hover:bg-teal-50`}>Previous</Link>}
          {page * PAGE < total && <Link href={qs(page + 1)} className={`${btn} border border-line bg-white hover:bg-teal-50`}>Next</Link>}
        </div>
      )}
    </div>
  );
}
