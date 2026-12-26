import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { Check, ExternalLink, ImagePlus, Trash2, X } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { deleteSocialPost, markLocalDown, removeSocialPicture, saveSocialPost, saveSocialShare, stepSocialPost, type SocialResult } from "@/actions";
import { queryClient, useView } from "@/lib/api";
import { dayIST } from "@/lib/legal";
import { states } from "@/lib/places";
import { X_MAX, isConstituency, missing, wordsFor, xLength, type Desk, type SocialPost, type StateKey } from "@/lib/social";
import { hourAndDay, holdStarts, inHold, votingEnds } from "@/lib/social-local";
import { platformNames, type Platform } from "@/lib/social-map";
import type { ViewData } from "@server/views";
import { Leads, SocialHead } from "./SocialDesk";
import { Field, StatusFilter } from "./deskParts";
import { NOT_SAVED, fmtDay } from "./deskWords";
import { download } from "./docs/canvas";
import { ActForm, Pill } from "./legalParts";
import { CopyButton, DeskPick, Marks, NotOn, PlatformPicks, SOCIAL, SocialTabs, StatusBadge, clock12, deskNames, pictureUrl, placeName, sendPictures } from "./socialParts";
import { Card, PageHead, btn, cx, fmtDate, input, primary, secondary } from "./ui";

type Data = ViewData<"admin.socialpost">;
type Place = Data["places"][number];
const wide = cx(input, "w-full");
/** Room that the constituencies need for their own line on X. */
const LINE_ROOM = 60;

/* ---------- new ---------- */

export function SocialNewPost() {
  const d = useView("admin.socialdesk");
  const [q] = useSearchParams();
  const go = useNavigate();
  const [from, setFrom] = useState<Desk>(d.desks[0] ?? "main");
  const [apps, setApps] = useState<Platform[]>(["youtube", "instagram", "x"]);
  return (
    <div className="pb-8">
      <SocialHead title="New post" sub="Plan it first. The words, pictures and checks come on the next page." d={{ ...d, desks: [] }} />
      {!d.on ? <NotOn /> : !d.desks.length ? <Card><p className="text-sm">Your login does not make posts.</p></Card> : (
        <Card className="max-w-3xl">
          <ActForm run={saveSocialPost} button="Plan this post" keep onDone={(r) => go(`${SOCIAL}/posts/${r.id}`)} className="space-y-4">
            <DeskPick list={d.desks} value={from} onChange={setFrom} />
            <Field label="What is it about?"><input name="title" required minLength={3} maxLength={140} autoFocus className={wide} /></Field>
            <div className="flex flex-wrap gap-4">
              <Field label="Day"><input name="day" type="date" required defaultValue={q.get("day") ?? dayIST()} className={input} /></Field>
              <Field label="Best time"><input name="time" type="time" className={input} /></Field>
            </div>
            <div><p className="mb-1 text-sm font-semibold">Accounts</p><PlatformPicks value={apps} onChange={setApps} /></div>
          </ActForm>
        </Card>
      )}
    </div>
  );
}

/* ---------- one post ---------- */

export function SocialPostPage() {
  const { id = "" } = useParams();
  const [q] = useSearchParams();
  const d = useView("admin.socialpost", { id });
  const key = d.own ?? q.get("place");
  // A constituency lead opens the list of the villages with ?place=team.
  const place = key && q.get("place") !== "team" ? d.places.find((x) => x.id === key) : undefined;
  if (place?.canPost) return <PlaceFlow key={place.id} d={d} x={place} />;
  return <TeamPost key={`${id}${d.canEdit}`} d={d} />;
}

const Crumb = ({ d, children }: { d: Data; children?: ReactNode }) => (
  <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
    <Link href={d.own ? SOCIAL : `${SOCIAL}/posts`} className="hover:text-teal-700">{d.own ? "Today" : "Posts"}</Link><span aria-hidden>/</span>
    {children ?? <span className="font-semibold text-ink">{d.p.postNo}</span>}
  </nav>
);

const stepNames = ["Plan", "Make", "Check", "Approve", "Post", "Result"];
function Steps({ d }: { d: Data }) {
  const { p } = d;
  const posted = d.places.some((x) => Object.keys(x.links).length);
  const ready = !missing(p, d.elections.length > 0).length;
  const at = p.result ? 6 : p.approvedAt ? (posted ? 5 : 4) : p.status === "review" ? 3 : ready ? 2 : p.status === "making" ? 1 : 0;
  return (
    <ol className="mb-6 grid grid-cols-3 gap-2 sm:grid-cols-6">
      {stepNames.map((n, i) => (
        <li key={n} aria-current={i === at ? "step" : undefined} className={cx("border-t-4 pt-2 text-sm", i < at ? "border-teal-700 text-teal-900" : i === at ? "border-gold-500 font-semibold text-ink" : "border-line text-muted")}>
          <span className="flex items-center gap-1">{i < at && <Check aria-label="Done" className="size-4" />}{n}</span>
        </li>
      ))}
    </ol>
  );
}

