import { ChevronRight } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { AddPlaceSeat, CITY, CONTACT, Filled, FormPlaceCommittee, HoldNote, More, SeatRow } from "./NriParts";
import { Card, PageHead, cx } from "./ui";

/** The NRI Wing's organisation: its committee, 4 teams, and 5 regions with their country committees. */
export default function NriWing() {
  const { wing, teams, regions, canEdit } = useView("admin.nriwing");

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
        {["NRI Wing President", "4 teams and 5 Region Heads", "Country Committees", "City Committees", "Volunteers"].map((x, i) => (
          <li key={x} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden className="text-muted">→</span>}
            <span className={cx("rounded-full border px-3 py-1 font-semibold", i === 0 ? "border-teal-800 bg-teal-800 text-white" : i === 1 ? "border-teal-600/40 bg-teal-50 text-teal-800" : "border-gold-400 bg-gold-50 text-gold-600")}>{x}</span>
          </li>
        ))}
      </ol>

      {wing && (
        <Card title="Wing committee" actions={<span className="flex items-center gap-3"><Filled part={wing} /><More part={wing} /></span>} className="mb-6">
          <ul className="divide-y divide-line">{wing.seats.map((s) => <SeatRow key={s.id} part={wing} seat={s} />)}</ul>
        </Card>
      )}

      <h2 className="mb-1 font-display text-lg font-semibold text-ink">Teams</h2>
      <p className="mb-3 text-sm text-muted">Each team has a Head and 2 members, and reports to the wing President.</p>
      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        {teams.map((t) => (
          <Card key={t.id} title={t.name} actions={<span className="flex items-center gap-3"><Filled part={t} /><More part={t} /></span>}>
            {t.purpose && <p className="text-sm text-muted">{t.purpose}</p>}
            <ul className="divide-y divide-line">{t.seats.map((s) => <SeatRow key={s.id} part={t} seat={s} />)}</ul>
          </Card>
        ))}
      </div>

      <h2 className="mb-1 font-display text-lg font-semibold text-ink">Regions</h2>
      <p className="mb-3 text-sm text-muted">
        Each Region Head leads the Country Committees in the region. Open a country for its City Committees. A country with few members has one Country Contact instead.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {regions.map((r) => {
          const contacts = r.seats.filter((s) => s.title.startsWith(CONTACT));
          const oldCities = r.seats.filter((s) => s.title.startsWith(CITY));
          const others = r.seats.filter((s) => !s.title.startsWith(CONTACT) && !s.title.startsWith(CITY));
          const open = r.canEdit && !r.onHold;
          return (
            <Card key={r.id} title={r.name} actions={<span className="flex items-center gap-3"><Filled part={r} /><More part={r} /></span>} className={r.onHold ? "border-red-200" : "border-gold-400/60"}>
              {r.purpose && <p className="text-sm text-muted">{r.purpose}</p>}
              {r.onHold && <HoldNote />}
              <ul className="divide-y divide-line">{others.map((s) => <SeatRow key={s.id} part={r} seat={s} held={r.onHold} />)}</ul>
              {(
                <>
                  <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-gold-600">Country Committees ({r.countries.length})</p>
                  {r.countries.length ? (
                    <ul className="mt-1 divide-y divide-line rounded-lg border border-line">
                      {r.countries.map((c) => (
                        <li key={c.id}>
                          <Link href={`/admin/nri-wing/${c.id}`} className="flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-teal-50">
                            <span className="flex-1 font-semibold text-ink">{c.name}</span>
                            <span className="text-xs tabular-nums text-muted">{c.cities} {c.cities === 1 ? "city" : "cities"}{c.smallCities ? ` + ${c.smallCities} small` : ""} · {c.filled} of {c.seats} appointed</span>
                            <ChevronRight className="size-4 text-muted" aria-hidden />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="py-2 text-sm text-muted">No country committee yet.</p>
                  )}
                  {open && <FormPlaceCommittee parentId={r.id} placeholder="Country, e.g. Sweden" button="Form committee" />}
                  {(!r.onHold || contacts.length > 0) && <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-gold-600">Country Contacts ({contacts.length})</p>}
                  {contacts.length ? (
                    <ul className="divide-y divide-line">{contacts.map((s) => <SeatRow key={s.id} part={r} seat={s} title={s.title.slice(CONTACT.length)} held={r.onHold} />)}</ul>
                  ) : (
                    !r.onHold && <p className="py-1 text-sm text-muted">For a country with only a few members.</p>
                  )}
                  {open && <AddPlaceSeat part={r} prefix={CONTACT} placeholder="Country, e.g. Sweden" button="Add contact" />}
                </>
              )}
              {oldCities.length > 0 && (
                <>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-gold-600">City Coordinators added earlier ({oldCities.length})</p>
                  <ul className="divide-y divide-line">{oldCities.map((s) => <SeatRow key={s.id} part={r} seat={s} title={s.title.slice(CITY.length)} held={r.onHold} />)}</ul>
                </>
              )}
            </Card>
          );
        })}
      </div>
      {canEdit && <p className="mt-4 text-xs text-muted">Only the Founder forms committees and adds contacts here.</p>}
    </div>
  );
}
