import { useEffect, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { farmFamily, farmField, farmHead, farmTypes } from "@/lib/farmers";
import { loadMandals, type Mandal } from "@/lib/mandals";
import { usePathname } from "@/lib/nav";
import { states } from "@/lib/places";
import { can } from "@/lib/roles";
import { wingStatus, type WingPlace } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field } from "./deskParts";
import { DayPill, Pill } from "./legalParts";
import { Badge, Card, PageHead, btn, cx, input, primary } from "./ui";

/* Pieces shared by the Farmers' Wing pages. */

export const FARMERS = "/admin/farmers-wing";
export const wide = cx(input, "w-full");
export type FarmRow = ViewData<"admin.farmersdesk">["cases"][number];

function FarmersTabs() {
  const { me: u } = useView("admin.panel");
  const path = usePathname();
  const calls = can.farmers(u) && u.role !== "farmers_family";
  const field = can.farmers(u) && farmField(u);
  const tabs = [
    { href: FARMERS, label: "Today", show: can.farmers(u) || can.farmersNumbers(u) },
    { href: `${FARMERS}/calls`, label: "Help calls", show: calls },
    { href: `${FARMERS}/damage`, label: "Crop damage", show: calls },
    { href: `${FARMERS}/family`, label: "Family support", show: can.farmers(u) && farmFamily(u) },
    { href: `${FARMERS}/centres`, label: "Buying centres", show: field },
    { href: `${FARMERS}/meetings`, label: "Village meetings", show: field },
    { href: `${FARMERS}/teams`, label: "Teams", show: field },
    { href: `${FARMERS}/report`, label: "Monthly report", show: can.farmers(u) && farmHead(u) },
    { href: `${FARMERS}/map`, label: "Team map", show: can.seeOrg(u) },
  ].filter((t) => t.show);
  if (tabs.length < 2) return null;
  return (
    <nav aria-label="Farmers Wing" className="mb-6 flex gap-1 overflow-x-auto border-b border-line print:hidden">
      {tabs.map((t) => {
        const on = t.href === FARMERS ? path === FARMERS : path.startsWith(t.href);
        return <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={cx("-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm", on ? "border-teal-700 font-semibold text-teal-900" : "border-transparent text-muted hover:text-ink")}>{t.label}</Link>;
      })}
    </nav>
  );
}

export function FarmersHead({ title, sub, actions, eyebrow }: { title: string; sub?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <>
      <AdminTitle title={title === "Farmers Wing" ? title : `${eyebrow ?? title} | Farmers Wing`} />
      <PageHead title={title} sub={sub} actions={actions} eyebrow={eyebrow} />
      <FarmersTabs />
    </>
  );
}

export const NewCall = ({ type }: { type?: string }) => (
  <Link href={`${FARMERS}/new${type ? `?type=${type}` : ""}`} className={cx(btn, primary)}><Plus className="size-4" /> {type === "damage" ? "New crop damage" : type === "family" ? "New family record" : "New help call"}</Link>
);

export const FarmersNotOn = () => (
  <Card title="Not switched on yet"><p className="text-sm">These records need their own private tables. Run <code>supabase/migrations/012_pvp_wings.sql</code> once in the Supabase SQL editor, then open this page again. The team map works already.</p></Card>
);

export const placeOf = (p: { state?: string; district: string; constituency?: string; mandal?: string; village?: string }) => [p.village, p.mandal && `${p.mandal} mandal`, p.district].filter(Boolean).join(", ");

export function FarmRowItem({ c, today }: { c: FarmRow; today: string }) {
  return (
    <li>
      <Link href={`${FARMERS}/problems/${c.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
        <span className="w-20 text-sm text-muted">{c.caseNo}</span>
        <span className="min-w-52 flex-1 font-semibold text-ink">
          {c.title}
          <span className="block text-[13px] font-normal text-muted">{[farmTypes[c.type], placeOf(c), c.holder, c.ticketNo].filter(Boolean).join(" · ")}</span>
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.status !== "closed" && c.nextDate && <span className="text-right text-[13px] text-muted">{c.nextWhat && <span className="block max-w-52 truncate">{c.nextWhat}</span>}<DayPill day={c.nextDate} today={today} /></span>}
        {c.status !== "closed" && c.answered ? <Pill tone="gold">Answer to tell</Pill> : <Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} />}
      </Link>
    </li>
  );
}

type Names = { district: string; name: string }[];
/** State, district, constituency, mandal and village. A login with only one area does not have to choose it. */
export function PlaceFields({ p, constituencies, village }: { p?: Partial<WingPlace>; constituencies: Names; village?: "needed" | "none" }) {
  const { me: u } = useView("admin.panel");
  const [state, setState] = useState<string>(u.scopeState ?? p?.state ?? "");
  const [district, setDistrict] = useState<string>(u.scopeDistrict ?? p?.district ?? "");
  const [mandal, setMandal] = useState(p?.mandal ?? "");
  const [map, setMap] = useState<{ district: string; mandals: Mandal[] }>();
  // Only suggestions: a name that is not on the map can be typed.
  useEffect(() => {
    let stop = false;
    if (district) loadMandals(district).then((mandals) => !stop && setMap({ district, mandals }), () => undefined);
    return () => { stop = true; };
  }, [district]);
  const mandals = map?.district === district ? map.mandals : [];
  const villages = [...new Set(mandals.find((m) => m.en.toLowerCase() === mandal.trim().toLowerCase())?.villages.flatMap((v) => (v.en ? [v.en] : [])) ?? [])];
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {!u.scopeState && (
        <Field label="State">
          <select name="state" required value={state} onChange={(e) => { setState(e.target.value); setDistrict(""); }} className={wide}>
            <option value="" disabled>Choose</option>
            {(["AP", "TG"] as const).map((k) => <option key={k} value={k}>{states[k].en}</option>)}
          </select>
        </Field>
      )}
      {!u.scopeDistrict && (
        <Field label="District">
          <select name="district" required disabled={!state} value={district} onChange={(e) => setDistrict(e.target.value)} className={wide}>
            <option value="" disabled>Choose</option>
            {state && states[state as "AP" | "TG"].districts.map((d) => <option key={d}>{d}</option>)}
          </select>
        </Field>
      )}
      <Field label="Mandal"><input name="mandal" required maxLength={80} list="farm-mandals" value={mandal} onChange={(e) => setMandal(e.target.value)} autoComplete="off" className={wide} /></Field>
      <datalist id="farm-mandals">{mandals.map((m) => <option key={m.en} value={m.en} />)}</datalist>
      {village !== "none" && <Field label={village === "needed" ? "Village" : "Village, if known"}><input name="village" required={village === "needed"} maxLength={80} list="farm-villages" defaultValue={p?.village} autoComplete="off" className={wide} /></Field>}
      <datalist id="farm-villages">{villages.map((v) => <option key={v} value={v} />)}</datalist>
      {!u.scopeConstituency && (
        <Field label="Constituency, if known"><input name="constituency" maxLength={60} list="farm-constituencies" defaultValue={p?.constituency} autoComplete="off" className={wide} /></Field>
      )}
      <datalist id="farm-constituencies">{constituencies.filter((c) => c.district === district).map((c) => <option key={c.name} value={c.name} />)}</datalist>
    </div>
  );
}
