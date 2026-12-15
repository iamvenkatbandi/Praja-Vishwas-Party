import Link from "next/link";
import { redirect } from "next/navigation";
import { read } from "@/lib/db";
import { requireAdmin, can, inScope } from "@/lib/auth";
import en from "@/content/en";
import { Badge, Card, PageHead, btn, fmtDate, grvBadge, input } from "../../ui";

export const metadata = { title: "Grievances" };
const statusLabel = en.grievance.statusNames;
const catLabel = en.grievance.categories as Record<string, string>;

export default async function Grievances({ searchParams }: PageProps<"/admin/grievances">) {
  const u = await requireAdmin();
  if (!can.grievances(u)) redirect("/admin");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "open";
  const category = typeof sp.category === "string" ? sp.category : "";
  const district = typeof sp.district === "string" ? sp.district : "";
  const all = await read((db) => db.grievances.filter((g) => inScope(u, g)));
  const count = (st: string) => all.filter((g) => g.status === st).length;
  const list = all
    .filter((g) => (status === "open" ? !["resolved", "closed"].includes(g.status) : status === "all" || g.status === status))
    .filter((g) => (!category || g.category === category) && (!district || g.district === district))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const districts = [...new Set(all.map((g) => g.district))].sort();
  const tabs = [["open", "Open", all.filter((g) => !["resolved", "closed"].includes(g.status)).length], ...(["new", "in_review", "forwarded", "resolved", "closed"] as const).map((k) => [k, statusLabel[k], count(k)]), ["all", "All", all.length]] as const;
  return (
    <div className="pb-16">
      <PageHead title="Grievance desk" sub="Complaints from the public. Oldest first. Post a public update so the person can see progress with their ticket number." />
      <div className="px-6 lg:px-10 space-y-5">
        <div className="flex flex-wrap gap-2">
          {tabs.map(([k, label, n]) => (
            <Link key={k} href={`/admin/grievances?status=${k}`} className={`${btn} ${status === k ? "bg-teal-800 text-white" : "bg-white ring-1 ring-line text-ink hover:bg-teal-50"}`}>
              {label} <span className="opacity-70">{n}</span>
            </Link>
          ))}
        </div>
        <form className="flex flex-wrap gap-2">
          <input type="hidden" name="status" value={status} />
          <select name="category" defaultValue={category} className={input}>
            <option value="">All topics</option>
            {Object.entries(catLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select name="district" defaultValue={district} className={input}>
            <option value="">All districts</option>
            {districts.map((d) => <option key={d}>{d}</option>)}
          </select>
          <button className={`${btn} bg-ink text-white`}>Filter</button>
        </form>
        <Card>
          {list.length ? (
            <ul className="divide-y divide-line">
              {list.map((g) => (
                <li key={g.id}>
                  <Link href={`/admin/grievances/${g.id}`} className="flex flex-wrap items-center gap-4 py-3 -mx-2 px-2 rounded-lg hover:bg-teal-50/40">
                    <span className="font-mono text-sm text-muted w-28">{g.ticketNo}</span>
                    <span className="flex-1 min-w-[220px]">
                      <span className="font-semibold text-ink">{catLabel[g.category] || g.category}</span>
                      <span className="block text-[13px] text-muted line-clamp-1">{g.description}</span>
                    </span>
                    <span className="text-[13px] text-muted">{[g.village, g.mandal, g.district].filter(Boolean).join(", ")}</span>
                    <span className="text-[13px] text-muted w-36">{fmtDate(g.createdAt)}</span>
                    <Badge value={grvBadge[g.status]} label={statusLabel[g.status]} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-muted">Nothing here.</p>}
        </Card>
      </div>
    </div>
  );
}
