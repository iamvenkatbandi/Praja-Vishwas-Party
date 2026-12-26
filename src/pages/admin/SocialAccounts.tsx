import { useState } from "react";
import { useSearchParams } from "react-router";
import { Plus, ShieldCheck } from "lucide-react";
import { deleteSocialPlace, saveSocialNumbers, saveSocialPlace } from "@/actions";
import { useView } from "@/lib/api";
import { addDays, dayIST } from "@/lib/legal";
import { shortNumber } from "@/lib/social-more";
import { states } from "@/lib/places";
import { daysQuiet, isConstituency, isQuiet, platformKeys, type StateKey } from "@/lib/social";
import { mainAccounts, platformNames, type Platform } from "@/lib/social-map";
import { Leads, SocialHead } from "./SocialDesk";
import { Field, StatusFilter } from "./deskParts";
import { ActForm, Pill } from "./legalParts";
import { Marks, NotOn, placeName, type DeskData, type PlaceRow } from "./socialParts";
import { Card, btn, cx, input, primary, secondary } from "./ui";

const wide = cx(input, "w-full");
const NO_PASSWORD = "Never write a password here. Give people access inside each app, so that nobody shares one.";

function AccountForm({ x, d, onDone }: { x?: PlaceRow; d: DeskData; onDone: (r: { id?: string }) => void }) {
  const { me: u } = useView("admin.panel");
  const [state, setState] = useState(x?.state ?? (u.scopeState as StateKey | undefined) ?? "");
  return (
    <ActForm run={saveSocialPlace} hidden={x ? { state: x.state, district: x.district ?? "", constituency: x.constituency ?? "" } : { isNew: "yes", state, ...(u.scopeDistrict && { district: u.scopeDistrict }) }} button="Save" keep onDone={onDone} className="space-y-5">
      {!x && (
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="State"><select required disabled={!!u.scopeState} value={state} onChange={(e) => setState(e.target.value)} className={wide}><option value="" disabled>Choose</option>{(["AP", "TG"] as const).map((k) => <option key={k} value={k}>{states[k].en}</option>)}</select></Field>
          <Field label="District"><select key={state} name="district" disabled={!state || !!u.scopeDistrict} defaultValue={u.scopeDistrict ?? ""} className={wide}><option value="">{d.kind === "district" ? "Choose" : "None: the state's own accounts"}</option>{state && states[state as StateKey].districts.map((k) => <option key={k}>{k}</option>)}</select></Field>
          <Field label="Constituency"><input name="constituency" maxLength={60} required={d.kind === "district"} className={wide} /></Field>
        </div>
      )}
      <p className="rounded-md bg-gold-50 px-3 py-2 text-sm">{NO_PASSWORD}</p>
      {platformKeys.map((k) => {
        const a = x?.accounts[k];
        return (
          <fieldset key={k} className="border-t border-line pt-4">
            <legend className="sr-only">{platformNames[k]}</legend>
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Marks list={[k]} />{platformNames[k]}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Account name"><input name={`handle-${k}`} maxLength={80} defaultValue={a?.handle} placeholder="@name" autoComplete="off" className={wide} /></Field>
              <Field label="Link, once it is open"><input name={`url-${k}`} maxLength={500} inputMode="url" defaultValue={a?.url} autoComplete="off" className={wide} /></Field>
              <Field label="Who runs it"><input name={`runBy-${k}`} maxLength={80} defaultValue={a?.runBy} autoComplete="off" className={wide} /></Field>
              <Field label="Who can step in"><input name={`standIn-${k}`} maxLength={80} defaultValue={a?.standIn} autoComplete="off" className={wide} /></Field>
            </div>
            <label className="mt-3 flex gap-3 text-sm"><input type="checkbox" name={`twoStep-${k}`} defaultChecked={a?.twoStep} className="size-5 shrink-0 accent-teal-700" />Two-step sign-in is on</label>
          </fieldset>
        );
      })}
    </ActForm>
  );
}

function AccountList({ x, day }: { x: PlaceRow; day: string }) {
  const list = platformKeys.filter((k) => x.accounts[k]);
  if (!list.length) return <p className="text-sm text-muted">No accounts written down yet.</p>;
  return (
    <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
      {list.map((k) => {
        const a = x.accounts[k]!;
        const quiet = daysQuiet(a, day);
        return (
          <li key={k} className="flex items-start gap-3 text-sm">
            <Marks list={[k]} className="mt-0.5 size-5" />
            <span className="min-w-0 flex-1">
              {a.url ? <a href={a.url} target="_blank" rel="noreferrer" className="break-all font-semibold text-teal-800 underline">{a.handle}</a> : <span className="break-all font-semibold">{a.handle}</span>}
              <span className="block text-[13px] text-muted">{[a.runBy ?? "Nobody named", a.standIn && `then ${a.standIn}`].filter(Boolean).join(", ")}{a.twoStep ? <ShieldCheck aria-label="Two-step sign-in is on" className="ml-1 inline size-3.5 text-teal-700" /> : a.url && <span className="text-red-700"> · two-step sign-in is off</span>}</span>
            </span>
            {!a.url ? <Pill tone="grey">Not open yet</Pill> : <Pill tone={isQuiet(a, day) ? "red" : a.lastAt ? "teal" : "gold"}>{!a.lastAt && !isQuiet(a, day) ? "No post yet" : quiet === 0 ? "Posted today" : `${quiet} day${quiet === 1 ? "" : "s"} quiet`}</Pill>}
          </li>
        );
      })}
    </ul>
  );
}

