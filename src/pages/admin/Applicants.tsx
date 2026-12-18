import { Form, useSearchParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import en from "@/content/en";
import { stageCols, roleTitle } from "./stages";
import { PageHead, btn, fmtDate, input, primary } from "./ui";

export default function Applicants() {
  const [sp] = useSearchParams();
  const role = sp.get("role") || "";
  const { apps } = useView("admin.applicants", { role });
  const pool = apps.filter((a) => a.stage === "talent_pool" || a.stage === "rejected");
  return (
    <div className="pb-8">
      <AdminTitle title="Core team hiring" />
      <PageHead
        title="Core team hiring"
        sub={`${apps.length} applications. Move a card by opening it.`}
        actions={
          <Form className="flex gap-2">
            <select name="role" defaultValue={role} className={input}>
              <option value="">All roles</option>
              {en.roles.filter((r) => !("held" in r && r.held)).map((r) => <option key={r.slug} value={r.slug}>{r.title}</option>)}
            </select>
            <button className={`${btn} ${primary}`}>Filter</button>
          </Form>
        }
      />
      <div className="overflow-x-auto">
        <div className="grid grid-flow-col auto-cols-[240px] gap-4 pb-4">
          {stageCols.map(([stage, label]) => {
            const items = apps.filter((a) => a.stage === stage);
            return (
              <section key={stage} className="rounded-lg bg-white/70 border border-line p-3 min-h-60">
                <h2 className="flex justify-between px-1 pb-3 text-[12px] font-semibold uppercase tracking-wider text-muted">{label}<span>{items.length}</span></h2>
                <ul className="space-y-2">
                  {items.map((a) => (
                    <li key={a.id}>
                      <Link href={`/admin/applicants/${a.id}`} className="block rounded-md bg-white border border-line p-3 hover:border-teal-600/40">
                        <p className="font-semibold text-sm">{a.name}</p>
                        <p className="text-[12px] text-teal-700">{roleTitle(a.role)}</p>
                        <p className="text-[12px] text-muted mt-1 flex justify-between"><span>{a.district}</span>{a.avg && <span className="font-semibold text-ink">★ {a.avg}</span>}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        {pool.length > 0 && (
          <section className="mt-6 rounded-lg bg-white border border-line p-5">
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
