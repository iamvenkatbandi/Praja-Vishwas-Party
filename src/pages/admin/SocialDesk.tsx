import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, CircleCheck, Hourglass, Plus, VolumeX } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { addSocialPlan, noteOwnPost, saveSocialShare } from "@/actions";
import { useView } from "@/lib/api";
import { addDays, dayIST } from "@/lib/legal";
import { QUIET_DAYS, addMonths, daysQuiet, isConstituency, isDraft, isQuiet, monthGrid, platformKeys, postStatus, postedOn, reaches, type Desk, type PostStatus } from "@/lib/social";
import { platformNames, type Platform } from "@/lib/social-map";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, Pill, useNow } from "./legalParts";
import { DeskPick, Marks, NotOn, PlatformPicks, SOCIAL, SocialTabs, StatusBadge, Thumb, clock12, deskNames, nameOfKey, placeName, type DeskData, type PlaceRow, type PostRow } from "./socialParts";
import { Card, PageHead, StatCard, btn, cx, input, primary, secondary } from "./ui";

export const postHref = (id: string, place?: string) => `${SOCIAL}/posts/${id}${place ? `?place=${encodeURIComponent(place)}` : ""}`;

function Head({ title, sub, d, day }: { title: string; sub: string; d: DeskData; day?: string }) {
  return (
    <>
      <AdminTitle title={title === "Social Media Wing" ? title : `${title} | Social Media Wing`} />
      <PageHead title={title} sub={sub} actions={d.on && d.desks.length > 0 && <Link href={`${SOCIAL}/posts/new${day ? `?day=${day}` : ""}`} className={cx(btn, primary)}><Plus className="size-4" /> New post</Link>} />
      <SocialTabs />
    </>
  );
}

const rowLink = "-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40";
const doneBy = (d: DeskData, p: PostRow, place: string) => d.done.find((x) => x.postId === p.id && x.place === place);
const places = (d: DeskData, p: PostRow) => d.places.filter((x) => isConstituency(x.id) && reaches(p, x.id));

function PostLine({ p, d, date }: { p: PostRow; d: DeskData; date?: boolean }) {
  const total = places(d, p).length;
  return (
    <li>
      <Link href={postHref(p.id)} className={rowLink}>
        <Thumb post={p.id} picture={p.picture} />
        <span className="min-w-0 flex-1 basis-52">
          <span className="block font-semibold text-ink">{p.title}</span>
          <span className="mb-1.5 block text-[13px] text-muted">{[p.postNo, deskNames[p.from], date && fmtDay(p.day), clock12(p.time)].filter(Boolean).join(" · ")}</span>
          <Marks list={p.platforms} />
        </span>
        <span className="text-right">
          <StatusBadge p={p} />
          {p.status === "approved" && p.toPlaces && total > 0 && <span className="mt-1 block text-[13px] tabular-nums text-muted">{d.counts[p.id] ?? 0} of {total} places posted</span>}
        </span>
      </Link>
    </li>
  );
}

function Need({ href, title, sub, tone, pill }: { href: string; title: string; sub: string; tone: "red" | "gold" | "teal"; pill: string }) {
  return (
    <li>
      <Link href={href} className={rowLink}>
        <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{title}</span><span className="block text-[13px] text-muted">{sub}</span></span>
        <Pill tone={tone}>{pill}</Pill>
      </Link>
    </li>
  );
}

/** Mandals and villages where a stopped post is still up. */
const LocalsUp = ({ d }: { d: DeskData }) => d.stillUpLocals.slice(0, 8).map((x) => {
  const p = d.posts.find((y) => y.id === x.postId)!;
  return <Need key={x.postId + x.name} href={postHref(p.id, d.own ? "team" : undefined)} title={`${x.name}: take down ${p.postNo}`} sub={`${p.title} · call ${x.person}`} tone="red" pill="Now" />;
});

const longDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
/** Approved posts that a team or place still has to post, up to a week back. */
const toPost = (d: DeskData, place: string, day: string) =>
  d.held.includes(place) ? [] : d.posts.filter((p) => p.status === "approved" && p.day <= day && p.day >= addDays(day, -7) && reaches(p, place) && !doneBy(d, p, place));

