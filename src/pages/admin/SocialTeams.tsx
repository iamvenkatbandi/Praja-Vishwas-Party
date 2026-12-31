import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, Plus, Search } from "lucide-react";
import Link from "@/components/Link";
import type { ViewData } from "@server/views";
import { addWingTeam } from "@/actions";
import { loadMandals, type Mandal } from "@/lib/mandals";
import { states } from "@/lib/places";
import { placeCount, teamSize, type SocialLevel } from "@/lib/social-map";
import AppointForm from "./AppointForm";
import { btn, cx, input, primary, secondary } from "./ui";

/** What the pages of the Social Media Wing, the Legal Wing, the IT Wing, the Farmers' Wing, the Students Wing, the Youth Wing, the Professionals' Wing, the Women's Wing, the Workers' Wing, the Traders Wing, the Ethics Committee, the Research Team and the Training Team get. */
export type WingData = ViewData<"admin.socialwing"> | ViewData<"admin.legalwing"> | ViewData<"admin.itwing"> | ViewData<"admin.farmerswing"> | ViewData<"admin.studentswing"> | ViewData<"admin.youthwing"> | ViewData<"admin.professionalswing"> | ViewData<"admin.womenswing"> | ViewData<"admin.workerswing"> | ViewData<"admin.traderswing"> | ViewData<"admin.ethics"> | ViewData<"admin.researchteam"> | ViewData<"admin.trainingteam">;
type Team = WingData["teams"][number];
type Seat = Team["seats"][number];

/** Where teams are listed: a level of the map, the wing itself, or the zones of a wing. */
type Place = Pick<SocialLevel, "name" | "places" | "jobs"> & { key: SocialLevel["key"] | "wing" | "zone" | "college" | "ward" | "circle" | "group" | "market" };

/** Teams shown before "Show more". */
const PAGE = 20;

/** One job in a team: who does it, and the box to appoint or change them. */
function SeatRow({ committeeId, seat: s, canEdit }: { committeeId: string; seat: Seat; canEdit: boolean }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
      <div className="min-w-[160px] flex-1 text-sm">
        <p className="font-semibold text-ink">{s.title}</p>
        {s.name ? (
          <p className="text-xs text-muted">
            {s.memberId ? <Link href={`/admin/members/${s.memberId}`} className="font-medium text-teal-700 hover:text-teal-900">{s.name}</Link> : <span className="font-medium text-ink">{s.name}</span>}
            {s.memberNo ? `, ${s.memberNo}` : ", not a member yet"}
          </p>
        ) : (
          <p className="text-xs text-gold-600">Nobody yet</p>
        )}
      </div>
      {canEdit && <AppointForm committeeId={committeeId} seat={s} />}
    </li>
  );
}

