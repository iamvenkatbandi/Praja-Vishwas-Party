import { Form, useSearchParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { can } from "@/lib/roles";
import en from "@/content/en";
import TaskList from "./TaskList";
import { assignTask } from "@/actions";
import { FileText } from "lucide-react";
import { Card, PageHead, btn, input, primary } from "./ui";

const skillNames = en.forms.skillList as Record<string, string>;
const hourNames = en.forms.hoursList as Record<string, string>;

export default function Volunteers() {
  const { me: u } = useView("admin.panel");
  const [sp] = useSearchParams();
  const skill = sp.get("skill") || "";
  const district = sp.get("district") || "";
  const { apps, total, districts, list, open, doneCount: done, events } = useView("admin.volunteers", { skill, district });
  return (
    <div className="pb-8">
      <AdminTitle title="Volunteers" />
      <PageHead title="Volunteers" sub={`${total} volunteers · ${open.length} open tasks · ${done} tasks done`} actions={<Link href="/admin/volunteers/applications" className={`${btn} ${primary}`}><FileText className="size-4" />Applications and PDFs ({apps})</Link>} />
      <div className="grid xl:grid-cols-[1fr_420px] gap-6 items-start">
        <div className="space-y-6">
          <Form className="flex flex-wrap gap-2">
            <select name="skill" defaultValue={skill} className={input}>
              <option value="">All skills</option>
              {Object.entries(skillNames).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select name="district" defaultValue={district} className={input}>
              <option value="">All districts</option>
              {districts.map((d) => <option key={d}>{d}</option>)}
            </select>
            <button className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Filter</button>
          </Form>
          <Card title={`Volunteers (${list.length})`}>
            {list.length ? (
              <ul className="divide-y divide-line">
                {list.map((v) => {
                  return (
                    <li key={v.id} className="py-3 flex flex-wrap items-center gap-3">
                      <div className="flex-1 min-w-[220px]">
                        <Link href={`/admin/members/${v.id}`} className="font-semibold text-teal-800 hover:underline">{v.name}</Link>
                        <p className="text-[13px] text-muted">{v.district} · {v.mobile} · {v.hours ? hourNames[v.hours] || v.hours : "hours not given"} hrs/week</p>
                        <div className="mt-1 flex flex-wrap gap-1">{v.skills.map((s) => <span key={s} className="rounded-full bg-teal-50 text-teal-800 px-2 py-0.5 text-[12px]">{skillNames[s] || s}</span>)}</div>
                      </div>
                      <span className="text-[13px] text-muted">{v.done} done · {v.open} open</span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-muted">No volunteers match.</p>}
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Give a task">
            {total ? (
              <form action={assignTask} className="space-y-2">
                <select name="memberId" required className={`${input} w-full`}>
                  {list.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.district}</option>)}
                </select>
                <input name="title" required placeholder="What to do, e.g. Distribute pamphlets in ward 4" className={`${input} w-full`} />
                <select name="eventId" className={`${input} w-full`} defaultValue="">
                  <option value="">Not linked to an event</option>
                  {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
                </select>
                <input type="date" name="due" className={`${input} w-full`} />
                <button className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Assign task</button>
              </form>
            ) : <p className="text-muted">No volunteers yet.</p>}
          </Card>
          <Card title={`Open tasks (${open.length})`}><TaskList tasks={open} showContact={can.fullContact(u)} /></Card>
        </div>
      </div>
    </div>
  );
}
