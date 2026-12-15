import Link from "next/link";
import { redirect } from "next/navigation";
import { read } from "@/lib/db";
import { requireAdmin, can, inScope, mask } from "@/lib/auth";
import en from "@/content/en";
import TaskList from "../../TaskList";
import { assignTask } from "../../events-actions";
import { Card, PageHead, btn, input } from "../../ui";

export const metadata = { title: "Volunteers" };
const skillNames = en.forms.skillList as Record<string, string>;
const hourNames = en.forms.hoursList as Record<string, string>;

export default async function Volunteers({ searchParams }: PageProps<"/admin/volunteers">) {
  const u = await requireAdmin();
  if (!can.manageVolunteers(u)) redirect("/admin");
  const sp = await searchParams;
  const skill = typeof sp.skill === "string" ? sp.skill : "";
  const district = typeof sp.district === "string" ? sp.district : "";
  const { vols, tasks, events } = await read((db) => ({
    vols: db.members.filter((m) => m.kind.includes("volunteer") && inScope(u, m)),
    tasks: db.tasks.filter((t) => inScope(u, t)),
    events: db.events.filter((e) => inScope(u, e) && e.status !== "cancelled"),
  }));
  const districts = [...new Set(vols.map((v) => v.district))].sort();
  const list = vols.filter((v) => (!skill || v.skills?.includes(skill)) && (!district || v.district === district));
  const open = tasks.filter((t) => t.status === "assigned" || t.status === "accepted").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const done = tasks.filter((t) => t.status === "done").length;
  return (
    <div className="pb-16">
      <PageHead title="Volunteers" sub={`${vols.length} volunteers · ${open.length} open tasks · ${done} tasks done`} />
      <div className="px-6 lg:px-10 grid xl:grid-cols-[1fr_420px] gap-6 items-start">
        <div className="space-y-6">
          <form className="flex flex-wrap gap-2">
            <select name="skill" defaultValue={skill} className={input}>
              <option value="">All skills</option>
              {Object.entries(skillNames).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select name="district" defaultValue={district} className={input}>
              <option value="">All districts</option>
              {districts.map((d) => <option key={d}>{d}</option>)}
            </select>
            <button className={`${btn} bg-ink text-white`}>Filter</button>
          </form>
          <Card title={`Volunteers (${list.length})`}>
            {list.length ? (
              <ul className="divide-y divide-line">
                {list.map((v) => {
                  const mine = tasks.filter((t) => t.memberId === v.id);
                  return (
                    <li key={v.id} className="py-3 flex flex-wrap items-center gap-3">
                      <div className="flex-1 min-w-[220px]">
                        <Link href={`/admin/members/${v.id}`} className="font-semibold text-teal-800 hover:underline">{v.name}</Link>
                        <p className="text-[13px] text-muted">{v.district} · {mask(v.mobile, u)} · {v.hours ? hourNames[v.hours] || v.hours : "hours not given"} hrs/week</p>
                        <div className="mt-1 flex flex-wrap gap-1">{(v.skills || []).map((s) => <span key={s} className="rounded-full bg-teal-50 text-teal-800 px-2 py-0.5 text-[12px]">{skillNames[s] || s}</span>)}</div>
                      </div>
                      <span className="text-[13px] text-muted">{mine.filter((t) => t.status === "done").length} done · {mine.filter((t) => t.status === "assigned" || t.status === "accepted").length} open</span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-muted">No volunteers match.</p>}
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Give a task">
            {vols.length ? (
              <form action={assignTask} className="space-y-2">
                <select name="memberId" required className={`${input} w-full`}>
                  {list.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.district}</option>)}
                </select>
                <input name="title" required placeholder="What to do, e.g. Distribute pamphlets in ward 4" className={`${input} w-full`} />
                <select name="eventId" className={`${input} w-full`} defaultValue="">
                  <option value="">Not linked to an event</option>
                  {events.map((e) => <option key={e.id} value={e.id}>{e.title.en}</option>)}
                </select>
                <input type="date" name="due" className={`${input} w-full`} />
                <button className={`${btn} bg-teal-700 text-white hover:bg-teal-800`}>Assign task</button>
              </form>
            ) : <p className="text-muted">No volunteers yet.</p>}
          </Card>
          <Card title={`Open tasks (${open.length})`}><TaskList tasks={open} showContact={can.fullContact(u)} /></Card>
        </div>
      </div>
    </div>
  );
}
