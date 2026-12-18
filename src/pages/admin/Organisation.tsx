import Link from "@/components/Link";
import { useSearchParams } from "react-router";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { can } from "@/lib/roles";
import { unitLabels } from "@/lib/org-labels";
import { states } from "@/lib/places";
import { addUnits, deleteUnit, formCommittee, renameUnit, setIncharge } from "@/actions";
import OrgTabs from "./OrgTabs";
import { CommitteeTile } from "./OrgChart";
import { Card, PageHead, StatCard, btn, cx, input, primary, secondary } from "./ui";

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <StatCard label={label} value={value} hint={sub} />
  );
}

export default function Organisation() {
  const { me: u } = useView("admin.panel");
  const [sp] = useSearchParams();
  const data = useView("admin.organisation", { unit: sp.get("unit") || undefined });

  if (!data.unit) {
    return (
      <div className="pb-8">
        <AdminTitle title="Organisation" />
        <PageHead title="Organisation" sub="State, district, constituency, mandal, village and booth. Click a district to build its committees." />
        <OrgTabs />
        <div className="space-y-8">
          {data.states.map(({ code: s, districts, booths }) => {
            return (
              <Card key={s} title={`${states[s].en} · ${districts.length} districts · ${booths} booths`}>
                <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
                  {districts.map((d) => {
                    const b = d.booths;
                    const filled = d.covered;
                    const mem = d.members;
                    return (
                      <Link key={d.id} href={`/admin/organisation?unit=${d.id}`} className="group rounded-md border border-line p-4 hover:border-teal-600/50 hover:bg-teal-50/40 transition">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-ink group-hover:text-teal-800">{d.name}</p>
                          <span className={`size-2.5 rounded-full ${d.inchargeMemberId ? "bg-teal-600" : "bg-gold-500"}`} title={d.inchargeMemberId ? "In-charge assigned" : "No in-charge yet"} />
                        </div>
                        <p className="text-[13px] text-muted mt-1">{mem} members · {b ? `${filled}/${b} booths covered` : "no booths yet"}</p>
                        <div className="mt-3 h-1.5 rounded-full bg-teal-50 overflow-hidden"><div className="h-full bg-teal-600" style={{ width: `${b ? (filled / b) * 100 : 0}%` }} /></div>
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

  const { unit, path, children, booths, boothsCovered, memberCount, nextTypes, editable, committees, committeeName, wingOptions } = data;
  const area = committees.find((c) => c.kind === "area");
  const wings = committees.filter((c) => c.kind === "wing");
  const openWings = wingOptions.filter((w) => !wings.some((c) => c.key === w.key));

  return (
    <div className="pb-8">
      <AdminTitle title={unit.name} />
      <nav aria-label="Breadcrumb" className="pt-6 text-sm text-muted flex flex-wrap gap-1.5">
        <Link href="/admin/organisation" className="hover:text-teal-700">Area units</Link>
        {path.map((p) => (
          <span key={p.id} className="flex gap-1.5">
            <span aria-hidden>/</span>
            {p.id === unit.id ? <span className="text-ink font-semibold">{p.name}</span> : <Link href={`/admin/organisation?unit=${p.id}`} className="hover:text-teal-700">{p.name}</Link>}
          </span>
        ))}
      </nav>
      <PageHead title={`${unit.code ? `${unit.code}. ` : ""}${unit.name}`} sub={unitLabels[unit.type]} />
      <OrgTabs />
      <div className="grid xl:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-3">
            <Stat label="Members" value={memberCount} sub={unit.type === "state" || unit.type === "district" ? "living in this area" : "assigned here"} />
            <Stat label="Booths" value={booths} sub={`${boothsCovered} with an in-charge`} />
            <Stat label="Booth coverage" value={`${booths ? Math.round((boothsCovered / booths) * 100) : 0}%`} />
          </div>

          <Card title="Committee" actions={area && <Link href={`/admin/organisation/committees/${area.id}`} className="text-sm font-semibold text-teal-700 hover:text-teal-900">Open and fill seats</Link>}>
            {area ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <CommitteeTile c={area} />
                {wings.map((w) => <CommitteeTile key={w.id} c={w} />)}
              </div>
            ) : editable ? (
              <form action={formCommittee} className="flex flex-wrap items-center justify-between gap-3">
                <input type="hidden" name="unitId" value={unit.id} />
                <p className="text-sm text-muted">No {committeeName.toLowerCase()} yet. Forming it adds the standard seats for this level; you then fill them with members.</p>
                <button className={cx(btn, primary)}>Form {committeeName.toLowerCase()}</button>
              </form>
            ) : (
              <p className="text-sm text-muted">No committee formed here yet.</p>
            )}
            {!area && wings.length > 0 && (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">{wings.map((w) => <CommitteeTile key={w.id} c={w} />)}</div>
            )}
            {editable && openWings.length > 0 && (
              <form action={formCommittee} className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                <input type="hidden" name="unitId" value={unit.id} />
                <select name="wingKey" aria-label="Wing" className={cx(input, "min-w-[220px] flex-1")}>
                  {openWings.map((w) => <option key={w.key} value={w.key}>{w.name}</option>)}
                </select>
                <button className={cx(btn, secondary)}>Form wing here</button>
              </form>
            )}
          </Card>

          <Card title={nextTypes.length ? `${nextTypes.map((t) => unitLabels[t]).join(" or ")} units (${children.length})` : "Booth"}>
            {children.length ? (
              <ul className="divide-y divide-line">
                {children.map((c) => {
                  return (
                    <li key={c.id}>
                      <Link href={`/admin/organisation?unit=${c.id}`} className="flex items-center gap-4 py-3 hover:bg-teal-50/40 -mx-2 px-2 rounded-lg">
                        <span className={`size-2.5 shrink-0 rounded-full ${c.inchargeMemberId ? "bg-teal-600" : "bg-gold-500"}`} />
                        <span className="flex-1 min-w-0">
                          <span className="font-semibold text-ink">{c.code ? `${c.code}. ` : ""}{c.name}</span>
                          <span className="block text-[13px] text-muted">{unitLabels[c.type]}{c.inchargeName ? ` · In-charge: ${c.inchargeName}` : " · No in-charge yet"}</span>
                        </span>
                        {c.type !== "booth" && <span className="text-[13px] text-muted shrink-0">{c.booths} booths</span>}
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
                <button className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Add</button>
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
                <button className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Save in-charge</button>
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
                <button className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Save</button>
              </form>
              {children.length === 0 && (
                <form action={deleteUnit} className="mt-4 pt-4 border-t border-line">
                  <input type="hidden" name="id" value={unit.id} />
                  <button className={`${btn} border border-red-200 bg-red-50 text-red-700 hover:bg-red-100`}>Remove this unit</button>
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
