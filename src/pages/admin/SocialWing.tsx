import { useState } from "react";
import { useSearchParams } from "react-router";
import { Flag, MapPin, Megaphone, Plus, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import type { ViewData } from "@server/views";
import { SOCIAL_WING, statusLabels } from "@/lib/org-plan";
import { unitLabels } from "@/lib/org-labels";
import { addCommittee } from "@/actions";
import { Group, Stem } from "./OrgChart";
import SocialMap from "./SocialMap";
import { Card, PageHead, StatCard, btn, cx, input, primary, secondary } from "./ui";

type Data = ViewData<"admin.socialwing">;
type Team = Data["teams"][number];

/** One team: what it does and every seat with the person in it. */
function TeamCard({ c }: { c: Team }) {
  const later = c.status !== "active";
  return (
    <Link
      href={`/admin/organisation/committees/${c.id}`}
      className={cx("group flex h-full flex-col rounded-md border bg-white p-4 transition hover:shadow-sm", later ? "border-dashed border-line hover:border-teal-600/50" : "border-line hover:border-teal-600/50")}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className={cx("text-sm font-semibold leading-snug group-hover:text-teal-800", later ? "text-muted" : "text-ink")}>{c.name}</h3>
        {later ? (
          <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">{(c.status === "planned" && c.phase) || statusLabels[c.status]}</span>
        ) : (
          <span className="shrink-0 text-xs tabular-nums text-muted">{c.filled}/{c.seats}</span>
        )}
      </div>
      {c.purpose && <p className="mt-1 text-xs leading-relaxed text-muted">{c.purpose}</p>}
      <ul className="mt-3 space-y-1.5 border-t border-line pt-3 text-xs">
        {c.seatList.map((s) => (
          <li key={s.id} className="flex items-baseline justify-between gap-3">
            <span className="text-ink">{s.title}</span>
            <span className={cx("shrink-0 text-right", s.name ? "max-w-[50%] truncate font-semibold text-teal-800" : "text-gold-600")}>{s.name || "Open"}</span>
          </li>
        ))}
      </ul>
    </Link>
  );
}

function AddTeam({ onDone }: { onDone: () => void }) {
  return (
    <Card title="Add a team to the Social Media Wing" className="mb-6">
      <form
        action={async (fd) => {
          await addCommittee(fd);
          onDone();
        }}
        className="grid gap-3 md:grid-cols-2"
      >
        <input type="hidden" name="kind" value="wing" />
        <input type="hidden" name="group" value="Functional" />
        <input type="hidden" name="under" value={SOCIAL_WING} />
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Name</span>
          <input name="name" required maxLength={120} className={cx(input, "w-full")} />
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
          <textarea name="seats" rows={4} className={cx(input, "w-full font-mono")} placeholder={"Head\nMember x3"} />
          <span className="mt-1 block text-xs text-muted">Write &ldquo;Member x3&rdquo; for three seats called Member. You can change seats later.</span>
        </label>
        <div className="flex gap-2 md:col-span-2">
          <button className={cx(btn, primary)}>Add team</button>
          <button type="button" onClick={onDone} className={cx(btn, secondary)}>Cancel</button>
        </div>
      </form>
    </Card>
  );
}

/** How far one level of a state has a social media in-charge, with the areas inside. */
function Level({ level: l }: { level: Data["states"][number]["levels"][number] }) {
  const count = l.units ? `${l.filled} of ${l.units} in place` : "no areas added yet";
  const row = (
    <>
      <span className="font-medium text-ink">{unitLabels[l.type]}</span>
      <span className="ml-auto text-xs tabular-nums text-muted">{count}</span>
    </>
  );
  if (!l.areas.length) return <li className="flex items-baseline gap-2 py-2 pl-5 text-sm">{row}</li>;
  return (
    <li>
      <details>
        <summary className="cursor-pointer py-2 text-sm marker:text-teal-600">
          <span className="inline-flex w-[calc(100%-1.25rem)] items-baseline gap-2">{row}</span>
        </summary>
        <ul className="mb-2 max-h-72 space-y-1 overflow-y-auto border-l border-teal-600/30 pl-4 text-xs">
          {l.areas.map((a) => (
            <li key={a.id} className="flex items-baseline justify-between gap-3">
              <Link href={`/admin/organisation?unit=${a.id}`} className="text-teal-700 hover:text-teal-900">{a.name}</Link>
              <span className={a.person ? "font-semibold text-ink" : "text-gold-600"}>{a.person || "Open"}</span>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

const views = [
  { key: "map", label: "Organisation map", sub: "Every level from the main party to the village: its accounts, its people and what each person does." },
  { key: "teams", label: "Teams and seats", sub: "The wing's lead, committee and teams, and the in-charge in each area. Open any box to put people in its seats." },
] as const;

/** The Social Media Wing: the map of accounts and people at every level, and the teams with their seats. */
export default function SocialWing() {
  const [sp] = useSearchParams();
  const view = views.find((v) => v.key === sp.get("view")) ?? views[0];
  return (
    <div className="pb-8">
      <AdminTitle title="Social Media Wing" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">Social Media Wing</span>
      </nav>
      <PageHead title="Social Media Wing" sub={view.sub} />
      <nav aria-label="Social Media Wing pages" className="mb-6 flex gap-6 border-b border-line text-sm">
        {views.map((v) => (
          <Link
            key={v.key}
            href={v.key === "map" ? "/admin/social-media-wing" : `/admin/social-media-wing?view=${v.key}`}
            aria-current={v === view ? "page" : undefined}
            className={cx("-mb-px border-b-2 pb-2.5 font-medium", v === view ? "border-teal-700 text-teal-800" : "border-transparent text-muted hover:text-ink")}
          >
            {v.label}
          </Link>
        ))}
      </nav>
      {view.key === "map" ? <SocialMap /> : <WingTeams />}
    </div>
  );
}

/** The wing's organisation chart: lead, wing committee, teams, and in-charges in each area. */
function WingTeams() {
  const { lead, wing, teams, states, canEdit } = useView("admin.socialwing");
  const [adding, setAdding] = useState(false);
  const forming = [...(wing ? [wing] : []), ...teams].filter((c) => c.status === "active");
  const seats = forming.reduce((n, c) => n + c.seats, 0);
  const filled = forming.reduce((n, c) => n + c.filled, 0);
  const now = teams.filter((c) => c.status === "active");
  const later = teams.filter((c) => c.status !== "active");
  const districts = states.flatMap((s) => s.levels.filter((l) => l.type === "district"));
  const total = (k: "units" | "filled") => districts.reduce((n, l) => n + l[k], 0);

  return (
    <>
      {canEdit && !adding && (
        <div className="mb-4 flex justify-end">
          <button onClick={() => setAdding(true)} className={cx(btn, primary)}>
            <Plus className="size-4" /> Add team
          </button>
        </div>
      )}
      {adding && <AddTeam onDone={() => setAdding(false)} />}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label="Teams forming now" value={now.length} hint={`${teams.length} in the chart`} icon={<Flag className="size-4" />} />
        <StatCard label="Seats filled" value={`${filled} / ${seats}`} hint="wing committee and teams forming now" icon={<Users className="size-4" />} />
        <StatCard label="District in-charges" value={`${total("filled")} / ${total("units")}`} hint="districts with a social media person" icon={<MapPin className="size-4" />} />
      </div>

      {lead && (
        <>
          <Link href={`/admin/organisation/committees/${lead.committeeId}`} className="mx-auto block max-w-sm rounded-lg border border-teal-900 bg-teal-900 p-4 text-center text-white hover:bg-teal-800">
            <p className="text-xs text-white/70">{lead.title}</p>
            <p className={cx("mt-0.5 font-display text-lg font-semibold", !lead.name && "text-gold-400")}>{lead.name || "Open seat"}</p>
          </Link>
          <Stem />
        </>
      )}
      {wing ? (
        <div className="mx-auto max-w-xl"><TeamCard c={{ ...wing, name: "Wing committee" }} /></div>
      ) : (
        <p className="mx-auto max-w-xl rounded-md border border-dashed border-line bg-white p-4 text-center text-sm text-muted">The wing&rsquo;s own committee was removed from the Party Chart.</p>
      )}
      <Stem />

      <Group title="Teams" icon={<Megaphone className="size-4" />} note="Each Head reports to the wing's President">
        {now.length > 0 && <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{now.map((c) => <TeamCard key={c.id} c={c} />)}</div>}
        {later.length > 0 && (
          <>
            <p className="mb-2 mt-5 text-xs font-semibold text-muted">Later</p>
            <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{later.map((c) => <TeamCard key={c.id} c={c} />)}</div>
          </>
        )}
      </Group>
      <Stem />

      <Group title="In the states" icon={<MapPin className="size-4" />} note="The social media seat on each area's committee, or the President of its own Social Media Wing">
        <div className="grid items-start gap-3 md:grid-cols-2">
          {states.map((s) => (
            <div key={s.code} className="rounded-md border border-line bg-white p-4">
              <h3 className="text-sm font-semibold text-ink">{s.name}</h3>
              <ul className="mt-1 divide-y divide-line">{s.levels.map((l) => <Level key={l.type} level={l} />)}</ul>
            </div>
          ))}
        </div>
      </Group>
    </>
  );
}
