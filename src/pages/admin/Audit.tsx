import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { PageHead, fmtDate } from "./ui";

export default function Audit() {
  const { log } = useView("admin.audit");
  return (
    <div className="pb-8">
      <AdminTitle title="Audit log" />
      <PageHead title="Audit log" sub="Every login, view, change and export. Kept for at least one year." />
      <div className="overflow-x-auto rounded-lg bg-white border border-line">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-surface text-left text-xs font-semibold uppercase tracking-wide text-muted"><tr><th className="px-4 py-3">When</th><th className="px-4 py-3">Who</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">Detail</th></tr></thead>
          <tbody className="divide-y divide-line">
            {log.map((a, i) => (
              <tr key={i} className="hover:bg-teal-50/40"><td className="px-4 py-3 whitespace-nowrap text-muted">{fmtDate(a.at)}</td><td className="px-4 py-3">{a.actor}</td><td className="px-4 py-3 font-medium">{a.action}</td><td className="px-4 py-3">{a.target}</td><td className="px-4 py-3 text-muted">{a.detail}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
