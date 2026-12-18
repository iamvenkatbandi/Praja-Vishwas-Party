import { useSearchParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { can } from "@/lib/roles";
import { states } from "@/lib/places";
import { Award, BadgeCheck, HandHeart, Users } from "lucide-react";
import { Card, PageHead, StatCard, fmtDate } from "./ui";

export default function Dashboard() {
  const { me: u } = useView("admin.panel");
  const [sp] = useSearchParams();
  const data = useView("admin.dashboard");
  const max = Math.max(1, ...data.days.map((d) => d.count));
  const hour = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const kpis = [
    { label: "Members", value: data.total, hint: `${data.today} today · ${data.week} this week`, icon: Users, href: can.seeMembers(u) ? "/admin/members" : undefined },
    { label: "Verified", value: data.verified, hint: `${data.pending} waiting for verification`, icon: BadgeCheck, href: "/admin/verification" },
    { label: "Founding members", value: `${data.foundersAccepted} / 100`, hint: `${data.founders} registered`, icon: Award, href: "/admin/founders", dark: true },
    { label: "Volunteers", value: data.volunteers, hint: "signed up to help", icon: HandHeart, href: "/admin/members?kind=volunteer" },
  ];
  return (
    <div className="pb-8">
      <AdminTitle title="Dashboard" />
      <PageHead eyebrow="Control room" title={`${greet}, ${u.name.split(" ")[0]}`} sub="Live figures from the membership register. Each person sees only their own area." />
      {sp.get("denied") && <p className="mb-4 rounded-md border border-gold-500/30 bg-gold-50 px-4 py-3 text-sm">Your role does not have access to that page.</p>}
      <div className="grid gap-6">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {kpis.map((k) => {
            const card = <StatCard label={k.label} value={k.value} hint={k.hint} icon={<k.icon className="h-4 w-4" />} tone={k.dark ? "dark" : "default"} />;
            return k.href ? (
              <Link key={k.label} href={k.href} className="rounded-lg transition hover:-translate-y-0.5 hover:shadow-sm">{card}</Link>
            ) : (
              <div key={k.label}>{card}</div>
            );
          })}
        </div>

        <div className="grid xl:grid-cols-[1.6fr_1fr] gap-6">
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

        <div className="grid xl:grid-cols-3 gap-6">
          <Card title="Work waiting">
            <ul className="space-y-3 text-sm">
              <li className="flex justify-between"><Link className="text-teal-700 font-semibold" href="/admin/verification">Members to verify</Link><span>{data.pending}</span></li>
              {can.seeApplicants(u) && <li className="flex justify-between"><Link className="text-teal-700 font-semibold" href="/admin/applicants">New core-team applications</Link><span>{data.appsNew}</span></li>}
              {can.seeMessages(u) && <li className="flex justify-between"><Link className="text-teal-700 font-semibold" href="/admin/messages">Unread messages</Link><span>{data.msgsNew}</span></li>}
            </ul>
          </Card>
          <Card title="Founding members" className="xl:col-span-2">
            <div className="flex items-end justify-between">
              <p className="font-display text-2xl font-semibold text-ink">{data.foundersAccepted} <span className="text-muted text-lg">of 100 needed for ECI registration</span></p>
            </div>
            <div className="mt-4 h-3 rounded-full bg-gold-50 overflow-hidden ring-1 ring-gold-100">
              <div className="h-full bg-gold-500 rounded-full" style={{ width: `${Math.min(100, data.foundersAccepted)}%` }} />
            </div>
          </Card>
        </div>

        {can.seeAudit(u) && (
          <Card title="Recent activity" actions={<Link href="/admin/audit" className="text-xs font-medium text-teal-800 hover:text-gold-600">Audit log →</Link>}>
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
