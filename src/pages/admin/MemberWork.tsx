import Link from "@/components/Link";
import { decideWork } from "@/actions";
import { workLabel } from "@/content/work";
import { useView } from "@/lib/api";
import { levelLabels, type MemberLevel, type PostLevel } from "@/lib/duties";
import { Card, cx } from "./ui";

const levelStyles: Record<PostLevel | MemberLevel, string> = {
  on_track: "bg-green-50 text-green-700 border-green-200",
  active: "bg-green-50 text-green-700 border-green-200",
  some: "bg-amber-50 text-amber-700 border-amber-200",
  earlier: "bg-amber-50 text-amber-700 border-amber-200",
  quiet: "bg-orange-50 text-orange-700 border-orange-200",
  new: "bg-gray-50 text-gray-600 border-gray-200",
};

export const LevelBadge = ({ level }: { level: PostLevel | MemberLevel }) => (
  <span className={cx("inline-flex h-6 items-center whitespace-nowrap rounded-full border px-2.5 text-xs font-medium", levelStyles[level])}>{levelLabels[level]}</span>
);

/** "2026-12-24" → "24 Dec 2026" */
export const fmtDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Days worked against the days expected of the post. */
export function DaysBar({ days, target }: { days: number; target: number }) {
  return (
    <div className="min-w-28">
      <p className="whitespace-nowrap text-sm"><span className="font-semibold tabular-nums">{days}</span> <span className="text-muted">of {target} days</span></p>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-teal-100"><div className="h-full rounded-full bg-teal-600" style={{ width: `${Math.min(100, (days / target) * 100)}%` }} /></div>
    </div>
  );
}

/** A member's party work of the last 90 days, on the member page. */
export default function MemberWork({ id }: { id: string }) {
  const w = useView("admin.memberWork", { id });
  return (
    <Card title="Party work" actions={<LevelBadge level={w.level} />}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <dl className="flex gap-8 text-sm">
          <div><dt className="text-muted">Last 30 days</dt><dd className="font-display text-2xl font-semibold tabular-nums">{w.days30} {w.days30 === 1 ? "day" : "days"}</dd></div>
          <div><dt className="text-muted">Last 90 days</dt><dd className="font-display text-2xl font-semibold tabular-nums">{w.days90} {w.days90 === 1 ? "day" : "days"}</dd></div>
        </dl>
        <div role="img" aria-label={`Days of work in each of the last 12 weeks, oldest first: ${w.weeks.join(", ")}`}>
          <div className="flex h-10 items-end gap-1">
            {w.weeks.map((n, i) => <span key={i} title={`${n} ${n === 1 ? "day" : "days"}`} className={cx("w-3 rounded-t-sm", n ? "bg-teal-600" : "bg-line")} style={{ height: n ? `${(n / 7) * 100}%` : 2 }} />)}
          </div>
          <p className="mt-1 text-[12px] text-muted">Days each week, 12 weeks</p>
        </div>
      </div>
      {w.posts.length > 0 && (
        <ul className="mt-5 space-y-3">
          {w.posts.map((p, i) => (
            <li key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line px-3 py-2.5 text-sm">
              <span className="min-w-0"><span className="font-medium">{p.title}</span><Link href={p.href} className="block text-[12px] text-muted hover:underline">{p.body}</Link></span>
              <span className="flex items-center gap-4"><DaysBar days={p.days} target={p.target} /><LevelBadge level={p.level} /></span>
            </li>
          ))}
        </ul>
      )}
      {w.waiting > 0 && <p className="mt-4 text-sm"><Link href="/admin/activity?tab=confirm" className="font-semibold text-teal-700 underline">{w.waiting} {w.waiting === 1 ? "report is" : "reports are"} waiting to be confirmed</Link></p>}
      {w.items.length ? (
        <ul className="mt-5 max-h-80 divide-y divide-line overflow-y-auto rounded-md border border-line text-sm">
          {w.items.map((x, i) => (
            <li key={i} className="flex items-start justify-between gap-3 px-3 py-2">
              <span className="min-w-0 break-words">
                <span className="font-medium">{workLabel(x.kind)}</span>
                <span className="block text-[12px] text-muted">{[fmtDay(x.date), x.text, x.by && `confirmed by ${x.by}`].filter(Boolean).join(" · ")}</span>
              </span>
              {x.reportId && !w.own && (
                <form action={decideWork}>
                  <input type="hidden" name="id" value={x.reportId} />
                  <input type="hidden" name="reason" value="Recorded by mistake" />
                  <button name="status" value="declined" className="text-[12px] font-medium text-muted underline hover:text-red-700">Take back</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="mt-4 text-sm text-muted">Nothing recorded in the last 90 days.</p>}
    </Card>
  );
}