export function SocialToday() {
  const now = useNow("admin.socialdesk");
  const d = useView("admin.socialdesk");
  const day = dayIST(now);
  if (d.kind === "place" && d.own) return <PlaceToday d={d} own={d.own} day={day} />;
  const area = d.kind === "district" ? `${d.places[0]?.district ?? "Your district"} · ` : d.desks.length === 1 ? `${deskNames[d.desks[0]]} · ` : "";
  const review = d.posts.filter((p) => p.status === "review" && d.approves.includes(p.from));
  const back = d.posts.filter((p) => isDraft(p) && p.backReason && d.desks.includes(p.from));
  const late = d.posts.filter((p) => isDraft(p) && !p.backReason && d.desks.includes(p.from) && p.day < day && p.status === "making");
  const todays = d.posts.filter((p) => p.day === day && p.status !== "stopped");
  const areas = d.places.filter((x) => isConstituency(x.id));
  const posted = areas.filter((x) => postedOn(x, day)).length;
  const quiet = d.places.flatMap((x) => platformKeys.filter((k) => x.accounts[k] && isQuiet(x.accounts[k], day)).map((k) => ({ x, k, n: daysQuiet(x.accounts[k]!, day)! }))).sort((a, b) => b.n - a.n);
  const own = d.mine.flatMap((place) => toPost(d, place, day).map((p) => ({ p, place })));
  const w = d.waiting;
  const comments = w.open + w.check + w.ready;
  const needs = w.news + comments + d.stillUp.length + d.stillUpLocals.length + review.length + back.length + late.length + own.length + Math.min(quiet.length, 1);
  return (
    <div className="pb-8">
      <Head title="Social Media Wing" sub={area + longDay(day)} d={d} />
      {!d.on ? <NotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard label="Posts for today" value={todays.length} icon={<CalendarDays className="size-4" />} />
            {d.kind === "team" && <StatCard label={d.approves.length ? "Waiting for your approval" : "Waiting for approval"} value={d.approves.length ? review.length : d.posts.filter((p) => p.status === "review").length} icon={<Hourglass className="size-4" />} tone={review.length ? "dark" : "default"} />}
            <StatCard label="Constituencies posted today" value={`${posted} of ${areas.length}`} icon={<CircleCheck className="size-4" />} />
            <StatCard label={`Accounts quiet for ${QUIET_DAYS} days`} value={quiet.length} icon={<VolumeX className="size-4" />} />
          </div>
          <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
            <Card title="Today's posts" actions={<Link href={`${SOCIAL}/calendar`} className="text-[13px] font-semibold text-teal-700 underline">See the calendar</Link>}>
              {todays.length ? <ul className="divide-y divide-line">{todays.map((p) => <PostLine key={p.id} p={p} d={d} />)}</ul> : <p className="text-sm text-muted">No post is planned for today.</p>}
            </Card>
            <Card title="Needs action">
              {needs ? (
                <ul className="divide-y divide-line">
                  {d.stillUp.slice(0, 8).map((x) => {
                    const p = d.posts.find((y) => y.id === x.postId)!;
                    return <Need key={`${x.postId}${x.place}`} href={postHref(p.id, x.place)} title={`Take down ${p.postNo}`} sub={`${nameOfKey(x.place, d.places)} · ${p.stopReason ?? ""}`} tone="red" pill="Now" />;
                  })}
                  <LocalsUp d={d} />
                  {review.map((p) => <Need key={p.id} href={postHref(p.id)} title={`Approve ${p.postNo}`} sub={`${p.title} · goes out ${p.day === day ? "today" : fmtDay(p.day)}${p.time ? `, ${clock12(p.time)}` : ""}`} tone="gold" pill="Approve" />)}
                  {w.news > 0 && <Need href={`${SOCIAL}/news`} title={`${w.news} local news to look at`} sub="Sent by the constituencies" tone="teal" pill="New" />}
                  {comments > 0 && <Need href={`${SOCIAL}/replies`} title={`${comments} comment${comments === 1 ? "" : "s"} waiting`} sub={[w.open && `${w.open} to answer`, w.check && `${w.check} answer${w.check === 1 ? "" : "s"} to approve`, w.ready && `${w.ready} to post`].filter(Boolean).join(" · ")} tone="gold" pill="Answer" />}
                  {back.map((p) => <Need key={p.id} href={postHref(p.id)} title={`Change ${p.postNo}`} sub={p.backReason!} tone="gold" pill="Sent back" />)}
                  {own.slice(0, 8).map(({ p, place }) => <Need key={p.id + place} href={postHref(p.id, place)} title={`Post ${p.postNo} on ${place === "main" ? "the main accounts" : `the ${deskNames[place as Desk]} accounts`}`} sub={p.title} tone={p.day < day ? "red" : "teal"} pill={p.day < day ? "Late" : clock12(p.time) || "Today"} />)}
                  {late.map((p) => <Need key={p.id} href={postHref(p.id)} title={`Finish ${p.postNo}`} sub={`${p.title} · was planned for ${fmtDay(p.day)}`} tone="red" pill="Late" />)}
                  {quiet.length > 0 && <Need href={`${SOCIAL}/accounts?show=quiet`} title={`${quiet.length} quiet account${quiet.length === 1 ? "" : "s"}`} sub={quiet.slice(0, 3).map((q) => `${placeName(q.x)}: ${platformNames[q.k]}, ${q.n} days`).join(" · ")} tone="red" pill="Call them" />}
                </ul>
              ) : <p className="text-sm text-muted">Nothing is waiting.</p>}
            </Card>
          </div>
          <PlacesToday list={areas} day={day} byDistrict={d.kind === "team"} />
        </div>
      )}
    </div>
  );
}

