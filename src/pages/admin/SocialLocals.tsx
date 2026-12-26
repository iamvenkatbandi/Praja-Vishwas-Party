import { useState } from "react";
import { useSearchParams } from "react-router";
import { ExternalLink, MessageCircle, Plus } from "lucide-react";
import Link from "@/components/Link";
import { deleteSocialLocal, saveSocialLocal, setLocalLink } from "@/actions";
import { localInvite } from "@/content/social-local";
import { useView } from "@/lib/api";
import { dayIST } from "@/lib/legal";
import { localApps, localName } from "@/lib/social-local";
import { platformNames } from "@/lib/social-map";
import type { ViewData } from "@server/views";
import { Leads } from "./SocialDesk";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, Pill } from "./legalParts";
import { CopyButton, Marks, MoreHead, SOCIAL, StepNotOn } from "./socialParts";
import { Card, StatCard, btn, cx, input, primary, secondary } from "./ui";

type Data = ViewData<"admin.sociallocals">;
type Local = Data["list"][number];
const wide = cx(input, "w-full");
const linkOf = (code: string) => `${window.location.origin}/local#${code}`;

/** Mandals and villages: who posts there, and the secret link to their phone page. */
export function SocialLocals() {
  const [params] = useSearchParams();
  const d = useView("admin.sociallocals", { place: params.get("place") ?? undefined });
  return (
    <div className={cx("pb-8", d.own && "mx-auto max-w-2xl")}>
      <MoreHead title="Mandals and villages" sub="Trained supporters post on Instagram and X from a simple phone page. They need no login, only their own link." />
      {!d.on ? <StepNotOn file="011_pvp_social_local.sql" /> : d.at ? <LocalList key={d.at.id} d={d} at={d.at} /> : d.own ? <Card><p className="text-sm">Your place is not in the list yet. Ask your state team to add it.</p></Card> : <Overview d={d} />}
    </div>
  );
}

