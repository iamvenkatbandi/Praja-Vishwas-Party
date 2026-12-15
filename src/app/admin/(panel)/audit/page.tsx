import { requireAdmin } from "@/lib/auth";
import { read } from "@/lib/db";
import { PageHead, fmtDate } from "../../ui";

export const metadata = { title: "Audit log" };

export default async function Audit() {
  await requireAdmin(["founder"]);
  const log = await read((db) => db.audit.slice(0, 500));
  return (
    <div className="pb-16">
      <PageHead title="Audit log" sub="Every login, view, change and export. Kept for at least one year." />
      <div className="mx-6 lg:mx-10 overflow-x-auto rounded-2xl bg-white ring-1 ring-line">
        <table className="w-full text-sm">
          <thead className="bg-teal-50/60 text-left text-[12px] uppercase tracking-wider text-muted"><tr><th className="px-4 py-3">When</th><th className="px-4 py-3">Who</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">Detail</th></tr></thead>
          <tbody className="divide-y divide-line">
            {log.map((a, i) => (
              <tr key={i}><td className="px-4 py-2 whitespace-nowrap text-muted">{fmtDate(a.at)}</td><td className="px-4 py-2">{a.actor}</td><td className="px-4 py-2 font-medium">{a.action}</td><td className="px-4 py-2">{a.target}</td><td className="px-4 py-2 text-muted">{a.detail}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
