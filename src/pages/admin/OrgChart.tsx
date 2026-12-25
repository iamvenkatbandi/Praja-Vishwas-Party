import { useState, type ReactNode } from "react";
import { Building2, Landmark, Plus, Scale, Users, Flag, MapPin } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import type { ViewData } from "@server/views";
import { SOCIAL_WING, generalBodyMembers, statusLabels } from "@/lib/org-plan";
import { unitLabels } from "@/lib/org-labels";
import { addCommittee } from "@/actions";
import { Card, PageHead, StatCard, btn, cx, input, primary, secondary } from "./ui";

type Chart = ViewData<"admin.orgchart">;
type Item = Chart["committees"][number];

/** One committee in the chart: name, who leads it, how many seats are filled. */
export function CommitteeTile({ c, tone = "teal" }: { c: Item; tone?: "teal" | "gold" }) {
  const pct = c.seats ? Math.round((c.filled / c.seats) * 100) : 0;
  const suggested = c.status === "suggested";
  const later = c.status === "planned";
  return (
    <Link
      href={c.key === SOCIAL_WING && !c.unitId ? "/admin/social-media-wing" : `/admin/organisation/committees/${c.id}`}
      className={cx(
        "group block rounded-md border bg-white p-3 transition hover:shadow-sm",
        suggested ? "border-dashed border-gold-500/70 bg-gold-50/60" : tone === "gold" ? "border-gold-400/60 hover:border-gold-500" : "border-line hover:border-teal-600/50",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={cx("text-sm font-semibold leading-snug group-hover:text-teal-800", later ? "text-muted" : "text-ink")}>{c.name}</p>
        {c.status !== "active" && (
          <span className={cx("max-w-[110px] shrink-0 truncate rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide", suggested ? "bg-gold-100 text-gold-600" : "bg-surface text-muted")}>
            {c.phase && later ? c.phase : statusLabels[c.status]}
          </span>
        )}
      </div>
      <p className="mt-0.5 truncate text-xs text-muted">{c.head ? `${c.head.title}: ${c.head.name}` : c.lead ? `Led by ${c.lead}` : "Head not chosen yet"}</p>
      <div className="mt-2 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-teal-50">
          <div className={cx("h-full", pct === 100 ? "bg-green-600" : "bg-teal-600")} style={{ width: `${pct}%` }} />
        </div>
        <span className="text-[11px] tabular-nums text-muted">{c.filled}/{c.seats}</span>
      </div>
    </Link>
  );
}

export function Group({ title, icon, note, tone = "teal", children }: { title: string; icon: ReactNode; note?: string; tone?: "teal" | "gold"; children: ReactNode }) {
  return (
    <section className={cx("min-w-0 rounded-lg border p-4", tone === "gold" ? "border-gold-400/60 bg-gold-50/40" : "border-teal-600/30 bg-teal-50/30")}>
      <header className="mb-3 flex items-center gap-2">
        <span className={cx("rounded-md p-1.5", tone === "gold" ? "bg-gold-100 text-gold-600" : "bg-teal-100 text-teal-700")}>{icon}</span>
        <div className="min-w-0">
          <h2 className={cx("text-xs font-semibold uppercase tracking-wider", tone === "gold" ? "text-gold-600" : "text-teal-800")}>{title}</h2>
          {note && <p className="text-xs text-muted">{note}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

export const Stem = ({ className = "" }: { className?: string }) => <div aria-hidden className={cx("mx-auto h-6 w-px bg-teal-600/40", className)} />;

function AddCommittee({ onDone }: { onDone: () => void }) {
  const [kind, setKind] = useState("wing");
  return (
    <Card title="Add a committee to the chart" className="mb-6">
      <form
        action={async (fd) => {
          await addCommittee(fd);
          onDone();
        }}
        className="grid gap-3 md:grid-cols-2"
      >
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Where it sits</span>
          <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={cx(input, "w-full")}>
            <option value="general">General Body</option>
            <option value="leadership">Leadership</option>
            <option value="independent">Independent body</option>
            <option value="department">Department</option>
            <option value="wing">Frontal wing</option>
          </select>
        </label>
        {kind === "wing" ? (
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink">Kind of wing</span>
            <select name="group" className={cx(input, "w-full")} defaultValue="Community">
              <option>Community</option>
              <option>Functional</option>
            </select>
          </label>
        ) : <div className="hidden md:block" />}
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Name</span>
          <input name="name" required maxLength={120} className={cx(input, "w-full")} placeholder="For example: Doctors' Wing" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Status</span>
          <select name="status" className={cx(input, "w-full")} defaultValue="active">
            <option value="active">Forming now</option>
            <option value="planned">Later phase</option>
            <option value="suggested">Suggested</option>
          </select>
        </label>
        <label className="text-sm md:col-span-2">
          <span className="mb-1 block font-medium text-ink">What it does</span>
          <input name="purpose" maxLength={600} className={cx(input, "w-full")} />
        </label>
        <label className="text-sm md:col-span-2">
          <span className="mb-1 block font-medium text-ink">Seats, one per line</span>
          <textarea name="seats" rows={4} className={cx(input, "w-full font-mono")} placeholder={"President\nGeneral Secretary\nMember x3"} />
          <span className="mt-1 block text-xs text-muted">Write &ldquo;Member x3&rdquo; for three seats called Member. You can change seats later.</span>
        </label>
        <div className="flex gap-2 md:col-span-2">
          <button className={cx(btn, primary)}>Add to chart</button>
          <button type="button" onClick={onDone} className={cx(btn, secondary)}>Cancel</button>
        </div>
      </form>
    </Card>
  );
}

export default function OrgChart() {
  const data = useView("admin.orgchart");
  const [adding, setAdding] = useState(false);
  const by = (k: Item["kind"]) => data.committees.filter((c) => c.kind === k);
  const general = by("general");
  const leadership = by("leadership");
  const independent = by("independent");
  const departments = by("department");
  const wings = by("wing");
  const functional = wings.filter((w) => w.group === "Functional");
  const community = wings.filter((w) => w.group !== "Functional");

  const forming = data.committees.filter((c) => c.status === "active");
  const seats = forming.reduce((n, c) => n + c.seats, 0);
  const filled = forming.reduce((n, c) => n + c.filled, 0);
  const suggested = data.committees.filter((c) => c.status === "suggested").length;

  return (
    <div className="pb-8">
      <AdminTitle title="Party Chart" />
      <PageHead
        title="Party Chart"
        sub="The whole party on one map. Open any committee to fill its seats, or open a state to build its districts, constituencies, mandals, villages and booths."
        actions={data.canEdit && !adding && (
          <button onClick={() => setAdding(true)} className={cx(btn, primary)}>
            <Plus className="size-4" /> Add committee
          </button>
        )}
      />
      {adding && <AddCommittee onDone={() => setAdding(false)} />}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label="Committees forming now" value={forming.length} hint={`${data.committees.length} in the chart`} icon={<Building2 className="size-4" />} />
        <StatCard label="Seats filled" value={`${filled} / ${seats}`} hint="in committees forming now" icon={<Users className="size-4" />} />
        <StatCard label="Suggestions to decide" value={suggested} hint="open one to accept or remove it" icon={<Flag className="size-4" />} />
      </div>

      <section className="rounded-lg border border-teal-900 bg-teal-900 p-4 text-white sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-xl">
            <h2 className="font-display text-lg font-semibold">General Body</h2>
            <p className="text-sm text-white/70">
              The party&rsquo;s highest body. Meets once a year, elects the leadership, approves the constitution, accounts and manifesto, and can remove any leader.
            </p>
          </div>
          <details className="w-full text-sm sm:w-auto sm:max-w-md">
            <summary className="cursor-pointer font-semibold text-gold-400">Who sits in it</summary>
            <ul className="mt-2 space-y-1.5 text-white/80">
              {generalBodyMembers.map((m) => (
                <li key={m.who}><span className="font-semibold text-white">{m.who}:</span> {m.detail}</li>
              ))}
            </ul>
          </details>
        </div>
        {general.length > 0 && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{general.map((c) => <CommitteeTile key={c.id} c={c} />)}</div>
        )}
      </section>
      <Stem />

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="flex min-w-0 flex-col">
          <Group title="Leadership" icon={<Landmark className="size-4" />} note="The Founder is President until the first internal elections, then keeps a permanent seat and protected powers">
            <div className="grid gap-2 sm:grid-cols-2">{leadership.map((c) => <CommitteeTile key={c.id} c={c} />)}</div>
          </Group>
        </div>
        <Group title="Independent bodies" tone="gold" icon={<Scale className="size-4" />} note="Answer to the General Body, not the President">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">{independent.map((c) => <CommitteeTile key={c.id} c={c} tone="gold" />)}</div>
        </Group>
      </div>

      <Stem />
      <div aria-hidden className="ml-[13.5%] mr-[13.5%] hidden h-px bg-teal-600/40 xl:block" />
      <div className="grid gap-4 xl:grid-cols-[1fr_1.7fr_1fr]">
        <div className="flex min-w-0 flex-col">
          <Stem className="hidden xl:block" />
          <Group title="Departments" icon={<Building2 className="size-4" />} note="Run the party office">
            <div className="grid gap-2">{departments.map((c) => <CommitteeTile key={c.id} c={c} />)}</div>
          </Group>
        </div>
        <div className="flex min-w-0 flex-col">
          <Stem className="hidden xl:block" />
          <Group title="Frontal wings" icon={<Users className="size-4" />} note="Skill-based and community wings">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Functional</p>
            <div className="grid gap-2 sm:grid-cols-2">{functional.map((c) => <CommitteeTile key={c.id} c={c} />)}</div>
            <p className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-wide text-muted">Community</p>
            <div className="grid gap-2 sm:grid-cols-2">{community.map((c) => <CommitteeTile key={c.id} c={c} />)}</div>
          </Group>
        </div>
        <div className="flex min-w-0 flex-col">
          <Stem className="hidden xl:block" />
          <Group title="State units" icon={<MapPin className="size-4" />} note="A committee for every area, state to booth">
            <div className="space-y-4">
              {data.states.map((s) => (
                <div key={s.code} className="rounded-md border border-line bg-white p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">{s.name}</p>
                    {s.unitId && <Link href={`/admin/organisation?unit=${s.unitId}`} className="text-xs font-semibold text-teal-700 hover:text-teal-900">{s.openLabel}</Link>}
                  </div>
                  <ol className="relative space-y-2 border-l border-teal-600/30 pl-4">
                    {s.levels.map((l) => (
                      <li key={l.type} className="relative">
                        <span aria-hidden className={cx("absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-white", l.formed ? "bg-teal-600" : "bg-line")} />
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="text-ink">{unitLabels[l.type]}</span>
                          <span className="text-xs tabular-nums text-muted">
                            {l.units ? `${l.formed} of ${l.units} committees` : "no units yet"}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
              <p className="text-xs text-muted">
                Open a state, then any district, constituency, mandal, village or booth under it. Each area has a &ldquo;Form committee&rdquo; button and a list of the areas below it.
              </p>
            </div>
          </Group>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="size-3 rounded border border-line bg-white" /> Forming now</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded border border-line bg-white opacity-60" /> Later phase (grey name)</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded border border-dashed border-gold-500 bg-gold-50" /> Suggested, not agreed yet</span>
      </div>
    </div>
  );
}
