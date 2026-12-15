import Link from "next/link";
import { redirect } from "next/navigation";
import { read, tx } from "@/lib/db";
import { requireAdmin, can, inScope } from "@/lib/auth";
import { childTypes, pathOf, seedBaseUnits, subtreeIds, unitLabels } from "@/lib/org";
import { states } from "@/lib/places";
import { addUnits, deleteUnit, renameUnit, setIncharge } from "../../org-actions";
import { Card, PageHead, btn, input } from "../../ui";

export const metadata = { title: "Organisation" };

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-2xl bg-white ring-1 ring-line p-4">
      <p className="text-[12px] uppercase tracking-[0.12em] text-muted font-semibold">{label}</p>
      <p className="font-display text-3xl font-semibold text-teal-800 mt-1">{value}</p>
      {sub && <p className="text-[13px] text-muted">{sub}</p>}
    </div>
  );
}

export default async function Organisation({ searchParams }: PageProps<"/admin/organisation">) {
  const u = await requireAdmin();
  if (!can.seeOrg(u)) redirect("/admin");
  const sp = await searchParams;
  const unitId = typeof sp.unit === "string" ? sp.unit : undefined;

  let units = await read((db) => db.units);
  if (!units.some((x) => x.type === "district")) {
    units = await tx((db) => {
      seedBaseUnits(db.units);
      return db.units;
    });
  }
  const members = await read((db) => db.members.map((m) => ({ id: m.id, state: m.state, district: m.district, unitId: m.unitId })));

  // District coordinators land on their own district.
  if (!unitId && u.scopeDistrict) {
    const mine = units.find((x) => x.type === "district" && x.district === u.scopeDistrict && x.state === u.scopeState);
    if (mine) redirect(`/admin/organisation?unit=${mine.id}`);
  }

  const unit = unitId ? units.find((x) => x.id === unitId) : undefined;
  if (unitId && (!unit || !inScope(u, unit))) redirect("/admin/organisation");
  const editable = can.editOrg(u) && (!unit || inScope(u, unit));

  if (!unit) {
    const visibleStates = (["AP", "TG"] as const).filter((s) => !u.scopeState || u.scopeState === s);
    return (
      <div className="pb-16">
        <PageHead title="Organisation" sub="State, district, constituency, mandal, village and booth. Click a district to build its committees." />
        <div className="px-6 lg:px-10 space-y-8">
          {visibleStates.map((s) => {
            const st = units.find((x) => x.type === "state" && x.state === s)!;
            const districts = units.filter((x) => x.parentId === st.id).sort((a, b) => a.name.localeCompare(b.name));
            const booths = units.filter((x) => x.type === "booth" && x.state === s);
            return (
              <Card key={s} title={`${states[s].en} · ${districts.length} districts · ${booths.length} booths`}>
                <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
                  {districts.map((d) => {
                    const ids = subtreeIds(units, d.id);
                    const b = units.filter((x) => ids.has(x.id) && x.type === "booth");
                    const filled = b.filter((x) => x.inchargeMemberId).length;
                    const mem = members.filter((m) => m.state === s && m.district === d.district).length;
                    return (
                      <Link key={d.id} href={`/admin/organisation?unit=${d.id}`} className="group rounded-xl ring-1 ring-line p-4 hover:ring-teal-600/50 hover:bg-teal-50/40 transition">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-ink group-hover:text-teal-800">{d.name}</p>
                          <span className={`size-2.5 rounded-full ${d.inchargeMemberId ? "bg-teal-600" : "bg-gold-500"}`} title={d.inchargeMemberId ? "In-charge assigned" : "No in-charge yet"} />
                        </div>
                        <p className="text-[13px] text-muted mt-1">{mem} members · {b.length ? `${filled}/${b.length} booths covered` : "no booths yet"}</p>
                        <div className="mt-3 h-1.5 rounded-full bg-teal-50 overflow-hidden"><div className="h-full bg-teal-600" style={{ width: `${b.length ? (filled / b.length) * 100 : 0}%` }} /></div>
                      </Link>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  const path = pathOf(units, unit.id);
  const children = units.filter((x) => x.parentId === unit.id).sort((a, b) => (Number(a.code) || 0) - (Number(b.code) || 0) || a.name.localeCompare(b.name));
  const ids = subtreeIds(units, unit.id);
  const booths = units.filter((x) => ids.has(x.id) && x.type === "booth");
  const boothsCovered = booths.filter((x) => x.inchargeMemberId).length;
  const memberCount =
    unit.type === "state" ? members.filter((m) => m.state === unit.state).length
    : unit.type === "district" ? members.filter((m) => m.state === unit.state && m.district === unit.district).length
    : members.filter((m) => m.unitId && ids.has(m.unitId)).length;
  const nextTypes = childTypes[unit.type];

  return (
    <div className="pb-16">
      <nav aria-label="Breadcrumb" className="px-6 lg:px-10 pt-6 text-sm text-muted flex flex-wrap gap-1.5">
        <Link href="/admin/organisation" className="hover:text-teal-700">All</Link>
        {path.map((p) => (
          <span key={p.id} className="flex gap-1.5">
            <span aria-hidden>/</span>
            {p.id === unit.id ? <span className="text-ink font-semibold">{p.name}</span> : <Link href={`/admin/organisation?unit=${p.id}`} className="hover:text-teal-700">{p.name}</Link>}
          </span>
        ))}
      </nav>
      <PageHead title={`${unit.code ? `${unit.code}. ` : ""}${unit.name}`} sub={unitLabels[unit.type]} />
      <div className="px-6 lg:px-10 grid xl:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-3">
            <Stat label="Members" value={memberCount} sub={unit.type === "state" || unit.type === "district" ? "living in this area" : "assigned here"} />
            <Stat label="Booths" value={booths.length} sub={`${boothsCovered} with an in-charge`} />
            <Stat label="Booth coverage" value={`${booths.length ? Math.round((boothsCovered / booths.length) * 100) : 0}%`} />
          </div>

          <Card title={nextTypes.length ? `${nextTypes.map((t) => unitLabels[t]).join(" or ")} units (${children.length})` : "Booth"}>
            {children.length ? (
              <ul className="divide-y divide-line">
                {children.map((c) => {
                  const cIds = subtreeIds(units, c.id);
                  const cb = units.filter((x) => cIds.has(x.id) && x.type === "booth");
                  return (
                    <li key={c.id}>
                      <Link href={`/admin/organisation?unit=${c.id}`} className="flex items-center gap-4 py-3 hover:bg-teal-50/40 -mx-2 px-2 rounded-lg">
                        <span className={`size-2.5 shrink-0 rounded-full ${c.inchargeMemberId ? "bg-teal-600" : "bg-gold-500"}`} />
                        <span className="flex-1 min-w-0">
                          <span className="font-semibold text-ink">{c.code ? `${c.code}. ` : ""}{c.name}</span>
                          <span className="block text-[13px] text-muted">{unitLabels[c.type]}{c.inchargeName ? ` · In-charge: ${c.inchargeName}` : " · No in-charge yet"}</span>
                        </span>
                        {c.type !== "booth" && <span className="text-[13px] text-muted shrink-0">{cb.length} booths</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-muted">{nextTypes.length ? "Nothing added under this unit yet." : "A booth is the last level. Assign an in-charge on the right."}</p>
            )}
          </Card>

          {editable && nextTypes.length > 0 && (
            <Card title="Add units under this one">
              <form key={unit.id} action={addUnits} className="space-y-3">
                <input type="hidden" name="parentId" value={unit.id} />
                <select name="type" className={input} defaultValue={nextTypes[nextTypes.length - 1]}>
                  {nextTypes.map((t) => <option key={t} value={t}>{unitLabels[t]}</option>)}
                </select>
                <textarea name="names" rows={5} required className={`${input} w-full font-mono`} placeholder={"One per line. For booths add the number first:\n101, ZP High School Room 1\n102, ZP High School Room 2"} />
                <button className={`${btn} bg-teal-700 text-white hover:bg-teal-800`}>Add</button>
              </form>
            </Card>
          )}
        </div>

        <aside className="space-y-6">
          <Card title="In-charge">
            {unit.inchargeName ? (
              <div className="mb-4">
                <p className="font-semibold text-ink">{unit.inchargeName}</p>
                <p className="text-sm text-muted">{can.fullContact(u) ? unit.inchargeMobile : "Contact hidden for your role"}</p>
                {unit.inchargeMemberId && <Link href={`/admin/members/${unit.inchargeMemberId}`} className="text-sm text-teal-700 font-semibold">Open member</Link>}
              </div>
            ) : (
              <p className="mb-4 text-muted">Nobody assigned yet.</p>
            )}
            {editable && (
              <form key={unit.id} action={setIncharge} className="space-y-2">
                <input type="hidden" name="unitId" value={unit.id} />
                <input name="member" className={`${input} w-full`} placeholder="Member number or mobile (blank clears)" />
                <button className={`${btn} bg-ink text-white`}>Save in-charge</button>
                <p className="text-[12px] text-muted">The person must be a registered member. They are also placed in this unit.</p>
              </form>
            )}
          </Card>

          {editable && unit.type !== "state" && unit.type !== "district" && (
            <Card title="Edit">
              <form key={unit.id} action={renameUnit} className="space-y-2">
                <input type="hidden" name="id" value={unit.id} />
                <input name="name" defaultValue={unit.name} className={`${input} w-full`} />
                <input name="code" defaultValue={unit.code} placeholder="Number (optional)" className={`${input} w-full`} />
                <textarea name="notes" defaultValue={unit.notes} rows={3} placeholder="Notes" className={`${input} w-full`} />
                <button className={`${btn} bg-ink text-white`}>Save</button>
              </form>
              {children.length === 0 && (
                <form action={deleteUnit} className="mt-4 pt-4 border-t border-line">
                  <input type="hidden" name="id" value={unit.id} />
                  <button className={`${btn} bg-red-50 text-red-700 hover:bg-red-100`}>Remove this unit</button>
                </form>
              )}
            </Card>
          )}
          {unit.notes && !editable && <Card title="Notes"><p className="whitespace-pre-line">{unit.notes}</p></Card>}
        </aside>
      </div>
    </div>
  );
}
