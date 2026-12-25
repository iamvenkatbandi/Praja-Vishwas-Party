import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import type { ViewData } from "@server/views";
import { addSeat } from "@/actions";
import AppointForm from "./AppointForm";
import { Card, PageHead, btn, cx, input, primary } from "./ui";

type Part = NonNullable<ViewData<"admin.nriwing">["wing"]>;
type Seat = Part["seats"][number];

const CITY = "City Coordinator, ";

/** One seat: who holds it, and the box to appoint or change them. */
function SeatRow({ part, seat: s, title }: { part: Part; seat: Seat; title?: string }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
      <div className="min-w-[150px] flex-1 text-sm">
        <p className="font-semibold text-ink">{title ?? s.title}</p>
        {s.name ? (
          <p className="text-xs text-muted">
            {s.memberId ? <Link href={`/admin/members/${s.memberId}`} className="font-medium text-teal-700 hover:text-teal-900">{s.name}</Link> : <span className="font-medium text-ink">{s.name}</span>}
            {s.memberNo ? `, ${s.memberNo}` : ", not a member yet"}
          </p>
        ) : (
          <p className="text-xs text-gold-600">Nobody yet</p>
        )}
      </div>
      {part.canEdit && <AppointForm committeeId={part.id} seat={s} />}
    </li>
  );
}

function Filled({ part }: { part: Part }) {
  const filled = part.seats.filter((s) => s.name).length;
  return <span className="text-xs tabular-nums text-muted">{filled} of {part.seats.length} appointed</span>;
}

/** Adds a City Coordinator seat to a region, for one city. */
function AddCity({ region }: { region: Part }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const city = String(new FormData(form).get("city") || "").trim();
    if (!city) return;
    if (region.seats.some((s) => s.title.toLowerCase() === (CITY + city).toLowerCase())) return setError(`${city} is already added.`);
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.set("committeeId", region.id);
      fd.set("title", CITY + city);
      await addSeat(fd);
      form.reset();
    } catch {
      setError("Not saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-3 border-t border-line pt-3">
      <div className="flex gap-2">
        <input name="city" required maxLength={50} placeholder="City, e.g. Dubai" aria-label={`New city in the ${region.name}`} className={cx(input, "w-full min-w-0")} />
        <button disabled={busy} className={cx(btn, primary, "shrink-0 px-3")}><Plus className="size-4" /> {busy ? "Adding…" : "Add city"}</button>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </form>
  );
}

/** The NRI Wing's organisation: its committee, 4 teams, and 5 regions with a City Coordinator for each city. */
export default function NriWing() {
  const { wing, teams, regions, canEdit } = useView("admin.nriwing");
  const more = (p: Part) => (
    <Link href={`/admin/organisation/committees/${p.id}`} className="text-xs font-semibold text-teal-700 hover:text-teal-900">
      {p.canEdit ? "Letters and more" : "Open"}
    </Link>
  );

  return (
    <div className="pb-8">
      <AdminTitle title="NRI Wing" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">NRI Wing</span>
      </nav>
      <PageHead eyebrow="Community wing" title="NRI Wing" sub={wing?.purpose || "For Telugu people living abroad."} />

      <ol className="mb-6 flex flex-wrap items-center gap-2 text-sm" aria-label="How the wing is organised">
        {["NRI Wing President", "4 teams and 5 Region Heads", "City Coordinators", "Volunteers"].map((x, i) => (
          <li key={x} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden className="text-muted">→</span>}
            <span className={cx("rounded-full border px-3 py-1 font-semibold", i === 0 ? "border-teal-800 bg-teal-800 text-white" : i === 1 ? "border-teal-600/40 bg-teal-50 text-teal-800" : "border-gold-400 bg-gold-50 text-gold-600")}>{x}</span>
          </li>
        ))}
      </ol>

      {wing && (
        <Card title="Wing committee" actions={<span className="flex items-center gap-3"><Filled part={wing} />{more(wing)}</span>} className="mb-6">
          <ul className="divide-y divide-line">{wing.seats.map((s) => <SeatRow key={s.id} part={wing} seat={s} />)}</ul>
        </Card>
      )}

      <h2 className="mb-1 font-display text-lg font-semibold text-ink">Teams</h2>
      <p className="mb-3 text-sm text-muted">Each team has a Head and 2 members, and reports to the wing President.</p>
      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        {teams.map((t) => (
          <Card key={t.id} title={t.name} actions={<span className="flex items-center gap-3"><Filled part={t} />{more(t)}</span>}>
            {t.purpose && <p className="text-sm text-muted">{t.purpose}</p>}
            <ul className="divide-y divide-line">{t.seats.map((s) => <SeatRow key={s.id} part={t} seat={s} />)}</ul>
          </Card>
        ))}
      </div>

      <h2 className="mb-1 font-display text-lg font-semibold text-ink">Regions</h2>
      <p className="mb-3 text-sm text-muted">
        Each region has a Region Head and a City Coordinator for each city.{canEdit ? " Add a city when it has enough members." : ""} Volunteers are members who help their City Coordinator.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {regions.map((r) => {
          const cities = r.seats.filter((s) => s.title.startsWith(CITY));
          const others = r.seats.filter((s) => !s.title.startsWith(CITY));
          return (
            <Card key={r.id} title={r.name} actions={<span className="flex items-center gap-3"><Filled part={r} />{more(r)}</span>} className="border-gold-400/60">
              {r.purpose && <p className="text-sm text-muted">{r.purpose}</p>}
              <ul className="divide-y divide-line">{others.map((s) => <SeatRow key={s.id} part={r} seat={s} />)}</ul>
              <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-gold-600">City Coordinators ({cities.length})</p>
              {cities.length ? (
                <ul className="divide-y divide-line">{cities.map((s) => <SeatRow key={s.id} part={r} seat={s} title={s.title.slice(CITY.length)} />)}</ul>
              ) : (
                <p className="py-2 text-sm text-muted">No city added yet.</p>
              )}
              {r.canEdit && <AddCity region={r} />}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
