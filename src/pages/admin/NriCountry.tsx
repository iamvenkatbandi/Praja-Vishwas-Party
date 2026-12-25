import { useParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { AddPlaceSeat, CITY, Filled, FormPlaceCommittee, HoldNote, More, SeatRow } from "./NriParts";
import { Card, PageHead, cx } from "./ui";

/** One NRI Wing country: its committee, its City Committees, and City Coordinators for small cities. */
export default function NriCountry() {
  const { id } = useParams();
  const { country, region, onHold, cities } = useView("admin.nricountry", { id: id || "" });
  const small = country.seats.filter((s) => s.title.startsWith(CITY));
  const seats = country.seats.filter((s) => !s.title.startsWith(CITY));
  const open = country.canEdit && !onHold;
  const place = country.name.replace(/ Committee$/, "");

  return (
    <div className="pb-8">
      <AdminTitle title={country.name} />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <Link href="/admin/nri-wing" className="hover:text-teal-700">NRI Wing</Link>
        {region && (<><span aria-hidden>/</span><span>{region.name}</span></>)}
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">{place}</span>
      </nav>
      <PageHead eyebrow={region ? `NRI Wing · ${region.name}` : "NRI Wing"} title={country.name} sub={country.purpose} />

      <ol className="mb-6 flex flex-wrap items-center gap-2 text-sm" aria-label="How the country is organised">
        {["Country Convener", "City Committees", "Volunteers"].map((x, i) => (
          <li key={x} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden className="text-muted">→</span>}
            <span className={cx("rounded-full border px-3 py-1 font-semibold", i === 0 ? "border-teal-800 bg-teal-800 text-white" : i === 1 ? "border-gold-400 bg-gold-50 text-gold-600" : "border-line bg-white text-muted")}>{x}</span>
          </li>
        ))}
      </ol>
      {onHold && <HoldNote />}

      <Card title={country.name} actions={<span className="flex items-center gap-3"><Filled part={country} /><More part={country} /></span>} className="mb-6">
        <ul className="divide-y divide-line">{seats.map((s) => <SeatRow key={s.id} part={country} seat={s} held={onHold} />)}</ul>
      </Card>

      <h2 className="mb-1 font-display text-lg font-semibold text-ink">City Committees ({cities.length})</h2>
      <p className="mb-3 text-sm text-muted">Each has a City Coordinator and 4 members, and reports to the Country Convener. Volunteers are the party members living in the city.</p>
      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        {cities.map((c) => (
          <Card key={c.id} title={c.name} actions={<span className="flex items-center gap-3"><Filled part={c} /><More part={c} /></span>} className="border-gold-400/60">
            <ul className="divide-y divide-line">{c.seats.map((s) => <SeatRow key={s.id} part={c} seat={s} held={onHold} />)}</ul>
          </Card>
        ))}
        {!cities.length && <p className="text-sm text-muted">No city committee yet.</p>}
      </div>

      <Card title="Small cities" className="max-w-2xl">
        <p className="text-sm text-muted">A city with only a few members has just a City Coordinator. Form a committee when it grows.</p>
        {small.length > 0 && <ul className="divide-y divide-line">{small.map((s) => <SeatRow key={s.id} part={country} seat={s} title={s.title.slice(CITY.length)} held={onHold} />)}</ul>}
        {open && (
          <>
            <AddPlaceSeat part={country} prefix={CITY} placeholder="City, e.g. Boston" button="Add city" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-gold-600">Form a City Committee</p>
            <FormPlaceCommittee parentId={country.id} placeholder="City, e.g. Boston" button="Form committee" />
          </>
        )}
      </Card>
    </div>
  );
}
