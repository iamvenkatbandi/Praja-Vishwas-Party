import Link from "next/link";
import { redirect } from "next/navigation";
import { read } from "@/lib/db";
import { requireAdmin, can, inScope } from "@/lib/auth";
import { states } from "@/lib/places";
import EventForm from "../../EventForm";
import { Badge, Card, PageHead, fmtDate } from "../../ui";

export const metadata = { title: "Events" };

export default async function Events() {
  const u = await requireAdmin();
  if (!can.manageEvents(u)) redirect("/admin");
  const { events, tasks } = await read((db) => ({ events: db.events.filter((e) => inScope(u, e)), tasks: db.tasks }));
  // eslint-disable-next-line react-hooks/purity
  const nowMs = Date.now();
  const upcoming = events.filter((e) => new Date(e.startsAt).getTime() >= nowMs - 6 * 3600e3).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = events.filter((e) => !upcoming.includes(e)).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const Row = ({ e }: { e: (typeof events)[number] }) => {
    const n = tasks.filter((t) => t.eventId === e.id && t.status !== "dropped").length;
    return (
      <li>
        <Link href={`/admin/events/${e.id}`} className="flex flex-wrap items-center gap-4 py-3 -mx-2 px-2 rounded-lg hover:bg-teal-50/40">
          <div className="w-28 shrink-0 text-sm text-muted">{fmtDate(e.startsAt)}</div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-ink">{e.title.en}</p>
            <p className="text-[13px] text-muted">{e.venue} · {e.district ? `${e.district}, ` : ""}{states[e.state as "AP"]?.en || e.state}</p>
          </div>
          <span className="text-[13px] text-muted">{n}/{e.volunteersNeeded} volunteers</span>
          <Badge value={e.status === "published" ? "verified" : e.status === "cancelled" ? "rejected" : "pending"} label={e.status} />
        </Link>
      </li>
    );
  };
  return (
    <div className="pb-16">
      <PageHead title="Events" sub="Plan meetings and programmes, publish them on the website, and staff them with volunteers." />
      <div className="px-6 lg:px-10 grid xl:grid-cols-[1fr_460px] gap-6 items-start">
        <div className="space-y-6">
          <Card title={`Upcoming (${upcoming.length})`}>
            {upcoming.length ? <ul className="divide-y divide-line">{upcoming.map((e) => <Row key={e.id} e={e} />)}</ul> : <p className="text-muted">No upcoming events. Create one on the right.</p>}
          </Card>
          {past.length > 0 && <Card title={`Past (${past.length})`}><ul className="divide-y divide-line">{past.map((e) => <Row key={e.id} e={e} />)}</ul></Card>}
        </div>
        <Card title="New event"><EventForm u={u} /></Card>
      </div>
    </div>
  );
}