type Numbers = PlaceRow["numbers"];
/** Followers and views, typed once a week. The number of last week stands beside each box. */
function NumbersForm({ d, place, open, numbers, onDone }: { d: DeskData; place: string; open: Platform[]; numbers: Numbers; onDone: () => void }) {
  const last = addDays(d.week, -7);
  const [week, setWeek] = useState(d.week);
  const of = (w: string) => numbers.find((n) => n.week === w)?.accounts ?? {};
  const now = of(week);
  const old = week === d.week ? of(last) : {};
  return (
    <ActForm key={week} run={saveSocialNumbers} hidden={{ place, week }} button="Save the numbers" keep onDone={onDone} extra={<button type="button" onClick={onDone} className={cx(btn, secondary)}>Close</button>}>
      <div className="flex flex-wrap gap-4 text-sm" role="group" aria-label="Which week">
        {[[d.week, "This week"], [last, "Last week"]].map(([k, label]) => <label key={k} className="flex items-center gap-2"><input type="radio" checked={week === k} onChange={() => setWeek(k)} className="accent-teal-700" />{label}</label>)}
      </div>
      {open.map((k) => (
        <div key={k} className="grid grid-cols-[1.5rem_1fr_1fr] items-end gap-3">
          <Marks list={[k]} className="mb-2.5 size-6" />
          <Field label="Followers" hint={old[k]?.followers !== undefined ? `Last week ${shortNumber(old[k].followers)}` : undefined}><input name={`followers-${k}`} aria-label={`Followers on ${platformNames[k]}`} inputMode="numeric" autoComplete="off" maxLength={15} defaultValue={now[k]?.followers} className={wide} /></Field>
          <Field label="Views this week"><input name={`views-${k}`} aria-label={`Views on ${platformNames[k]}`} inputMode="numeric" autoComplete="off" maxLength={15} defaultValue={now[k]?.views} className={wide} /></Field>
        </div>
      ))}
    </ActForm>
  );
}
/** Whether this week's numbers are there, and the form to write them. */
function WeekNumbers({ d, place, open, numbers }: { d: DeskData; place: string; open: Platform[]; numbers: Numbers }) {
  const [edit, setEdit] = useState(false);
  if (!d.more || !open.length) return null;
  const done = numbers.find((n) => n.week === d.week && Object.keys(n.accounts).length);
  return (
    <div className="mt-4 rounded-md bg-surface px-4 py-3">
      {edit ? <NumbersForm d={d} place={place} open={open} numbers={numbers} onDone={() => setEdit(false)} /> : (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="flex-1">{done ? <>This week&rsquo;s numbers are written. <span className="text-muted">{open.filter((k) => done.accounts[k]?.followers !== undefined).map((k) => `${platformNames[k]} ${shortNumber(done.accounts[k]!.followers!)}`).join(" · ")}</span></> : "This week’s followers and views are not written yet."}</span>
          <button type="button" onClick={() => setEdit(true)} className="font-semibold text-teal-700 underline">{done ? "Change" : "Write them"}</button>
        </p>
      )}
    </div>
  );
}

