import { useSearchParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { can } from "@/lib/roles";
import { states } from "@/lib/places";
import { Card, PageHead, fmtDate } from "./ui";

export default function Dashboard() {
  const { me: u } = useView("admin.panel");
  const [sp] = useSearchParams();
  const data = useView("admin.dashboard");
  const max = Math.max(1, ...data.days.map((d) => d.count));
  const kpis = [
    { label: "Members", value: data.total, sub: `${data.today} today · ${data.week} this week` },
    { label: "Verified", value: data.verified, sub: `${data.pending} waiting for verification`, href: "/admin/verification" },
    { label: "Founding members accepted", value: `${data.foundersAccepted} / 100`, sub: `${data.founders} registered`, href: "/admin/founders" },
    { label: "Volunteers", value: data.volunteers, sub: "signed up to help", href: "/admin/members?kind=volunteer" },
  ];
  return (
    <div className="pb-16">
      <AdminTitle title="Dashboard" />
      <PageHead title={`Good day, ${u.name.split(" ")[0]}`} sub="Here is how the party is growing." />
      {sp.get("denied") && <p className="mx-6 lg:mx-10 mb-4 rounded-xl bg-gold-100 px-4 py-3 text-sm">Your role does not have access to that page.</p>}
      <div className="px-6 lg:px-10 grid gap-5">
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {kpis.map((k) => {
            const body = (
              <>
                <p className="text-[13px] font-semibold text-muted">{k.label}</p>
                <p className="font-display mt-2 text-4xl font-semibold text-teal-800">{k.value}</p>
                <p className="mt-1 text-sm text-muted">{k.sub}</p>
              </>
            );
            return k.href ? (
              <Link key={k.label} href={k.href} className="rounded-2xl bg-white ring-1 ring-line p-5 hover:ring-teal-600/40 transition">{body}</Link>
            ) : (
              <div key={k.label} className="rounded-2xl bg-white ring-1 ring-line p-5">{body}</div>
            );
          })}
        </div>

        <div className="grid xl:grid-cols-[1.6fr_1fr] gap-5">
          <Card title="New members, last 30 days">
            <div className="flex items-end gap-1 h-44" role="img" aria-label={`Daily sign-ups for the last 30 days, highest ${max}`}>
              {data.days.map((d) => (
                <div key={d.day} className="flex-1 flex flex-col justify-end h-full group relative">
                  <div className="rounded-t bg-teal-600 group-hover:bg-gold-500 transition" style={{ height: `${(d.count / max) * 100}%`, minHeight: d.count ? 4 : 1 }} />
                  <span className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-ink text-white text-[11px] px-1.5 py-0.5 opacity-0 group-hover:opacity-100">
                    {d.day.slice(5)}: {d.count}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[12px] text-muted">
              <span>{data.days[0].day.slice(5)}</span>
              <span>today</span>
            </div>
          </Card>
          <Card title="By state">
            {[
              ["AP", data.ap],
              ["TG", data.tg],
            ].map(([code, n]) => (
              <div key={code} className="mb-4">
                <div className="flex justify-between text-sm font-semibold">
                  <span>{states[code as "AP" | "TG"].en}</span>
                  <span>{n}</span>
                </div>
                <div className="mt-2 h-2.5 rounded-full bg-teal-50 overflow-hidden">
                  <div className="h-full rounded-full bg-teal-600" style={{ width: `${data.total ? ((n as number) / data.total) * 100 : 0}%` }} />
                </div>
              </div>
            ))}
            <h3 className="mt-6 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">Top districts</h3>
            <ol className="mt-3 space-y-2 text-sm">
              {data.top.length === 0 && <li className="text-muted">No members yet.</li>}
              {data.top.map(([k, n]) => (
                <li key={k} className="flex justify-between">
                  <span>{k.split("|")[0]}</span>
                  <span className="font-semibold">{n}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="grid xl:grid-cols-3 gap-5">
          <Card title="Work waiting">
            <ul className="space-y-3 text-sm">
              <li className="flex justify-between"><Link className="text-teal-700 font-semibold" href="/admin/verification">Members to verify</Link><span>{data.pending}</span></li>
              {can.seeApplicants(u) && <li className="flex justify-between"><Link className="text-teal-700 font-semibold" href="/admin/applicants">New core-team applications</Link><span>{data.appsNew}</span></li>}
              {can.seeMessages(u) && <li className="flex justify-between"><Link className="text-teal-700 font-semibold" href="/admin/messages">Unread messages</Link><span>{data.msgsNew}</span></li>}
            </ul>
          </Card>
          <Card title="Founding members" className="xl:col-span-2">
            <div className="flex items-end justify-between">
              <p className="font-display text-3xl font-semibold text-teal-800">{data.foundersAccepted} <span className="text-muted text-lg">of 100 needed for ECI registration</span></p>
            </div>
            <div className="mt-4 h-3 rounded-full bg-gold-50 overflow-hidden ring-1 ring-gold-100">
              <div className="h-full bg-gold-500 rounded-full" style={{ width: `${Math.min(100, data.foundersAccepted)}%` }} />
            </div>
          </Card>
        </div>

        {can.seeAudit(u) && (
          <Card title="Recent activity">
            <ul className="divide-y divide-line text-sm">
              {data.audit.length === 0 && <li className="py-2 text-muted">Nothing yet.</li>}
              {data.audit.map((a, i) => (
                <li key={i} className="py-2 flex flex-wrap justify-between gap-2">
                  <span><span className="font-semibold">{a.actor}</span> · {a.action} {a.target && <span className="text-muted">{a.target}</span>}</span>
                  <span className="text-muted">{fmtDate(a.at)}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