function Overview({ d }: { d: Data }) {
  const [q, setQ] = useState("");
  const list = d.places.filter((x) => `${x.constituency} ${x.district}`.toLowerCase().includes(q.trim().toLowerCase()));
  const sum = (k: "total" | "linked" | "active") => d.places.reduce((n, x) => n + x[k], 0);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        <StatCard label="Mandals and villages" value={sum("total")} />
        <StatCard label="With a working link" value={sum("linked")} />
        <StatCard label="Posted in the last 7 days" value={sum("active")} />
      </div>
      <Card title={`Constituencies (${list.length})`}>
        {d.places.length > 6 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search places" placeholder="Search a constituency or district" className={cx(input, "mb-3 w-full sm:w-96")} />}
        {list.length ? (
          <ul className="divide-y divide-line">
            {list.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm">
                <p className="min-w-40 flex-1"><span className="font-semibold">{x.constituency}</span><span className="ml-2 text-[13px] text-muted">{x.district}</span></p>
                <span className="tabular-nums text-muted">{x.total ? `${x.active} of ${x.total} posted this week` : "None added yet"}</span>
                <Leads x={x} />
                <Link href={`${SOCIAL}/locals?place=${encodeURIComponent(x.id)}`} className={cx(btn, secondary)}>Open<span className="sr-only"> {x.constituency}</span></Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">{d.places.length ? "Nothing found." : "Add the constituencies first, under Accounts."}</p>}
      </Card>
    </div>
  );
}

function LocalList({ d, at }: { d: Data; at: NonNullable<Data["at"]> }) {
  const [open, setOpen] = useState("");
  const [q, setQ] = useState("");
  const [max, setMax] = useState(40);
  const week = new Date(new Date().getTime() - 7 * 864e5).toISOString();
  type Show = "quiet" | "unopened" | "off";
  const [show, setShow] = useState<Show | "">("");
  const is: Record<Show, (x: Local) => boolean> = { quiet: (x) => x.linked && (x.lastAt ?? "") < week, unopened: (x) => x.linked && !x.openedAt, off: (x) => !x.linked };
  const list = d.list.filter((x) => (!show || is[show](x)) && `${x.mandal} ${x.village ?? ""} ${x.person}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="space-y-6">
      {!d.own && <Link href={`${SOCIAL}/locals`} className="inline-block text-sm font-semibold text-teal-700 underline">All constituencies</Link>}
      {open === "new" && <Card title="Add a mandal or village" actions={<button type="button" onClick={() => setOpen("")} className={cx(btn, secondary)}>Cancel</button>}><LocalForm place={at.id} onDone={(r) => setOpen(r.id ?? "")} /></Card>}
      <Card title={`${at.constituency} (${d.list.length})`} actions={at.keeps && open !== "new" && <button type="button" onClick={() => setOpen("new")} className={cx(btn, primary)}><Plus className="size-4" /> Add</button>}>
        {d.list.length > 0 && <div className="mb-3 flex flex-wrap items-center gap-3">
          {d.list.length > 6 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" placeholder="Search a mandal, village or person" className={cx(input, "w-full sm:w-72")} />}
          <StatusFilter value={show} onChange={setShow} options={[{ key: "quiet", label: "Quiet for 7 days", count: d.list.filter(is.quiet).length }, { key: "unopened", label: "Link not opened", count: d.list.filter(is.unopened).length }, { key: "off", label: "Link off", count: d.list.filter(is.off).length }]} />
        </div>}
        {list.length ? <ul className="divide-y divide-line">{list.slice(0, max).map((x) => <Item key={x.id} x={x} at={at} open={open === x.id} setOpen={(v) => setOpen(v ? x.id : "")} />)}</ul>
          : <p className="text-sm text-muted">{d.list.length ? "Nothing found." : at.keeps ? "Nobody yet. Start with one or two mandals whose people you trained." : "The constituency lead has not added any yet."}</p>}
        {list.length > max && <button type="button" onClick={() => setMax(max + 100)} className={cx(btn, secondary, "mt-4")}>Show more</button>}
      </Card>
    </div>
  );
}

function Item({ x, at, open, setOpen }: { x: Local; at: NonNullable<Data["at"]>; open: boolean; setOpen: (v: boolean) => void }) {
  const [edit, setEdit] = useState(false);
  const name = localName(x);
  const link = x.code && linkOf(x.code);
  const today = dayIST();
  const last = x.lastAt && dayIST(x.lastAt);
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <div className="min-w-0 flex-1 basis-48">
          <p className="font-semibold">{name}</p>
          <p className="text-[13px] text-muted">{[x.village && `${x.mandal} mandal`, x.person].filter(Boolean).join(" · ")}</p>
        </div>
        <Marks list={localApps.filter((k) => x.accounts[k]?.url)} />
        <Pill tone={!x.linked ? "grey" : last === today ? "teal" : "gold"}>{!x.linked ? "Link off" : last ? (last === today ? "Posted today" : `Last post ${fmtDay(last)}`) : x.openedAt ? "No post yet" : "Link not opened yet"}</Pill>
        {at.keeps && <button type="button" onClick={() => { setOpen(!open); setEdit(false); }} aria-expanded={open} className={cx(btn, secondary)}>{open ? "Close" : "Link"}<span className="sr-only"> of {name}</span></button>}
      </div>
      {open && at.keeps && (
        <div className="mt-3 rounded-lg border border-line p-4">
          {edit ? <LocalForm place={at.id} x={x} onDone={() => setEdit(false)} /> : (
            <div className="space-y-4 text-sm">
              {link ? (
                <>
                  <p>Send this link only to <b>{x.person}</b>. Whoever has it can open the page of {name}.</p>
                  <p className="break-all rounded-md bg-surface px-3 py-2 font-mono text-[13px]">{link}</p>
                  <div className="flex flex-wrap gap-2">
                    <a href={`https://wa.me/?text=${encodeURIComponent(localInvite(name, link))}`} target="_blank" rel="noreferrer" className={cx(btn, primary)}><MessageCircle className="size-4" /> Send on WhatsApp</a>
                    <CopyButton text={link} label="Copy the link" />
                    <a href={link} target="_blank" rel="noreferrer" className={cx(btn, secondary)}>See the page <ExternalLink className="size-4" /></a>
                  </div>
                </>
              ) : <p>The link is off, so {x.person} cannot open the page.</p>}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4">
                <button type="button" onClick={() => setEdit(true)} className="text-[13px] font-semibold text-teal-700 underline">Change the names</button>
                <ActForm run={setLocalLink} hidden={{ id: x.id, what: "new" }} ask={link ? "Make a new link? The old one stops working at once." : undefined} tone="link" button={link ? "Make a new link" : "Switch the link on"} />
                {link && <ActForm run={setLocalLink} hidden={{ id: x.id, what: "off" }} ask={`Switch the link of ${name} off?`} tone="link" button="Switch the link off" />}
                <ActForm run={deleteSocialLocal} hidden={{ id: x.id }} ask={`Remove ${name} from the list? Its link stops working. The accounts themselves stay open.`} tone="link" button="Remove" />
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function LocalForm({ place, x, onDone }: { place: string; x?: Local; onDone: (r: { id?: string }) => void }) {
  const [level, setLevel] = useState(x && !x.village ? "mandal" : "village");
  return (
    <ActForm run={saveSocialLocal} hidden={{ place, level, ...(x && { id: x.id }), ...(level === "mandal" && { village: "" }) }} button={x ? "Save" : "Save and make the link"} keep onDone={onDone} className="space-y-4">
      <div className="flex flex-wrap gap-4 text-sm" role="group" aria-label="Mandal or village">
        {[["village", "A village"], ["mandal", "A mandal"]].map(([k, label]) => <label key={k} className="flex items-center gap-2"><input type="radio" checked={level === k} onChange={() => setLevel(k)} className="accent-teal-700" />{label}</label>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Mandal"><input name="mandal" required minLength={2} maxLength={60} defaultValue={x?.mandal} autoComplete="off" className={wide} /></Field>
        {level === "village" && <Field label="Village"><input name="village" required maxLength={60} defaultValue={x?.village} autoComplete="off" className={wide} /></Field>}
        <Field label="Who posts there" hint={x ? "A new name makes a new link, so that the person before cannot open the page." : undefined}><input name="person" required minLength={2} maxLength={80} defaultValue={x?.person} autoComplete="off" className={wide} /></Field>
      </div>
      {localApps.map((k) => (
        <div key={k} className="grid gap-3 sm:grid-cols-2">
          <Field label={`${platformNames[k]} account`}><input name={`handle-${k}`} maxLength={80} defaultValue={x?.accounts[k]?.handle} placeholder="@name" autoComplete="off" className={wide} /></Field>
          <Field label="Link, once it is open"><input name={`url-${k}`} maxLength={500} inputMode="url" defaultValue={x?.accounts[k]?.url} autoComplete="off" className={wide} /></Field>
        </div>
      ))}
      <p className="rounded-md bg-gold-50 px-3 py-2 text-sm">Never write a password here. One person may run at most 10 accounts on X.</p>
      <label className="flex gap-3 text-sm"><input type="checkbox" name="trained" required defaultChecked={!!x} className="size-5 shrink-0 accent-teal-700" /><span>This person was trained: what to post, what not to say, and how to take a post down.</span></label>
    </ActForm>
  );
}
