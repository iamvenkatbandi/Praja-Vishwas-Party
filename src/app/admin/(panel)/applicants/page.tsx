import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { read } from "@/lib/db";
import en from "@/content/en";
import { stageCols, roleTitle } from "./stages";
import { PageHead, fmtDate } from "../../ui";

export const metadata = { title: "Core team hiring" };

export default async function Applicants({ searchParams }: PageProps<"/admin/applicants">) {
  await requireAdmin(["founder", "state_coordinator", "recruitment_panel"]);
  const sp = await searchParams;
  const role = typeof sp.role === "string" ? sp.role : "";
  const apps = await read((db) => db.applications.filter((a) => !role || a.role === role));
  const avg = (a: (typeof apps)[number]) =>
    a.scores.length ? (a.scores.reduce((s, x) => s + x.commitment + x.experience + x.communication + x.integrity + x.network, 0) / (a.scores.length * 5)).toFixed(1) : null;
  const pool = apps.filter((a) => a.stage === "talent_pool" || a.stage === "rejected");
  return (
    <div className="pb-16">
      <PageHead
        title="Core team hiring"
        sub={`${apps.length} applications. Move a card by opening it.`}
        actions={
          <form className="flex gap-2">
            <select name="role" defaultValue={role} className="rounded-xl bg-white px-3.5 py-2.5 text-sm ring-1 ring-line">
              <option value="">All roles</option>
              {en.roles.filter((r) => !("held" in r && r.held)).map((r) => <option key={r.slug} value={r.slug}>{r.title}</option>)}
            </select>
            <button className="rounded-xl bg-ink text-white px-3.5 py-2 text-sm font-semibold">Filter</button>
          </form>
        }
      />
      <div className="px-6 lg:px-10 overflow-x-auto">
        <div className="grid grid-flow-col auto-cols-[240px] gap-4 pb-4">
          {stageCols.map(([stage, label]) => {
            const items = apps.filter((a) => a.stage === stage);
            return (
              <section key={stage} className="rounded-2xl bg-white/70 ring-1 ring-line p-3 min-h-60">
                <h2 className="flex justify-between px-1 pb-3 text-[12px] font-semibold uppercase tracking-wider text-muted">{label}<span>{items.length}</span></h2>
                <ul className="space-y-2">
                  {items.map((a) => (
                    <li key={a.id}>
                      <Link href={`/admin/applicants/${a.id}`} className="block rounded-xl bg-white ring-1 ring-line p-3 hover:ring-teal-600/40">
                        <p className="font-semibold text-sm">{a.name}</p>
                        <p className="text-[12px] text-teal-700">{roleTitle(a.role)}</p>
                        <p className="text-[12px] text-muted mt-1 flex justify-between"><span>{a.district}</span>{avg(a) && <span className="font-semibold text-ink">★ {avg(a)}</span>}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        {pool.length > 0 && (
          <section className="mt-6 rounded-2xl bg-white ring-1 ring-line p-5">
            <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted">Talent pool and not selected</h2>
            <ul className="mt-3 grid md:grid-cols-3 gap-2 text-sm">
              {pool.map((a) => (
                <li key={a.id}><Link href={`/admin/applicants/${a.id}`} className="text-teal-700 font-semibold">{a.name}</Link> · {roleTitle(a.role)} · {a.stage.replace("_", " ")} · {fmtDate(a.updatedAt)}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
