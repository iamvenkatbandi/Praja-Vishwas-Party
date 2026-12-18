import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { states } from "@/lib/places";
import EventForm from "./EventForm";
import { Badge, Card, PageHead, fmtDate } from "./ui";

export default function Events() {
  const { me: u } = useView("admin.panel");
  const { upcoming, past } = useView("admin.events");
  const Row = ({ e }: { e: (typeof upcoming)[number] }) => {
    const n = e.staffed;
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
      <AdminTitle title="Events" />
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