function TeamPost({ d }: { d: Data }) {
  const { p } = d;
  return (
    <div className="pb-8">
      <AdminTitle title={`${p.postNo} | Social Media Wing`} />
      <Crumb d={d} />
      <PageHead title={p.title} sub={[p.postNo, deskNames[p.from], fmtDay(p.day), clock12(p.time)].filter(Boolean).join(" · ")} actions={<StatusBadge p={p} />} />
      <SocialTabs />
      {d.mine && <Steps d={d} />}
      {p.status === "stopped" && <p role="alert" className="mb-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-900"><b>This post is stopped.</b> {p.stopReason} Every place that posted it must take it down.</p>}
      {p.backReason && d.canEdit && <p className="mb-5 rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Sent back:</b> {p.backReason}</p>}
      {d.p.status !== "stopped" && <HoldDays d={d} day={p.day} time={p.time} />}
      {d.canEdit ? <EditPost d={d} /> : <ReadPost d={d} />}
    </div>
  );
}

/** Warns when a post is planned for hours in which a place may not post. */
function HoldDays({ d, day, time }: { d: Data; day: string; time?: string }) {
  return d.elections.filter((e) => inHold(e, day, time)).map((e) => (
    <p key={e.id} className="mb-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-900"><b>{e.name}:</b> nobody there can post this between {hourAndDay(holdStarts(e))} and {hourAndDay(votingEnds(e))}. Choose another day if it must go out there.</p>
  ));
}

/* ---------- making it ---------- */

function Pictures({ d }: { d: Data }) {
  const { p } = d;
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const add = async (files: File[]) => {
    setError(await sendPictures(p.id, files, setBusy));
    setBusy("");
    if (ref.current) ref.current.value = "";
    void queryClient.invalidateQueries();
  };
  return (
    <Card title="Pictures" actions={d.canEdit && p.pictures.length < 10 && <button type="button" disabled={!!busy} onClick={() => ref.current?.click()} className={cx(btn, secondary)}><ImagePlus className="size-4" /> {busy || "Add pictures"}</button>}>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden aria-label="Add pictures" onChange={(e) => void add([...(e.target.files ?? [])])} />
      {p.pictures.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {p.pictures.map((x, i) => (
            <li key={x.id} className="relative">
              <a href={pictureUrl(p.id, x.id)} target="_blank" rel="noreferrer"><img src={pictureUrl(p.id, x.id)} alt={`Picture ${i + 1}`} className="w-full rounded-md border border-line" /></a>
              {d.canEdit && <span className="absolute right-1.5 top-1.5"><ActForm run={removeSocialPicture} hidden={{ id: p.id, picture: x.id }} ask="Remove this picture?" tone="secondary" button={<><X className="size-4" /><span className="sr-only">Remove picture {i + 1}</span></>} /></span>}
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">No pictures yet. Up to 10, in the order in which they are posted.</p>}
      {error && <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-800">{error}</p>}
    </Card>
  );
}

function EditPost({ d }: { d: Data }) {
  const { p } = d;
  const [f, setF] = useState({ title: p.title, day: p.day, time: p.time ?? "", platforms: p.platforms, words: p.words, video: p.video ?? "", tip: p.tip ?? "", toStates: p.toStates, toPlaces: p.toPlaces, toLocals: !!p.toLocals, ad: p.ad, adNo: p.adNo ?? "", factsOk: !!p.factsOk, photos: p.photos, ai: p.ai });
  const [base, setBase] = useState(p.savedAt ?? "");
  const [clean, setClean] = useState(f);
  const [tab, setTab] = useState<Platform>(p.platforms[0] ?? "youtube");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const go = useNavigate();
  const set = (part: Partial<typeof f>) => { setF((old) => ({ ...old, ...part })); setSaved(false); };
  const dirty = f !== clean;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = async (): Promise<boolean> => {
    const fd = new FormData();
    for (const k of ["title", "day", "time", "video", "tip"] as const) fd.set(k, f[k]);
    fd.set("id", p.id);
    fd.set("base", base);
    for (const k of f.platforms) fd.append("platforms", k);
    for (const [k, v] of Object.entries(f.words)) fd.set(`words-${k}`, v);
    for (const k of f.toStates) fd.append("toStates", k);
    if (f.toPlaces) fd.set("toPlaces", "on");
    if (f.toLocals) fd.set("toLocals", "on");
    fd.set("ad", f.ad ?? "");
    fd.set("adNo", f.adNo);
    if (f.factsOk) fd.set("factsOk", "on");
    fd.set("photos", f.photos ?? "");
    fd.set("ai", f.ai ?? "");
    const r = (await saveSocialPost(fd)) as SocialResult | undefined;
    if (!r) return false;
    if ("error" in r) { setError(r.error); return false; }
    setBase(r.savedAt ?? "");
    setClean(f);
    return true;
  };
  const run = async (next?: "send" | "approve") => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!(await save())) return;
      if (!next) return setSaved(true);
      const fd = new FormData();
      fd.set("id", p.id);
      fd.set("step", next);
      const r = (await stepSocialPost(fd)) as SocialResult | undefined;
      if (r && "error" in r) setError(r.error);
    } catch {
      setError(NOT_SAVED);
    } finally {
      setBusy(false);
    }
  };
  const gaps = missing({ ...f, pictures: p.pictures }, d.elections.length > 0);
  const on = f.platforms.includes(tab) ? tab : f.platforms[0];
  const words = (on && f.words[on]) ?? "";
  const left = X_MAX - xLength(words);
  const room = f.toPlaces ? LINE_ROOM : 0;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
      <div className="min-w-0 space-y-6">
        <Card title="Plan">
          <div className="space-y-4">
            <Field label="What is it about?"><input value={f.title} onChange={(e) => set({ title: e.target.value })} maxLength={140} className={wide} /></Field>
            <div className="flex flex-wrap gap-4">
              <Field label="Day"><input type="date" value={f.day} onChange={(e) => set({ day: e.target.value })} className={input} /></Field>
              <Field label="Best time"><input type="time" value={f.time} onChange={(e) => set({ time: e.target.value })} className={input} /></Field>
            </div>
            <div><p className="mb-1 text-sm font-semibold">Accounts</p><PlatformPicks value={f.platforms} onChange={(platforms) => set({ platforms })} /></div>
          </div>
        </Card>
        <Card title="Words">
          {!on ? <p className="text-sm text-muted">Choose the accounts first.</p> : (
            <>
              <div role="group" aria-label="Words for" className="mb-3 flex flex-wrap gap-2">
                {f.platforms.map((k) => <button key={k} type="button" aria-pressed={k === on} onClick={() => setTab(k)} className={cx("flex items-center gap-2 rounded-md border px-3 py-2 text-sm", k === on ? "border-teal-700 bg-teal-50 font-semibold" : "border-line")}>{platformNames[k]}{f.words[k]?.trim() ? <Check aria-label="written" className="size-4 text-teal-700" /> : <span className="text-[12px] text-muted">empty</span>}</button>)}
              </div>
              <textarea key={on} aria-label={`Words for ${platformNames[on]}`} rows={9} maxLength={5000} value={words} onChange={(e) => set({ words: { ...f.words, [on]: e.target.value } })} className={cx(wide, "leading-relaxed")} />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
                {on === "x" ? <span className={cx(left < 0 && "font-semibold text-red-700")}>{left >= 0 ? `${left} letters left on X.` : `${-left} letters too many for X.`}{left >= 0 && left < room && ` Keep about ${room} free, because each place adds its own line.`}</span> : <span />}
                {f.platforms.length > 1 && words.trim() && <button type="button" onClick={() => set({ words: { ...f.words, ...Object.fromEntries(f.platforms.filter((k) => !f.words[k]?.trim()).map((k) => [k, words])) } })} className="font-semibold text-teal-700 underline">Use these words for the empty ones</button>}
              </div>
              <div className="mt-4"><Field label="Link to the finished video, if there is one" hint="Where the video file is kept, such as Google Drive. Videos are not uploaded here."><input type="url" value={f.video} maxLength={500} onChange={(e) => set({ video: e.target.value })} placeholder="https://" className={wide} /></Field></div>
            </>
          )}
        </Card>
        <Pictures d={d} />
      </div>
      <div className="min-w-0 space-y-6">
        <Card title="Checks">
          <div className="space-y-4 text-sm">
            <label className="flex gap-3"><input type="checkbox" checked={f.factsOk} onChange={(e) => set({ factsOk: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-teal-700" /><span>Every fact, name and number was checked.</span></label>
            <Radios name="photos" label="People in the pictures" value={f.photos} set={(photos) => set({ photos })} options={[["none", "Nobody, or only the party's own people"], ["allowed", "Yes, and each of them agreed"]]} />
            <Radios name="ai" label="Made with AI?" value={f.ai} set={(ai) => set({ ai })} options={[["no", "No"], ["labelled", "Yes, and the AI label is clearly on it"]]} />
            {(d.elections.length > 0 || f.ad) && (
              <div>
                <Radios name="ad" label="Election time: is it a paid advertisement?" value={f.ad} set={(ad) => set({ ad })} options={[["no", "No, nobody pays the app to show it"], ["certified", "Yes, and the certificate is here"]]} />
                {f.ad === "certified" && <div className="mt-2"><Field label="Number of the certificate" hint="From the media certification committee (MCMC), before the advertisement runs."><input value={f.adNo} maxLength={80} onChange={(e) => set({ adNo: e.target.value })} className={wide} /></Field></div>}
              </div>
            )}
          </div>
        </Card>
        <Card title="Who posts it">
          <div className="space-y-3 text-sm">
            {p.from === "main" && (["AP", "TG"] as StateKey[]).map((k) => <Tick key={k} on={f.toStates.includes(k)} set={(v) => set({ toStates: (["AP", "TG"] as StateKey[]).filter((s) => (s === k ? v : f.toStates.includes(s))) })}>{states[k].en} team</Tick>)}
            <Tick on={f.toPlaces} set={(toPlaces) => set({ toPlaces })}>{p.from === "main" ? "The constituencies of these states too" : `The constituencies of ${deskNames[p.from]}`}</Tick>
            {f.toPlaces && <Tick on={f.toLocals} set={(toLocals) => set({ toLocals })}>Their mandals and villages too, on Instagram and X</Tick>}
            <Field label="A note for them"><textarea rows={2} maxLength={500} value={f.tip} onChange={(e) => set({ tip: e.target.value })} placeholder="For example: post it before 8 pm" className={wide} /></Field>
          </div>
        </Card>
        <Card title="Next step">
          {gaps.length > 0 && <div className="mb-4 text-sm"><p className="font-semibold">Before it can go for approval:</p><ul className="mt-1 list-disc space-y-0.5 pl-5">{gaps.map((g) => <li key={g}>{g}</li>)}</ul></div>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy || gaps.length > 0} onClick={() => void run(d.canApprove ? "approve" : "send")} className={cx(btn, primary)}>{d.canApprove ? "Approve and send out" : "Send for approval"}</button>
            {d.canApprove && <button type="button" disabled={busy || gaps.length > 0} onClick={() => void run("send")} className={cx(btn, secondary)}>Ask for a second check</button>}
            <button type="button" disabled={busy} onClick={() => void run()} className={cx(btn, secondary)}>{busy ? "Saving…" : "Save"}</button>
          </div>
          <p role="status" className="mt-2 text-[13px] text-muted">{saved && !dirty ? "Saved." : dirty ? "Not saved yet." : ""}</p>
          {error && <p role="alert" className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-800">{error}</p>}
          <div className="mt-4 border-t border-line pt-4"><ActForm run={deleteSocialPost} hidden={{ id: p.id }} ask={`Delete ${p.postNo}?`} tone="link" button={<span className="inline-flex items-center gap-1 text-red-800"><Trash2 className="size-4" /> Delete this post</span>} onDone={() => go(`${SOCIAL}/posts`)} /></div>
        </Card>
        <Log d={d} />
      </div>
    </div>
  );
}

const Tick = ({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: ReactNode }) => (
  <label className="flex gap-3"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="size-5 shrink-0 accent-teal-700" /><span>{children}</span></label>
);
function Radios<T extends string>({ name, label, value, set, options }: { name: string; label: string; value?: T; set: (v: T) => void; options: [T, string][] }) {
  return (
    <fieldset><legend className="mb-1.5 font-semibold">{label}</legend>
      {options.map(([k, text]) => <label key={k} className="flex gap-3 py-1"><input type="radio" name={name} checked={value === k} onChange={() => set(k)} className="mt-0.5 size-4 shrink-0 accent-teal-700" /><span>{text}</span></label>)}
    </fieldset>
  );
}

const Log = ({ d }: { d: Data }) => d.log.length ? <Card title="What happened"><ul className="space-y-2 text-sm">{d.log.map((l, i) => <li key={i}>{l.text}<span className="block text-[13px] text-muted">{l.by} · {fmtDate(l.at)}</span></li>)}</ul></Card> : null;

/* ---------- approved, or waiting for approval ---------- */

const Words = ({ p }: { p: Pick<SocialPost, "platforms" | "words"> }) => (
  <ul className="divide-y divide-line">
    {p.platforms.map((k) => (
      <li key={k} className="py-4 first:pt-0 last:pb-0">
        <div className="mb-2 flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-sm font-semibold"><Marks list={[k]} />{platformNames[k]}</span><CopyButton text={p.words[k] ?? ""} /></div>
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{p.words[k]}</p>
      </li>
    ))}
  </ul>
);

function ReadPost({ d }: { d: Data }) {
  const { p } = d;
  const [stop, setStop] = useState(false);
  const [move, setMove] = useState(false);
  const checks = [p.factsOk && "Facts checked", p.photos === "none" ? "No outside people in the pictures" : "Everybody in the pictures agreed", p.ai === "no" ? "Not made with AI" : "Made with AI, and the label is on it", p.ad === "no" ? "Not a paid advertisement" : p.ad === "certified" && `Paid advertisement, certificate ${p.adNo}`].filter(Boolean);
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
      <div className="min-w-0 space-y-6">
        {p.approvedAt && <Places d={d} />}
        {p.approvedAt && d.locals && <Locals d={d} />}
        <Card title="Words"><Words p={p} /></Card>
        <Pictures d={d} />
      </div>
      <div className="min-w-0 space-y-6">
        {p.status === "review" && (
          <Card title={d.canApprove ? "Approve it?" : "Waiting for approval"}>
            {d.canApprove ? (
              <div className="space-y-5">
                <p className="text-sm">Read the words and look at each picture. After you approve it, {p.from === "main" ? "the state teams and constituencies you chose" : p.toPlaces ? "the constituencies" : "your team"} can post it.</p>
                <ActForm run={stepSocialPost} hidden={{ id: p.id, step: "approve" }} button="Approve and send out" />
                <div className="border-t border-line pt-4"><ActForm run={stepSocialPost} hidden={{ id: p.id, step: "back" }} button="Send back" tone="secondary"><Field label="What must change?"><textarea name="text" required rows={2} maxLength={600} className={wide} /></Field></ActForm></div>
              </div>
            ) : d.mine ? <div className="space-y-3 text-sm"><p>Your lead sees it now. It cannot be changed while it waits.</p><ActForm run={stepSocialPost} hidden={{ id: p.id, step: "back" }} button="Take it back to change it" tone="secondary" /></div> : null}
          </Card>
        )}
        <Card title="About this post">
          <ul className="space-y-1.5 text-sm">
            {checks.map((c) => <li key={String(c)} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-teal-700" />{c}</li>)}
            {p.approvedAt && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-teal-700" />Approved by {p.approvedBy}, {fmtDate(p.approvedAt)}</li>}
          </ul>
          {p.video && <a href={p.video} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 underline">Open the video <ExternalLink className="size-3.5" /></a>}
          {p.tip && <p className="mt-3 rounded-md bg-surface px-3 py-2 text-sm"><b>Note for the places:</b> {p.tip}</p>}
        </Card>
        {p.status === "approved" && d.canApprove && (
          <Card title="Change the plan">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { setMove(!move); setStop(false); }} aria-expanded={move} className={cx(btn, secondary)}>Move to another day</button>
              <button type="button" onClick={() => { setStop(!stop); setMove(false); }} aria-expanded={stop} className={cx(btn, "border border-red-200 bg-white text-red-800 hover:bg-red-50")}>Stop this post</button>
            </div>
            {move && <div className="mt-4"><ActForm run={stepSocialPost} hidden={{ id: p.id, step: "move" }} button="Move it" keep onDone={() => setMove(false)}><div className="flex flex-wrap gap-3"><Field label="Day"><input type="date" name="day" required defaultValue={p.day} className={input} /></Field><Field label="Best time"><input type="time" name="time" defaultValue={p.time} className={input} /></Field></div></ActForm></div>}
            {stop && <div className="mt-4"><ActForm run={stepSocialPost} hidden={{ id: p.id, step: "stop" }} button="Stop it everywhere" tone="danger"><Field label="Why?" hint="Each place reads this, with a red notice to take the post down."><textarea name="text" required rows={2} maxLength={600} className={wide} /></Field></ActForm></div>}
          </Card>
        )}
        {d.mine && p.approvedAt && <Card title="Result"><ActForm run={stepSocialPost} hidden={{ id: p.id, step: "result" }} button="Save" tone="secondary" keep><Field label="What did people like, or not?" hint="A line or two after a few days. It helps to plan the next posts."><textarea name="text" rows={3} maxLength={600} defaultValue={p.result} className={wide} /></Field><Field label="Views on your own accounts, all apps together"><input name="views" inputMode="numeric" maxLength={15} defaultValue={p.views} className={input} /></Field></ActForm></Card>}
        <Log d={d} />
      </div>
    </div>
  );
}

function Places({ d }: { d: Data }) {
  const { p } = d;
  const [show, setShow] = useState<"no" | "yes" | "">("");
  const [q, setQ] = useState("");
  const posted = (x: Place) => Object.keys(x.links).length > 0;
  const list = d.places.filter((x) => (!show || posted(x) === (show === "yes")) && `${placeName(x)} ${x.district ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  const areas = d.places.filter((x) => isConstituency(x.id));
  return (
    <Card title="Where it is posted" actions={d.places.length > 6 && <StatusFilter value={show} onChange={setShow} options={[{ key: "no", label: "Not yet", count: d.places.filter((x) => !posted(x)).length }, { key: "yes", label: "Posted", count: d.places.filter(posted).length }]} />}>
      {d.places.length > 12 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search places" placeholder="Search a constituency or district" className={cx(wide, "mb-3")} />}
      {p.toPlaces && !areas.length && <p className="mb-3 text-sm text-muted">No constituency is in the list yet. Add them under <Link href={`${SOCIAL}/accounts`} className="font-semibold text-teal-700 underline">Accounts</Link>.</p>}
      <ul className="divide-y divide-line">
        {list.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <div className="min-w-0 flex-1 basis-44 text-sm">
              <p className="font-semibold">{x.id === "main" ? "Main accounts" : placeName(x)}</p>
              <p className="text-[13px] text-muted">{x.line ? `“${x.line}”` : x.district}</p>
            </div>
            <span className="flex gap-2">{p.platforms.filter((k) => x.links[k]).map((k) => <a key={k} href={x.links[k]!.url} target="_blank" rel="noreferrer" aria-label={`Open the ${platformNames[k]} post`}><Marks list={[k]} className="size-6" /></a>)}</span>
            {!posted(x) && isConstituency(x.id) && <Leads x={x} />}
            {p.status === "stopped" ? <Pill tone={!posted(x) ? "grey" : x.down ? "teal" : "red"}>{!posted(x) ? "Not posted" : x.down ? "Taken down" : "Still up"}</Pill> : <Pill tone={posted(x) ? "teal" : "gold"}>{posted(x) ? `${Object.keys(x.links).length} of ${p.platforms.length}` : "Not yet"}</Pill>}
            {x.canPost && <Link href={`${SOCIAL}/posts/${p.id}?place=${encodeURIComponent(x.id)}`} className={cx(btn, secondary)}>{isConstituency(x.id) ? "Open for them" : "Post it"}<span className="sr-only">: {placeName(x)}</span></Link>}
          </li>
        ))}
      </ul>
      {!list.length && <p className="text-sm text-muted">Nothing found.</p>}
    </Card>
  );
}

/** The mandals and villages that posted it, from their own phone page. */
function Locals({ d }: { d: Data }) {
  const { p } = d;
  const list = d.locals!.posted;
  const [max, setMax] = useState(20);
  return (
    <Card title="Mandals and villages" actions={<span className="text-[13px] tabular-nums text-muted">{list.length} of {d.locals!.total} posted</span>}>
      {list.length ? (
        <ul className="divide-y divide-line">
          {list.slice(0, max).map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm">
              <div className="min-w-0 flex-1 basis-44"><p className="font-semibold">{x.name}</p><p className="text-[13px] text-muted">{[x.mandal && `${x.mandal} mandal`, !d.own && x.constituency].filter(Boolean).join(", ")}{x.line && ` “${x.line}”`}</p></div>
              <span className="flex gap-2">{(Object.keys(x.links) as Platform[]).map((k) => <a key={k} href={x.links[k]!.url} target="_blank" rel="noreferrer" aria-label={`Open the ${platformNames[k]} post of ${x.name}`}><Marks list={[k]} className="size-6" /></a>)}</span>
              {p.status === "stopped" && <Pill tone={x.down ? "teal" : "red"}>{x.down ? "Taken down" : "Still up"}</Pill>}
              {p.status === "stopped" && !x.down && x.keeps && <ActForm run={markLocalDown} hidden={{ id: p.id, local: x.id }} ask={`Did you check that the post of ${x.name} is gone?`} tone="secondary" button="It is down" />}
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">None has posted it yet. They see it on their phone page from the day of the post.</p>}
      {list.length > max && <button type="button" onClick={() => setMax(max + 50)} className={cx(btn, secondary, "mt-4")}>Show more</button>}
    </Card>
  );
}

/* ---------- posting it from one place, made for the phone ---------- */

function PlaceFlow({ d, x }: { d: Data; x: Place }) {
  const { p } = d;
  const own = x.id !== p.from;
  const has = Object.keys(x.links).length > 0;
  const [step, setStep] = useState(has ? 3 : 1);
  const today = dayIST();
  const names = own ? ["Take it", "Your line", "Post it"] : ["Take it", "Post it"];
  const last = names.length;
  const at = Math.min(step, last);
  const Bar = (
    <ol className="mb-5 flex gap-2">
      {names.map((n, i) => <li key={n} className="flex-1"><button type="button" onClick={() => setStep(i + 1)} disabled={own && i + 1 === last && !x.line} aria-current={i + 1 === at ? "step" : undefined} className={cx("w-full border-t-4 pt-1.5 text-left text-sm disabled:opacity-60", i + 1 < at ? "border-teal-700 text-teal-900" : i + 1 === at ? "border-gold-500 font-semibold" : "border-line text-muted")}>{i + 1}. {n}</button></li>)}
    </ol>
  );
  return (
    <div className="mx-auto max-w-2xl pb-8">
      <AdminTitle title={`${p.postNo} | Social Media Wing`} />
      <Crumb d={d}>{d.own ? undefined : <><Link href={`${SOCIAL}/posts/${p.id}`} className="hover:text-teal-700">{p.postNo}</Link><span aria-hidden>/</span><span className="font-semibold text-ink">{x.id === "main" ? "Main accounts" : placeName(x)}</span></>}</Crumb>
      <PageHead title={p.title} sub={[x.id === "main" ? "Main accounts" : placeName(x), p.day === today ? "Today" : fmtDay(p.day), p.time && `best time ${clock12(p.time)}`].filter(Boolean).join(" · ")} />
      {p.status === "stopped" ? (
        <section role="alert" className="rounded-lg border-2 border-red-300 bg-white p-5">
          <p className="font-semibold text-red-800">{!has ? "This post is stopped. Do not post it." : x.down ? "You took this post down. Thank you." : "Take this post down now."}</p>
          <p className="mt-1 text-sm">{p.stopReason}</p>
          {has && !x.down && <><ul className="mt-3 space-y-2">{p.platforms.filter((k) => x.links[k]).map((k) => <li key={k}><a href={x.links[k]!.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700 underline"><Marks list={[k]} /> Open it on {platformNames[k]}</a></li>)}</ul><ActForm run={saveSocialShare} hidden={{ id: p.id, place: x.id, what: "down" }} button="I took it down everywhere" tone="danger" className="mt-4" /></>}
        </section>
      ) : x.heldUntil ? (
        <section role="alert" className="rounded-lg border-2 border-red-300 bg-white p-5">
          <p className="font-semibold text-red-800">Do not post anything now.</p>
          <p className="mt-1 text-sm">These are the last 48 hours before voting ends. You can post again when voting has ended, {hourAndDay(x.heldUntil)}. If you posted this earlier, add the link after that.</p>
        </section>
      ) : (
        <>
          {p.day > today && <p className="mb-4 rounded-md bg-gold-50 px-4 py-3 text-sm">Do not post this yet. It goes out on <b>{fmtDay(p.day)}</b>.</p>}
          {Bar}
          {at === 1 && <TakeIt p={p} next={() => setStep(2)} />}
          {at === 2 && own && (
            <Card title="Add a line about your own place">
              <ActForm run={saveSocialShare} hidden={{ id: p.id, place: x.id, what: "line" }} button="Save and go on" keep onDone={() => setStep(3)}>
                <p className="text-sm">Apps can hide or block the same post when many accounts share it. Your own line makes yours different.</p>
                <Field label="Your line" hint="A village, a street, a problem people know, or who made it with you."><textarea name="line" required minLength={5} maxLength={300} rows={3} defaultValue={x.line} className={wide} /></Field>
              </ActForm>
            </Card>
          )}
          {at === last && at > 1 && <PostIt key={x.line} d={d} x={x} own={own} />}
        </>
      )}
    </div>
  );
}

function TakeIt({ p, next }: { p: Data["p"]; next: () => void }) {
  const [files, setFiles] = useState<File[] | null>(null);
  const [note, setNote] = useState("");
  // Fetched before the button is pressed, because phones share only right after a press.
  useEffect(() => {
    let on = true;
    void Promise.all(p.pictures.map(async (x) => {
      const res = await fetch(pictureUrl(p.id, x.id), { credentials: "same-origin" });
      if (!res.ok) throw new Error();
      return new File([await res.blob()], `${x.name.replace(/\W+/g, "-")}.${x.type === "image/png" ? "png" : "jpg"}`, { type: x.type });
    })).then((f) => on && setFiles(f), () => on && setNote("The pictures did not load. Check the internet connection and open this page again."));
    return () => { on = false; };
  }, [p.id, p.pictures]);
  const save = async () => {
    if (!files) return;
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files })) {
      try {
        await navigator.share({ files });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    for (const f of files) {
      download(f, f.name);
      await new Promise((r) => setTimeout(r, 300));
    }
    setNote("Saved in your downloads.");
  };
  return (
    <Card>
      <div className="space-y-4">
        {p.pictures.length > 0 && <div className="flex snap-x gap-3 overflow-x-auto pb-1">{p.pictures.map((x, i) => <img key={x.id} src={pictureUrl(p.id, x.id)} alt={`Picture ${i + 1} of ${p.pictures.length}`} className={cx("snap-center rounded-lg border border-line", p.pictures.length > 1 ? "w-[78%] shrink-0 sm:w-72" : "w-full")} />)}</div>}
        {p.pictures.length > 0 && <button type="button" disabled={!files} onClick={() => void save()} className={cx(btn, secondary, "w-full")}>{files ? `Save the picture${files.length > 1 ? "s" : ""}` : "Loading the pictures…"}</button>}
        {p.video && <a href={p.video} target="_blank" rel="noreferrer" className={cx(btn, secondary, "w-full")}>Open the video to save it <ExternalLink className="size-4" /></a>}
        {note && <p role="status" className="text-sm">{note}</p>}
        {p.tip && <p className="rounded-md bg-surface px-3 py-2 text-sm"><b>Note from the team:</b> {p.tip}</p>}
        {p.ai === "labelled" && <p className="rounded-md bg-gold-50 px-3 py-2 text-sm">Made with AI. Do not cut off the label, and choose the AI label in the app if it asks.</p>}
        <button type="button" onClick={next} className={cx(btn, primary, "w-full")}>Next</button>
      </div>
    </Card>
  );
}

function PostIt({ d, x, own }: { d: Data; x: Place; own: boolean }) {
  const { p } = d;
  const left = p.platforms.filter((k) => !x.links[k]).length;
  return (
    <div className="space-y-4">
      {left === 0 && <p role="status" className="rounded-md bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-900">Posted everywhere. Thank you.</p>}
      {p.platforms.map((k) => {
        const text = wordsFor(p, k, own ? x.line : undefined);
        const account = x.accounts[k];
        const over = k === "x" ? xLength(text) - X_MAX : 0;
        const link = x.links[k];
        return (
          <Card key={k} title={<span className="flex items-center gap-2"><Marks list={[k]} />{platformNames[k]}</span>} actions={link && <Pill tone="teal">Posted</Pill>}>
            <div className="space-y-3">
              {!link && <>
                <p className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-surface px-3 py-2 text-sm leading-relaxed">{text}</p>
                {over > 0 && <p className="text-sm font-medium text-red-700">{over} letters too many for X. Make your line shorter{own ? "" : ", or cut the words"}.</p>}
                <div className="flex flex-wrap gap-2">
                  <CopyButton text={text} label="Copy the words" />
                  {account?.url && <a href={account.url} target="_blank" rel="noreferrer" className={cx(btn, secondary)}>Open {account.handle} <ExternalLink className="size-4" /></a>}
                </div>
                {x.id !== "main" && !account && <p className="text-[13px] text-muted">This account is not in your list yet. <Link href={`${SOCIAL}/accounts`} className="font-semibold text-teal-700 underline">Add it</Link></p>}
              </>}
              <LinkForm key={link?.url} id={p.id} place={x.id} platform={k} url={link?.url} />
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function LinkForm({ id, place, platform, url }: { id: string; place: string; platform: Platform; url?: string }) {
  const [edit, setEdit] = useState(!url);
  if (!edit) return <p className="flex flex-wrap items-center gap-4 text-sm"><a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-teal-700 underline">See the post <ExternalLink className="size-3.5" /></a><button type="button" onClick={() => setEdit(true)} className="text-muted underline">Change the link</button></p>;
  return (
    <ActForm run={saveSocialShare} hidden={{ id, place, platform, what: "link" }} button={url ? "Save" : "I posted it"} keep onDone={() => setEdit(false)}>
      <Field label="Paste the link of your post"><input name="url" inputMode="url" autoComplete="off" required={!url} maxLength={500} defaultValue={url} className={wide} /></Field>
      {url && <p className="text-[13px] text-muted">Empty it to say that the post is not there.</p>}
    </ActForm>
  );
}
