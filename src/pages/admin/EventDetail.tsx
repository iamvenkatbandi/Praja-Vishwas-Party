import { useParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { can } from "@/lib/roles";
import EventForm from "./EventForm";
import TaskList from "./TaskList";
import { assignTask } from "@/actions";
import { Card, PageHead, btn, fmtDate, input, secondary } from "./ui";

export default function EventDetail() {
  const { me: u } = useView("admin.panel");
  const { id } = useParams();
  const { e, tasks, pool } = useView("admin.event", { id });
  const active = tasks.filter((t) => t.status !== "dropped").length;
  return (
    <div className="pb-8">
      <AdminTitle title={e.title.en} />
      <PageHead
        title={e.title.en}
        sub={`${fmtDate(e.startsAt)} · ${e.venue} · ${active}/${e.volunteersNeeded} volunteers`}
        actions={<Link href="/admin/events" className="text-teal-700 font-semibold">← All events</Link>}
      />
      <div className="grid xl:grid-cols-[1fr_420px] gap-6 items-start">
        <Card title="Details"><EventForm key={e.updatedAt} u={u} e={e} /></Card>
        <div className="space-y-6">
          <Card title="Volunteer roster">
            <div className="h-2 rounded-full bg-teal-50 overflow-hidden mb-4"><div className="h-full bg-teal-600" style={{ width: `${Math.min(100, e.volunteersNeeded ? (active / e.volunteersNeeded) * 100 : 0)}%` }} /></div>
            <TaskList tasks={tasks} showContact={can.fullContact(u)} />
          </Card>
          {e.status !== "cancelled" && new Date(e.startsAt) <= new Date() && (
            <Card title="Who came">
              <p className="mb-3 text-sm text-muted">Paste the member numbers from the attendance sheet, and the day counts for each of them.</p>
              <Link href={`/admin/activity?tab=record&event=${e.id}`} className={`${btn} ${secondary}`}>Record who came</Link>
            </Card>
          )}
          <Card title="Add a volunteer">
            {pool.length ? (
              <form action={assignTask} className="space-y-2">
                <input type="hidden" name="eventId" value={e.id} />
                <select name="memberId" required className={`${input} w-full`}>
                  {pool.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.district}{m.skills.length ? ` · ${m.skills.join(", ")}` : ""}</option>)}
                </select>
                <input name="title" required defaultValue={`Volunteer at: ${e.title.en}`} className={`${input} w-full`} />
                <button className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Assign</button>
              </form>
            ) : (
              <p className="text-muted">No more registered volunteers in this area. Share the volunteer sign-up link.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