export function SocialAccounts() {
  const d = useView("admin.socialdesk");
  const [params] = useSearchParams();
  const day = dayIST();
  type Show = "quiet" | "closed" | "unsafe";
  const [show, setShow] = useState<Show | "">(params.get("show") === "quiet" ? "quiet" : "");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState("");
  const accounts = (x: PlaceRow) => Object.values(x.accounts);
  const is: Record<Show, (x: PlaceRow) => boolean> = {
    quiet: (x) => accounts(x).some((a) => isQuiet(a, day)),
    closed: (x) => platformKeys.some((k) => !x.accounts[k]?.url),
    unsafe: (x) => accounts(x).some((a) => a.url && !a.twoStep),
  };
  const word = q.trim().toLowerCase();
  const list = d.places.filter((x) => (!show || is[show](x)) && `${placeName(x)} ${x.district ?? ""}`.toLowerCase().includes(word));
  const mayAdd = d.kind === "district" || d.canDelete;
  const all = d.places.flatMap(accounts);
  if (d.kind === "place") {
    const x = d.places[0];
    return (
      <div className="mx-auto max-w-2xl pb-8">
        <SocialHead title="My accounts" sub="The accounts you run, so that the state team can find them and help you." d={d} />
        {!d.on ? <NotOn /> : !x || !d.own ? <Card><p className="text-sm">Your place is not in the list yet. Ask your state team to add it.</p></Card> : (
          <Card title={x.constituency} actions={open !== x.id && <button type="button" onClick={() => setOpen(x.id)} className={cx(btn, secondary)}>Change</button>}>
            {open === x.id || !accounts(x).length ? <AccountForm x={x} d={d} onDone={() => setOpen("")} /> : <><AccountList x={x} day={day} />{x.mayCount && <WeekNumbers d={d} place={x.id} open={platformKeys.filter((k) => x.accounts[k]?.url)} numbers={x.numbers} />}</>}
          </Card>
        )}
      </div>
    );
  }
  return (
    <div className="pb-8">
      <SocialHead title="Accounts" sub="Each place's accounts, who runs them, and which have gone quiet. No passwords are kept here." d={{ ...d, desks: [] }} />
      {!d.on ? <NotOn /> : (
        <div className="space-y-6">
          {d.kind === "team" && (
            <Card title="Main party" actions={<span className="text-[13px] text-muted">Run by the IT Team</span>}>
              <ul className="flex flex-wrap gap-x-8 gap-y-3 text-sm">{platformKeys.map((k) => { const a = mainAccounts[k]; return <li key={k} className="flex items-center gap-2"><Marks list={[k]} />{a ? <a href={a.href} target="_blank" rel="noreferrer" className="font-semibold text-teal-800 underline">{a.handle}</a> : <span className="text-muted">{platformNames[k]}: not open yet</span>}</li>; })}</ul>
              {d.mainNumbers && <WeekNumbers d={d} place="main" open={platformKeys.filter((k) => mainAccounts[k])} numbers={d.mainNumbers} />}
            </Card>
          )}
          {open === "new" && <Card title="Add a place" actions={<button type="button" onClick={() => setOpen("")} className={cx(btn, secondary)}>Cancel</button>}><AccountForm d={d} onDone={() => setOpen("")} /></Card>}
          <Card
            title={`Places (${list.length}) · ${all.filter((a) => a.url).length} accounts open`}
            actions={<div className="flex flex-wrap items-center gap-2"><StatusFilter value={show} onChange={setShow} options={[{ key: "quiet", label: "Quiet", count: d.places.filter(is.quiet).length }, { key: "closed", label: "Still to open", count: d.places.filter(is.closed).length }, { key: "unsafe", label: "No two-step sign-in", count: d.places.filter(is.unsafe).length }]} />{mayAdd && open !== "new" && <button type="button" onClick={() => setOpen("new")} className={cx(btn, primary)}><Plus className="size-4" /> Add a place</button>}</div>}
          >
            {d.places.length > 6 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search places" placeholder="Search a constituency or district" className={cx(input, "mb-3 w-full sm:w-96")} />}
            {list.length ? (
              <ul className="divide-y divide-line">
                {list.map((x) => (
                  <li key={x.id} className="py-5 first:pt-0 last:pb-0">
                    <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <p className="min-w-40 flex-1"><span className="font-display text-base font-semibold">{placeName(x)}</span>{x.district && <span className="ml-2 text-[13px] text-muted">{x.district}, {states[x.state].en}</span>}</p>
                      {isConstituency(x.id) && <Leads x={x} />}
                      {x.canKeep && <button type="button" onClick={() => setOpen(open === x.id ? "" : x.id)} className={cx(btn, secondary)}>{open === x.id ? "Close" : "Change"}<span className="sr-only"> {placeName(x)}</span></button>}
                    </div>
                    {open === x.id ? (
                      <div className="rounded-lg border border-line p-4">
                        <AccountForm x={x} d={d} onDone={() => setOpen("")} />
                        {d.canDelete && isConstituency(x.id) && <div className="mt-4 border-t border-line pt-4"><ActForm run={deleteSocialPlace} hidden={{ id: x.id }} ask={`Remove ${x.constituency} and its accounts from this list? The accounts themselves stay open.`} tone="link" button="Remove this place from the list" onDone={() => setOpen("")} /></div>}
                      </div>
                    ) : <><AccountList x={x} day={day} />{x.mayCount && <WeekNumbers d={d} place={x.id} open={platformKeys.filter((k) => x.accounts[k]?.url)} numbers={x.numbers} />}</>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">{d.places.length ? "Nothing found." : "No place yet. Start with the state's own accounts, then add each constituency when its team is ready."}</p>}
          </Card>
        </div>
      )}
    </div>
  );
}
