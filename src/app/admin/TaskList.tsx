import type { VolunteerTask } from "@/lib/db";
import { setTaskStatus } from "./events-actions";
import { Badge, btn } from "./ui";

const next: Record<VolunteerTask["status"], VolunteerTask["status"][]> = {
  assigned: ["accepted", "done", "dropped"],
  accepted: ["done", "dropped"],
  done: ["assigned"],
  dropped: ["assigned"],
};
const badge: Record<VolunteerTask["status"], string> = { assigned: "pending", accepted: "new", done: "verified", dropped: "closed" };

export default function TaskList({ tasks, showMember = true, showContact }: { tasks: VolunteerTask[]; showMember?: boolean; showContact: boolean }) {
  if (!tasks.length) return <p className="text-muted">No tasks yet.</p>;
  return (
    <ul className="divide-y divide-line">
      {tasks.map((t) => (
        <li key={t.id} className="py-3 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px]">
            <p className="font-semibold text-ink">{t.title}</p>
            <p className="text-[13px] text-muted">
              {showMember && <>{t.memberName}{showContact ? ` · ${t.memberMobile}` : ""} · </>}
              {t.district}{t.due ? ` · due ${t.due}` : ""}
            </p>
          </div>
          <Badge value={badge[t.status]} label={t.status} />
          <div className="flex gap-1.5">
            {next[t.status].map((s) => (
              <form key={s} action={setTaskStatus}>
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="status" value={s} />
                <button className={`${btn} py-1.5 bg-teal-50 text-teal-800 hover:bg-teal-100 capitalize`}>{s === "assigned" ? "Reopen" : s}</button>
              </form>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
