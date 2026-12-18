import { useParams } from "react-router";
import { X } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { kindLabels, statusLabels } from "@/lib/org-plan";
import { addSeat, assignSeat, deleteCommittee, removeSeat, updateCommittee } from "@/actions";
import OrgTabs from "./OrgTabs";
import { Card, PageHead, StatCard, btn, cx, input, primary, secondary } from "./ui";

export default function Committee() {
  const { id } = useParams();
  const { committee: c, path, canEdit } = useView("admin.committee", { id });
  const empty = c.seats - c.filled;
  const anyFilled = c.filled > 0;

  return (
    <div className="pb-8">
      <AdminTitle title={c.name} />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        {c.unitId ? (
          <>
            <Link href="/admin/organisation" className="hover:text-teal-700">Area units</Link>
            {path.map((p) => (
              <span key={p.id} className="flex gap-1.5">
                <span aria-hidden>/</span>
                <Link href={`/admin/organisation?unit=${p.id}`} className="hover:text-teal-700">{p.name}</Link>
              </span>
            ))}
          </>
        ) : (
          <Link href="/admin/organisation/chart" className="hover:text-teal-700">Party chart</Link>
        )}
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">{c.name}</span>
      </nav>
      <PageHead
        eyebrow={c.group ? `${c.group} wing` : kindLabels[c.kind]}
        title={c.name}
        sub={c.purpose}
        actions={<span className={cx("rounded-full border px-3 py-1 text-xs font-semibold", c.status === "suggested" ? "border-gold-400 bg-gold-50 text-gold-600" : c.status === "planned" ? "border-line bg-surface text-muted" : "border-teal-600/30 bg-teal-50 text-teal-800")}>{c.phase && c.status === "planned" ? c.phase : statusLabels[c.status]}</span>}
      />
      <OrgTabs />

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Seats" value={c.seats} />
            <StatCard label="Filled" value={c.filled} hint={c.seats ? `${Math.round((c.filled / c.seats) * 100)}%` : undefined} />
            <StatCard label="Still open" value={empty} hint={c.lead ? `Led by ${c.lead}` : undefined} />
          </div>

          <Card title="Seats" bodyClassName="p-0">
            <ul className="divide-y divide-line">
              {c.seatList.map((s, i) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className="w-6 shrink-0 text-right text-xs tabular-nums text-muted">{i + 1}</span>
                  <div className="min-w-[180px] flex-1">
                    <p className="text-sm font-semibold text-ink">{s.title}</p>
                    {s.name ? (
                      <p className="text-sm text-muted">
                        {s.memberId ? (
                          <Link href={`/admin/members/${s.memberId}`} className="font-medium text-teal-700 hover:text-teal-900">{s.name}</Link>
                        ) : (
                          <span className="font-medium text-ink">{s.name}</span>
                        )}
                        {s.memberNo ? ` · ${s.memberNo}` : " · not a member yet"}
                      </p>
                    ) : (
                      <p className="text-sm text-gold-600">Open seat</p>
                    )}
                  </div>
                  {canEdit && (
                    <form key={`${s.id}:${s.memberNo || s.name || ""}`} action={assignSeat} className="flex w-full gap-2 sm:w-auto">
                      <input type="hidden" name="committeeId" value={c.id} />
                      <input type="hidden" name="seatId" value={s.id} />
                      <input
                        name="person"
                        defaultValue={s.memberNo || s.name || ""}
                        aria-label={`Person for ${s.title}`}
                        placeholder="Member no., mobile or name"
                        className={cx(input, "w-full sm:w-56")}
                      />
                      <button className={cx(btn, secondary, "px-3")}>Save</button>
                    </form>
                  )}
                  {canEdit && !s.name && (
                    <form action={removeSeat}>
                      <input type="hidden" name="committeeId" value={c.id} />
                      <input type="hidden" name="seatId" value={s.id} />
                      <button title="Remove this seat" aria-label={`Remove seat ${s.title}`} className="rounded-md p-2 text-muted hover:bg-red-50 hover:text-red-700">
                        <X className="size-4" />
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            {canEdit && (
              <form key={c.seats} action={addSeat} className="flex flex-wrap gap-2 border-t border-line px-5 py-4">
                <input type="hidden" name="committeeId" value={c.id} />
                <input name="title" required maxLength={80} placeholder="New seat, e.g. Joint Secretary" className={cx(input, "min-w-[220px] flex-1")} />
                <button className={cx(btn, primary)}>Add seat</button>
              </form>
            )}
          </Card>
          {canEdit && (
            <p className="text-xs text-muted">
              Type a member number (like PVP-AP-000123) or mobile to link a registered member. A plain name keeps a seat for someone who has not joined yet.
              Clear the box and save to empty a seat.
            </p>
          )}
        </div>

        <aside className="space-y-6">
          {canEdit ? (
            <Card title="Details">
              <form key={`${c.name}:${c.status}:${c.purpose || ""}`} action={updateCommittee} className="space-y-3">
                <input type="hidden" name="id" value={c.id} />
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-ink">Name</span>
                  <input name="name" defaultValue={c.name} className={cx(input, "w-full")} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-ink">What it does</span>
                  <textarea name="purpose" defaultValue={c.purpose || ""} rows={4} className={cx(input, "w-full")} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-ink">Status</span>
                  <select name="status" defaultValue={c.status} className={cx(input, "w-full")}>
                    <option value="active">Forming now</option>
                    <option value="planned">Later phase</option>
                    <option value="suggested">Suggested, not agreed</option>
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-ink">Phase (optional)</span>
                  <input name="phase" defaultValue={c.phase || ""} placeholder="e.g. Phase 2" className={cx(input, "w-full")} />
                </label>
                <button className={cx(btn, primary)}>Save</button>
              </form>
              <form action={deleteCommittee} className="mt-4 border-t border-line pt-4">
                <input type="hidden" name="id" value={c.id} />
                <button disabled={anyFilled} className={cx(btn, "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100")}>Remove committee</button>
                {anyFilled && <p className="mt-2 text-xs text-muted">Empty every seat first to remove it.</p>}
              </form>
            </Card>
          ) : (
            <Card title="About">
              <p className="text-sm text-muted">Only {c.unitId ? "staff for this area" : "the Founder"} can change this committee.</p>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