function TeamRow({ team: t, open, onToggle }: { team: Team; open: boolean; onToggle: () => void }) {
  const filled = t.seats.filter((s) => s.name).length;
  return (
    <li className="rounded-md border border-line bg-white">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-teal-50/40">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">{t.name}</span>
          {t.where && <span className="block text-xs text-muted">{t.where}</span>}
        </span>
        {t.later && <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted">{t.later}</span>}
        <span className={cx("shrink-0 text-xs tabular-nums", filled === t.seats.length && filled ? "font-semibold text-teal-700" : "text-muted")}>{filled} of {t.seats.length} appointed</span>
        <ChevronDown aria-hidden className={cx("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="border-t border-line px-3 pb-3">
          {t.purpose && <p className="pt-2.5 text-xs text-muted">{t.purpose}</p>}
          <ul className="divide-y divide-line">{t.seats.map((s) => <SeatRow key={s.id} committeeId={t.id} seat={s} canEdit={t.canEdit} />)}</ul>
          <Link href={`/admin/organisation/committees/${t.id}`} className="mt-1 inline-block text-xs font-semibold text-teal-700 hover:text-teal-900">
            {t.canEdit ? "Appointment letters, add or remove a job, or remove this team" : "Open this team"}
          </Link>
        </div>
      )}
    </li>
  );
}

const Field = ({ label, children, className }: { label: string; children: ReactNode; className?: string }) => (
  <label className={cx("block text-sm", className)}>
    <span className="mb-1 block font-medium text-ink">{label}</span>
    {children}
  </label>
);

/** Where the new team is. Constituency, mandal and village are typed, with the known names offered. */
function PlaceFields({ level: l, data }: { level: Place; data: WingData }) {
  const { scope, places } = data;
  const [state, setState] = useState<"AP" | "TG" | "">((scope.state as "AP" | "TG" | undefined) ?? "");
  const [district, setDistrict] = useState(scope.district ?? "");
  const [constituency, setConstituency] = useState("");
  const [mandal, setMandal] = useState("");
  const [map, setMap] = useState<{ district: string; mandals: Mandal[] }>();
  const needsMap = l.key === "mandal" || l.key === "village";

  useEffect(() => {
    if (!needsMap || !district) return;
    let live = true;
    // The names are only a help while typing, so the form still works without them.
    loadMandals(district).then((mandals) => live && setMap({ district, mandals }), () => {});
    return () => { live = false; };
  }, [needsMap, district]);

  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const mandals = map?.district === district ? map.mandals : [];
  const inDistrict = places.filter((p) => p.state === state && p.district === district);
  const seat = inDistrict.find((p) => p.type === "constituency" && same(p.name, constituency));
  const mandalUnit = inDistrict.find((p) => p.type === "mandal" && p.parentId === seat?.id && same(p.name, mandal));
  const onMap = mandals.find((m) => same(m.en, mandal));
  const names = (list: (string | undefined)[]) => [...new Set(list.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b));
  const known = {
    constituency: names(inDistrict.filter((p) => p.type === "constituency").map((p) => p.name)),
    mandal: names([...inDistrict.filter((p) => p.type === "mandal" && p.parentId === seat?.id).map((p) => p.name), ...mandals.map((m) => m.en)]),
    village: names([...inDistrict.filter((p) => mandalUnit && p.type === "village" && p.parentId === mandalUnit.id).map((p) => p.name), ...(onMap?.villages ?? []).map((v) => v.en), ...(onMap?.places ?? []).map((v) => v.en)]),
  };
  const typed = (["constituency", "mandal", "village"] as const).slice(0, { constituency: 1, college: 1, ward: 1, circle: 1, group: 1, market: 1, mandal: 2, village: 3, main: 0, wing: 0, zone: 0, state: 0, district: 0 }[l.key]);
  const set = { constituency: setConstituency, mandal: setMandal, village: undefined };

  return (
    <>
      <Field label="State">
        <select name="state" required value={state} onChange={(e) => { setState(e.target.value as "AP" | "TG"); setDistrict(scope.district ?? ""); }} className={cx(input, "w-full")}>
          <option value="" disabled>Choose the state</option>
          {(["AP", "TG"] as const).filter((s) => !scope.state || scope.state === s).map((s) => <option key={s} value={s}>{states[s].en}</option>)}
        </select>
      </Field>
      {l.key !== "state" && (
        <Field label="District">
          <select name="district" required value={district} onChange={(e) => setDistrict(e.target.value)} className={cx(input, "w-full")}>
            <option value="" disabled>{state ? "Choose the district" : "Choose the state first"}</option>
            {state && states[state].districts.filter((d) => !scope.district || scope.district === d).map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </Field>
      )}
      {typed.map((type) => (
        <Field key={type} label={type[0].toUpperCase() + type.slice(1)}>
          <input name={type} required maxLength={120} autoComplete="off" list={`${l.key}-${type}-names`} placeholder={`Type the ${type}'s name`} onChange={(e) => set[type]?.(e.target.value)} className={cx(input, "w-full")} />
          <datalist id={`${l.key}-${type}-names`}>{known[type].map((n) => <option key={n} value={n} />)}</datalist>
        </Field>
      ))}
      {l.key === "college" && <Field label="College"><input name="college" required maxLength={120} autoComplete="off" placeholder="Type the college's name" className={cx(input, "w-full")} /></Field>}
      {l.key === "ward" && <Field label="Town and ward"><input name="ward" required maxLength={120} autoComplete="off" placeholder="Like Nandigama, Ward 5" className={cx(input, "w-full")} /></Field>}
      {l.key === "group" && <Field label="Town and work group"><input name="group" required maxLength={120} autoComplete="off" placeholder="Like Nandigama, Gandhi Chowk labour adda" className={cx(input, "w-full")} /></Field>}
      {l.key === "market" && <Field label="Town and market"><input name="market" required maxLength={120} autoComplete="off" placeholder="Like Nandigama, Main Bazaar" className={cx(input, "w-full")} /></Field>}
      {l.key === "circle" && <Field label="Town and circle"><input name="circle" required maxLength={120} autoComplete="off" placeholder="Like Nandigama Doctors' Circle" className={cx(input, "w-full")} /></Field>}
    </>
  );
}

function AddTeam({ level: l, data, onDone, onClose }: { level: Place; data: WingData; onDone: (id: string) => void; onClose: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await addWingTeam(new FormData(e.currentTarget));
      if (r?.id) onDone(r.id);
      if (r?.error) setError(r.error);
      else if (r?.id) onClose();
    } catch {
      setError("Not saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} aria-label={`Add a ${l.name.toLowerCase()} team`} className="mb-3 grid gap-3 rounded-md border border-teal-600/30 bg-teal-50/40 p-4 sm:grid-cols-2">
      <input type="hidden" name="wing" value={data.wing} />
      <input type="hidden" name="level" value={l.key} />
      {l.places ? (
        <PlaceFields level={l} data={data} />
      ) : (
        <>
          <Field label="Team name"><input name="name" required maxLength={120} className={cx(input, "w-full")} /></Field>
          <Field label="What it does"><input name="purpose" maxLength={600} className={cx(input, "w-full")} /></Field>
          <Field label="Jobs, one on each line" className="sm:col-span-2">
            <textarea name="seats" rows={3} className={cx(input, "w-full")} placeholder={"Head\nMember x3"} />
            <span className="mt-1 block text-xs text-muted">Write &ldquo;Member x3&rdquo; for three people with the same job.</span>
          </Field>
        </>
      )}
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <button disabled={busy} className={cx(btn, primary)}>{busy ? "Adding…" : "Add team"}</button>
        <button type="button" onClick={onClose} className={cx(btn, secondary)}>Close</button>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
    </form>
  );
}

/** The real teams at one level of the map: add a team, open it and appoint people to its jobs. */
export default function SocialTeams({ level: l, data }: { level: Place; data: WingData }) {
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState("");
  const [find, setFind] = useState("");
  const [shown, setShown] = useState(PAGE);
  const main = !l.places; // party-wide: the Founder names these teams and their jobs
  const teams = data.teams.filter((t) => t.level === l.key);
  const incharges = data.incharges.filter((x) => x.level === l.key);
  const canAdd = l.key === "zone" ? false : main ? data.canAddMain : data.canAddArea && !(l.key === "state" && data.scope.district);
  const q = find.trim().toLowerCase();
  const match = teams.filter((t) => !q || `${t.name} ${t.where} ${t.seats.map((s) => s.name || "").join(" ")}`.toLowerCase().includes(q));
  // A team just added is shown even when it is far down the list.
  const list = match.filter((t, i) => i < shown || t.id === openId);
  const seats = teams.flatMap((t) => t.seats);
  const target = main || data.scope.district ? undefined : data.scope.state ? l.places?.[data.scope.state as "AP" | "TG"] : placeCount(l);

  return (
    <div className="border-t border-line bg-surface/50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">Teams and members</h3>
          <p className="text-xs tabular-nums text-muted">
            {main
              ? `${teams.length} ${teams.length === 1 ? "team" : "teams"}`
              : `${teams.length}${target ? ` of ${target.toLocaleString("en-IN")}` : ""} ${target === 1 || (!target && teams.length === 1) ? "team" : "teams"} added`}
            {seats.length > 0 && `, ${seats.filter((s) => s.name).length} of ${seats.length} people appointed`}
          </p>
        </div>
        {canAdd && !adding && <button type="button" onClick={() => setAdding(true)} className={cx(btn, primary)}><Plus className="size-4" /> Add team</button>}
      </div>
      {adding && <AddTeam level={l} data={data} onDone={(id) => { setFind(""); setOpenId(id); }} onClose={() => setAdding(false)} />}

      {l.key === "main" && data.lead && (
        <ul className="mb-2 rounded-md border border-teal-600/30 bg-teal-50/40 px-3">
          <SeatRow committeeId={data.lead.committeeId} seat={data.lead} canEdit={data.canAddMain} />
        </ul>
      )}
      {teams.length > 8 && (
        <label className="relative mb-2 block">
          <Search aria-hidden className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input type="search" value={find} onChange={(e) => { setFind(e.target.value); setShown(PAGE); }} placeholder="Find a team or person" aria-label={`Find a ${l.name.toLowerCase()} team or person`} className={cx(input, "w-full pl-9")} />
        </label>
      )}
      {list.length > 0 ? (
        <ul className="space-y-2">{list.map((t) => <TeamRow key={t.id} team={t} open={t.id === openId} onToggle={() => setOpenId(t.id === openId ? "" : t.id)} />)}</ul>
      ) : (
        <p className="text-sm text-muted">{q ? "No team or person with this name." : `No team added yet.${canAdd ? ` A new team gets the ${teamSize(l) === 1 ? "job" : `${teamSize(l)} jobs`} shown above.` : ""}`}</p>
      )}
      {match.length > shown && <button type="button" onClick={() => setShown(shown + PAGE * 5)} className={cx(btn, secondary, "mt-2")}>Show more</button>}
      {incharges.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-xs font-semibold text-muted">{incharges.length} {{ "wing-legal": "legal", "wing-it": "IT", "wing-farmers": "Farmers' Wing", "wing-students": "Students Wing", "wing-youth": "Youth Wing", "wing-professionals": "Professionals' Wing", "wing-women": "Women's Wing", "wing-workers": "Workers' Wing", "wing-traders": "Traders Wing", ethics: "Ethics Committee", research: "research", training: "training", "wing-social": "social media" }[data.wing]} {incharges.length === 1 ? "person" : "people"} on the {l.name.toLowerCase()} committees</summary>
          <ul className="mt-2 space-y-1 text-xs">
            {incharges.map((x) => (
              <li key={x.committeeId}><Link href={`/admin/organisation/committees/${x.committeeId}`} className="text-teal-700 hover:text-teal-900">{x.place}</Link>: <span className="font-semibold text-ink">{x.name}</span></li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
