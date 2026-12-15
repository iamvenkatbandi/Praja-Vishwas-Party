import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { read } from "@/lib/db";
import { requireAdmin, can, inScope } from "@/lib/auth";
import EventForm from "../../../EventForm";
import TaskList from "../../../TaskList";
import { assignTask } from "../../../events-actions";
import { Card, PageHead, btn, fmtDate, input } from "../../../ui";

export default async function EventDetail({ params }: PageProps<"/admin/events/[id]">) {
  const u = await requireAdmin();
  if (!can.manageEvents(u)) redirect("/admin");
  const { id } = await params;
  const data = await read((db) => {
    const e = db.events.find((x) => x.id === id);
    if (!e) return null;
    const tasks = db.tasks.filter((t) => t.eventId === id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const taken = new Set(tasks.filter((t) => t.status !== "dropped").map((t) => t.memberId));
    const pool = db.members
      .filter((m) => m.kind.includes("volunteer") && m.state === e.state && (!e.district || m.district === e.district) && inScope(u, m) && !taken.has(m.id))
      .map((m) => ({ id: m.id, name: m.name, district: m.district, skills: m.skills || [] }));
    return { e, tasks, pool };
  });
  if (!data || !inScope(u, data.e)) notFound();
  const { e, tasks, pool } = data;
  const active = tasks.filter((t) => t.status !== "dropped").length;
  return (
    <div className="pb-16">
      <PageHead
        title={e.title.en}
        sub={`${fmtDate(e.startsAt)} · ${e.venue} · ${active}/${e.volunteersNeeded} volunteers`}
        actions={<Link href="/admin/events" className="text-teal-700 font-semibold">← All events</Link>}
      />
      <div className="px-6 lg:px-10 grid xl:grid-cols-[1fr_420px] gap-6 items-start">
        <Card title="Details"><EventForm u={u} e={e} /></Card>
        <div className="space-y-6">
          <Card title="Volunteer roster">
            <div className="h-2 rounded-full bg-teal-50 overflow-hidden mb-4"><div className="h-full bg-teal-600" style={{ width: `${Math.min(100, e.volunteersNeeded ? (active / e.volunteersNeeded) * 100 : 0)}%` }} /></div>
            <TaskList tasks={tasks} showContact={can.fullContact(u)} />
          </Card>
          <Card title="Add a volunteer">
            {pool.length ? (
              <form action={assignTask} className="space-y-2">
                <input type="hidden" name="eventId" value={e.id} />
                <select name="memberId" required className={`${input} w-full`}>
                  {pool.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.district}{m.skills.length ? ` · ${m.skills.join(", ")}` : ""}</option>)}
                </select>
                <input name="title" required defaultValue={`Volunteer at: ${e.title.en}`} className={`${input} w-full`} />
                <button className={`${btn} bg-teal-700 text-white hover:bg-teal-800`}>Assign</button>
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