function PlacesToday({ list, day, byDistrict }: { list: PlaceRow[]; day: string; byDistrict: boolean }) {
  const groups = byDistrict ? [...new Set(list.map((x) => `${x.state}/${x.district}`))].map((k) => ({ k, name: k.split("/")[1], of: list.filter((x) => `${x.state}/${x.district}` === k) })) : [];
  return (
    <Card title="Places today" actions={<Link href={`${SOCIAL}/accounts`} className="text-[13px] font-semibold text-teal-700 underline">See all accounts</Link>}>
      {!list.length ? <p className="text-sm text-muted">No constituency has been added yet. Add them under Accounts, one by one, as each team is ready.</p> : byDistrict ? (
        <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
          {groups.map((g) => {
            const n = g.of.filter((x) => postedOn(x, day)).length;
            return (
              <li key={g.k}>
                <span className="flex items-baseline justify-between gap-2 text-sm"><span className="font-semibold">{g.name}</span><span className="tabular-nums text-muted">{n} of {g.of.length} posted</span></span>
                <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-full bg-teal-100"><span className="block h-full rounded-full bg-teal-700" style={{ width: `${(n / g.of.length) * 100}%` }} /></span>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
              <span className="min-w-40 flex-1 font-semibold">{x.constituency}</span>
              <Leads x={x} />
              <Pill tone={postedOn(x, day) ? "teal" : "gold"}>{postedOn(x, day) ? "Posted" : "Not yet"}</Pill>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export const Leads = ({ x }: { x: Pick<PlaceRow, "leads"> }) =>
  x.leads.length ? <span className="flex flex-wrap gap-3">{x.leads.map((l) => l.mobile ? <CallLink key={l.name} mobile={l.mobile}>Call {l.name}</CallLink> : <span key={l.name} className="text-[13px] text-muted">{l.name}, no number</span>)}</span> : <span className="text-[13px] text-muted">No login yet</span>;

/* ---------- a constituency lead's day, on the phone ---------- */

function PlaceToday({ d, own, day }: { d: DeskData; own: string; day: string }) {
  const me = d.places.find((x) => x.id === own);
  const waiting = toPost(d, own, day);
  const down = d.posts.filter((p) => d.stillUp.some((x) => x.postId === p.id));
  const done = d.posts.filter((p) => p.day === day && p.status === "approved" && doneBy(d, p, own));
  const soon = d.posts.filter((p) => p.status === "approved" && p.day > day).slice(0, 5);
  const open = platformKeys.filter((k) => me?.accounts[k]?.url);
  return (
    <div className="mx-auto max-w-2xl pb-8">
      <Head title={me?.constituency ?? "Social Media Wing"} sub={longDay(day)} d={d} />
      {!d.on ? <NotOn /> : (
        <div className="space-y-5">
          {down.map((p) => (
            <section key={p.id} role="alert" className="rounded-lg border-2 border-red-300 bg-white p-5">
              <p className="font-semibold text-red-800">Take this post down now: {p.title}</p>
              <p className="mt-1 text-sm">{p.stopReason}</p>
              <ActForm run={saveSocialShare} hidden={{ id: p.id, place: own, what: "down" }} button="I took it down everywhere" tone="danger" className="mt-3" />
            </section>
          ))}
          {d.stillUpLocals.length > 0 && <Card title="Still up in your mandals and villages"><ul className="divide-y divide-line"><LocalsUp d={d} /></ul></Card>}
          {!open.length && <Card title="First, add your accounts"><p className="mb-3 text-sm">Write the names and links of the accounts you run, so that the state team can see them.</p><Link href={`${SOCIAL}/accounts`} className={cx(btn, primary)}>Add my accounts</Link></Card>}
          <Card title={waiting.length ? `To post (${waiting.length})` : "To post"}>
            {waiting.length ? (
              <ul className="space-y-5">
                {waiting.map((p) => (
                  <li key={p.id}>
                    <Link href={postHref(p.id)} className="block">
                      <span className="flex gap-4">
                        <Thumb post={p.id} picture={p.picture} className="h-32 w-[102px]" />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-ink">{p.title}</span>
                          <span className="mt-0.5 mb-2 block text-[13px] text-muted">{[p.day === day ? "Today" : fmtDay(p.day), p.time && `best time ${clock12(p.time)}`].filter(Boolean).join(" · ")}</span>
                          <Marks list={p.platforms} className="size-6" />
                        </span>
                      </span>
                      <span className={cx(btn, primary, "mt-3 w-full")}>Open and post it</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : d.held.includes(own) ? <p className="text-sm font-semibold text-red-800">Do not post anything now, also not your own photos. Posting starts again when voting has ended.</p> : <p className="text-sm text-muted">Nothing is waiting. New posts show here as soon as the state team approves them.</p>}
          </Card>
          {done.length > 0 && <Card title="Posted today"><ul className="divide-y divide-line">{done.map((p) => <li key={p.id}><Link href={postHref(p.id)} className={rowLink}><span className="min-w-0 flex-1 font-semibold">{p.title}</span><Pill tone="teal">{doneBy(d, p, own)!.apps} of {p.platforms.length} apps</Pill></Link></li>)}</ul></Card>}
          {soon.length > 0 && <Card title="Coming next"><ul className="divide-y divide-line">{soon.map((p) => <li key={p.id}><Link href={postHref(p.id)} className={rowLink}><span className="min-w-0 flex-1 font-semibold">{p.title}</span><span className="text-[13px] text-muted">{fmtDay(p.day)}</span></Link></li>)}</ul></Card>}
          {d.more && (
            <Card title="Tell the state team">
              {d.waiting.ready > 0 && <Link href={`${SOCIAL}/replies`} className="mb-4 flex items-center gap-3 rounded-md bg-gold-50 px-4 py-3 text-sm font-semibold"><span className="flex-1">{d.waiting.ready} answer{d.waiting.ready === 1 ? " is" : "s are"} ready for you to post</span><Pill tone="gold">Open</Pill></Link>}
              <div className="grid gap-2 sm:grid-cols-2">
                <Link href={`${SOCIAL}/news?new=1`} className={cx(btn, secondary)}>Send local news</Link>
                <Link href={`${SOCIAL}/replies?new=1`} className={cx(btn, secondary)}>Ask about a comment</Link>
              </div>
            </Card>
          )}
          {!d.held.includes(own) && <Card title="Posted something of your own?">
            <p className="mb-3 text-sm">You may post your own local photos and events without asking. If there is a promise, a claim, a number, or another party or leader in it, ask the state team first.</p>
            <OwnPost place={own} />
          </Card>}
        </div>
      )}
    </div>
  );
}

function OwnPost({ place }: { place: string }) {
  const [saved, setSaved] = useState(false);
  return (
    <ActForm run={noteOwnPost} hidden={{ place }} button="Save the link" tone="secondary" onDone={() => setSaved(true)}>
      <Field label="Link of your post"><input name="url" type="url" inputMode="url" required maxLength={500} onChange={() => setSaved(false)} placeholder="https://www.instagram.com/p/…" className={cx(input, "w-full")} /></Field>
      {saved && <p role="status" className="text-sm font-medium text-teal-800">Saved. Your account counts as active.</p>}
    </ActForm>
  );
}

/* ---------- calendar ---------- */

const tone: Record<PostStatus, string> = {
  idea: "border-line bg-white text-ink", making: "border-blue-200 bg-blue-50 text-blue-900", review: "border-amber-300 bg-amber-50 text-amber-900",
  approved: "border-green-200 bg-green-50 text-green-900", stopped: "border-red-200 bg-red-50 text-red-900 line-through",
};
const short: Record<Desk, string> = { main: "Main", AP: "AP", TG: "TG" };

export function SocialCalendar() {
  const d = useView("admin.socialdesk");
  const day = dayIST();
  const [month, setMonth] = useState(day.slice(0, 7));
  const [from, setFrom] = useState<Desk | "">("");
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState("");
  const teams = [...new Set(d.posts.map((p) => p.from))];
  const list = d.posts.filter((p) => !from || p.from === from);
  const on = (x: string) => list.filter((p) => p.day === x);
  const weeks = monthGrid(month);
  const days = weeks.flat().filter((x) => x.startsWith(month) && (on(x).length || x === day));
  const Item = ({ p }: { p: PostRow }) => (
    <Link href={postHref(p.id)} title={`${p.title}: ${postStatus[p.status].label}`} className={cx("block rounded border px-1.5 py-1 text-[12px] leading-snug hover:border-teal-700", tone[p.status])}>
      <span className="font-semibold">{[teams.length > 1 && !from && short[p.from], clock12(p.time)].filter(Boolean).join(" · ")}</span> {p.title}
    </Link>
  );
  return (
    <div className="pb-8">
      <Head title="Calendar" sub="Each day's posts, from the first idea to the result. Click a post to open it." d={d} />
      {!d.on ? <NotOn /> : (
        <div className="space-y-4">
          {note && <p role="status" className="rounded-md bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900">{note}</p>}
          {adding && <Card title="Add many posts at once"><PlanForm d={d} onDone={(n) => { setNote(n); setAdding(false); }} onCancel={() => setAdding(false)} /></Card>}
          <Card
            title={<span className="flex items-center gap-1">
              <button type="button" onClick={() => setMonth(addMonths(month, -1))} aria-label="Month before" className="rounded-md p-1.5 hover:bg-teal-50"><ChevronLeft className="size-5" /></button>
              <span className="min-w-36 text-center" aria-live="polite">{new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}</span>
              <button type="button" onClick={() => setMonth(addMonths(month, 1))} aria-label="Month after" className="rounded-md p-1.5 hover:bg-teal-50"><ChevronRight className="size-5" /></button>
            </span>}
            actions={<div className="flex flex-wrap items-center gap-2">
              {teams.length > 1 && <StatusFilter value={from} onChange={setFrom} options={teams.map((k) => ({ key: k, label: deskNames[k], count: d.posts.filter((p) => p.from === k && p.day.startsWith(month)).length }))} />}
              {d.desks.length > 0 && !adding && <button type="button" onClick={() => { setAdding(true); setNote(""); }} className={cx(btn, secondary)}>Add many at once</button>}
            </div>}
          >
            <div className="hidden lg:block">
              <div className="grid grid-cols-7 gap-px text-center text-xs font-semibold uppercase tracking-wide text-muted">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => <span key={x} className="pb-2">{x}</span>)}</div>
              <div className="grid grid-cols-7 gap-px overflow-hidden rounded-md border border-line bg-line">
                {weeks.flat().map((x) => (
                  <div key={x} className={cx("group min-h-28 min-w-0 space-y-1 p-1.5", x.startsWith(month) ? "bg-white" : "bg-surface")}>
                    <span className="flex items-center justify-between">
                      <span aria-current={x === day ? "date" : undefined} className={cx("inline-flex size-6 items-center justify-center rounded-full text-[13px] tabular-nums", x === day ? "bg-teal-800 font-semibold text-white" : x.startsWith(month) ? "text-ink" : "text-muted")}>{Number(x.slice(8))}</span>
                      {d.desks.length > 0 && x >= day && <Link href={`${SOCIAL}/posts/new?day=${x}`} aria-label={`New post on ${fmtDay(x)}`} className="rounded p-0.5 text-teal-700 opacity-0 focus:opacity-100 group-hover:opacity-100"><Plus className="size-4" /></Link>}
                    </span>
                    {on(x).map((p) => <Item key={p.id} p={p} />)}
                  </div>
                ))}
              </div>
            </div>
            <ul className="space-y-4 lg:hidden">
              {days.map((x) => <li key={x}><p className={cx("mb-1.5 text-sm font-semibold", x === day && "text-teal-800")}>{longDay(x)}{x === day && " (today)"}</p><div className="space-y-1.5">{on(x).map((p) => <Item key={p.id} p={p} />)}{!on(x).length && <span className="text-[13px] text-muted">No post</span>}</div></li>)}
              {!days.length && <li className="text-sm text-muted">No posts in this month.</li>}
            </ul>
            <p className="mt-4 flex flex-wrap gap-2 text-[12px]">{(Object.keys(tone) as PostStatus[]).map((k) => <span key={k} className={cx("rounded border px-2 py-0.5", tone[k])}>{postStatus[k].label}</span>)}</p>
          </Card>
        </div>
      )}
    </div>
  );
}

function PlanForm({ d, onDone, onCancel }: { d: DeskData; onDone: (note: string) => void; onCancel: () => void }) {
  const [from, setFrom] = useState<Desk>(d.desks[0]);
  const [apps, setApps] = useState<Platform[]>(["youtube", "instagram", "x"]);
  return (
    <ActForm run={addSocialPlan} button="Add them to the calendar" keep onDone={(r) => onDone("note" in r ? String(r.note) : "Added.")} extra={<button type="button" onClick={onCancel} className={cx(btn, secondary)}>Cancel</button>} className="space-y-4">
      <DeskPick list={d.desks} value={from} onChange={setFrom} />
      <Field label="One post on each line: the day, then the title" hint="Copy two columns out of your sheet and paste them here. 28 Dec 2026, 28/12/2026 and 2026-12-28 all work.">
        <textarea name="rows" required rows={8} maxLength={40000} placeholder={"28 Dec 2026\tOur first video\n29 Dec 2026\tWhat Praja Vishwas means"} className={cx(input, "w-full font-mono")} />
      </Field>
      <div className="flex flex-wrap items-end gap-4">
        <div><p className="mb-1 text-sm font-semibold">Accounts for all of them</p><PlatformPicks value={apps} onChange={setApps} /></div>
        <Field label="Time for all of them"><input name="time" type="time" className={input} /></Field>
      </div>
      <p className="text-[13px] text-muted">You can change each post afterwards.</p>
    </ActForm>
  );
}

/* ---------- all posts ---------- */

export function SocialPosts() {
  const d = useView("admin.socialdesk");
  const [show, setShow] = useState<PostStatus | "">("");
  const [q, setQ] = useState("");
  const [max, setMax] = useState(50);
  const word = q.trim().toLowerCase();
  const all = [...d.posts].reverse();
  const found = all.filter((p) => (!show || p.status === show) && `${p.postNo} ${p.title}`.toLowerCase().includes(word));
  const kinds = (Object.keys(postStatus) as PostStatus[]).filter((k) => d.desks.length || k === "approved" || k === "stopped");
  return (
    <div className="pb-8">
      <Head title="Posts" sub={d.kind === "team" ? "Every post with its words, pictures, checks and links. The latest day is first." : "Every approved post for your area. The latest day is first."} d={d} />
      {!d.on ? <NotOn /> : (
        <Card title={`Posts (${found.length})`} actions={<StatusFilter value={show} onChange={setShow} options={kinds.map((k) => ({ key: k, label: postStatus[k].label, count: d.posts.filter((p) => p.status === k).length }))} />}>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search posts" placeholder="Search by number or title" className={cx(input, "mb-2 w-full sm:w-96")} />
          {found.length ? <ul className="divide-y divide-line">{found.slice(0, max).map((p) => <PostLine key={p.id} p={p} d={d} date />)}</ul> : <p className="text-sm text-muted">{d.posts.length ? "Nothing found. Try another word or status." : "No posts yet."}</p>}
          {found.length > max && <button type="button" onClick={() => setMax(max + 50)} className={cx(btn, secondary, "mt-4")}>Show more</button>}
        </Card>
      )}
    </div>
  );
}

export { Head as SocialHead };
