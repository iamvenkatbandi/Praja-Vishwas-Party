import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { PageHead, fmtDate } from "./ui";

const cols = [
  ["registered", "Registered"],
  ["affidavit_sent", "Affidavit sent"],
  ["affidavit_received", "Affidavit received"],
  ["notarised", "Notarised"],
  ["accepted", "Accepted"],
] as const;

export default function Founders() {
  const { list } = useView("admin.founders");
  const accepted = list.filter((m) => m.founderStage === "accepted").length;
  return (
    <div className="pb-16">
      <AdminTitle title="Founding members" />
      <PageHead title="Founding members" sub={`${accepted} accepted of the 100 the Election Commission needs. ${list.length} registered.`} />
      <div className="px-6 lg:px-10 grid md:grid-cols-5 gap-4">
        {cols.map(([stage, label]) => {
          const items = list.filter((m) => m.founderStage === stage);
          return (
            <section key={stage} className="rounded-2xl bg-white/70 ring-1 ring-line p-3">
              <h2 className="flex justify-between px-1 pb-3 text-[13px] font-semibold uppercase tracking-wider text-muted">
                {label} <span>{items.length}</span>
              </h2>
              <ul className="space-y-2">
                {items.map((m) => (
                  <li key={m.id}>
                    <Link href={`/admin/members/${m.id}`} className="block rounded-xl bg-white ring-1 ring-line p-3 hover:ring-teal-600/40">
                      <p className="font-semibold text-sm">{m.name}</p>
                      <p className="text-[12px] text-muted">{m.district} · {fmtDate(m.createdAt)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
