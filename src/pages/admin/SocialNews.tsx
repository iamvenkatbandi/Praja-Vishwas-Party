import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ExternalLink, ImagePlus, X } from "lucide-react";
import Link from "@/components/Link";
import { deleteSocialNews, passSocialNews, removeNewsPicture, saveSocialNews, takeSocialNews, type SocialResult } from "@/actions";
import { queryClient, useView } from "@/lib/api";
import { dayIST } from "@/lib/legal";
import { newsStatus, type NewsStatus } from "@/lib/social-more";
import type { ViewData } from "@server/views";
import { Field, StatusFilter } from "./deskParts";
import { NOT_SAVED, fmtDay } from "./deskWords";
import { ActForm } from "./legalParts";
import { MoreHead, MoreNotOn, SOCIAL, deskNames, pictureUrl, placeName, sendPictures } from "./socialParts";
import { Badge, Card, btn, cx, input, primary, secondary } from "./ui";

type Data = ViewData<"admin.socialnews">;
type News = Data["news"][number];
const wide = cx(input, "w-full");

/** Local news: a constituency sends it up with photos; the state team makes a post from it or answers. */
export function SocialNewsPage() {
  const d = useView("admin.socialnews");
  const [params] = useSearchParams();
  const [form, setForm] = useState<"" | "new" | News>(params.get("new") ? "new" : "");
  const [note, setNote] = useState("");
  const [show, setShow] = useState<NewsStatus | "">("");
  const [max, setMax] = useState(30);
  const list = d.news.filter((n) => !show || n.status === show);
  const team = d.news.some((n) => n.mayPass) || !d.own;
  return (
    <div className={cx("pb-8", d.own && "mx-auto max-w-2xl")}>
      <MoreHead title="Local news" sub={d.own ? "Photos and two lines from your place. The state team can make a post from them." : "Photos and a few lines sent up by the constituencies, ready to be made into posts."} actions={d.on && d.from.length > 0 && !form && <button type="button" onClick={() => { setForm("new"); setNote(""); }} className={cx(btn, primary)}>Send local news</button>} />
      {!d.on ? <MoreNotOn /> : (
        <div className="space-y-5">
          {note && <p role="status" className="rounded-md bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900">{note}</p>}
          {form && <Card title={form === "new" ? "Send local news" : `Change ${form.newsNo}`}><NewsForm key={form === "new" ? "new" : form.id} d={d} n={form === "new" ? undefined : form} onDone={(text) => { setForm(""); setNote(text); }} /></Card>}
          <Card title={`News (${list.length})`} actions={d.news.length > 0 && <StatusFilter value={show} onChange={setShow} options={(Object.keys(newsStatus) as NewsStatus[]).map((k) => ({ key: k, label: newsStatus[k].label, count: d.news.filter((n) => n.status === k).length }))} />}>
            {list.length ? <ul className="divide-y divide-line">{list.slice(0, max).map((n) => <NewsItem key={n.id} n={n} team={team} edit={() => { setForm(n); setNote(""); window.scrollTo({ top: 0 }); }} />)}</ul> : <p className="text-sm text-muted">{d.news.length ? "Nothing found." : d.own ? "Nothing sent yet. A road, a meeting, somebody who helped: small things from your place are good news." : "No constituency has sent news yet."}</p>}
            {list.length > max && <button type="button" onClick={() => setMax(max + 30)} className={cx(btn, secondary, "mt-4")}>Show more</button>}
          </Card>
        </div>
      )}
    </div>
  );
}

function NewsForm({ d, n, onDone }: { d: Data; n?: News; onDone: (note: string) => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [id, setId] = useState(n?.id ?? "");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const pick = useRef<HTMLInputElement>(null);
  const have = n?.pictures.length ?? 0;
  const save = async (form: HTMLFormElement) => {
    const fd = new FormData(form);
    if (id) fd.set("id", id);
    setBusy("Saving…");
    setError("");
    try {
      const r = (await saveSocialNews(fd)) as SocialResult | undefined;
      if (!r) return;
      if ("error" in r) return setError(r.error);
      // The words are safe now. If a picture fails, pressing the button again sends only the pictures that are left.
      setId(r.id!);
      for (let left = files; left.length; ) {
        const wrong = await sendPictures(r.id!, left.slice(0, 1), () => setBusy(`Sending picture ${files.length - left.length + 1} of ${files.length}…`));
        if (wrong) { setFiles(left); return setError(`The words are saved. ${wrong}`); }
        left = left.slice(1);
      }
      onDone(n ? "Saved." : "Sent. You will see here what the state team does with it.");
    } catch {
      setError(NOT_SAVED);
    } finally {
      setBusy("");
      void queryClient.invalidateQueries();
    }
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!busy) void save(e.currentTarget); }} className="space-y-4">
      {!n && (d.from.length === 1 ? <input type="hidden" name="place" value={d.from[0].id} /> : <Field label="Constituency"><select name="place" required defaultValue="" disabled={!!id} className={wide}><option value="" disabled>Choose</option>{d.from.map((x) => <option key={x.id} value={x.id}>{x.constituency}, {x.district}</option>)}</select></Field>)}
      <Field label="What happened, in a few words"><input name="title" required minLength={3} maxLength={140} defaultValue={n?.title} className={wide} /></Field>
      <Field label="Two or three lines" hint="Who, what, where and when. Do not write phone numbers."><textarea name="text" required minLength={10} maxLength={1500} rows={4} defaultValue={n?.text} className={wide} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Village or street"><input name="spot" maxLength={120} defaultValue={n?.spot} className={wide} /></Field>
        <Field label="Day"><input name="day" type="date" required max={dayIST()} defaultValue={n?.day ?? dayIST()} className={wide} /></Field>
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">Photos</p>
        <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden aria-label="Add photos" onChange={(e) => { setFiles([...files, ...(e.target.files ?? [])].slice(0, 10 - have)); e.target.value = ""; }} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => pick.current?.click()} disabled={!!busy || files.length + have >= 10} className={cx(btn, secondary)}><ImagePlus className="size-4" /> Add photos</button>
          {files.length > 0 && <span className="text-sm">{files.length} photo{files.length === 1 ? "" : "s"} chosen <button type="button" onClick={() => setFiles([])} className="ml-2 text-muted underline">Clear</button></span>}
        </div>
      </div>
      <Field label="Link to a video, if there is one"><input name="video" type="url" maxLength={500} defaultValue={n?.video} placeholder="https://" className={wide} /></Field>
      <fieldset className="text-sm"><legend className="mb-1 font-semibold">People in the photos</legend>
        {([["none", "Nobody can be recognised, or only the party's own people"], ["allowed", "Yes, and each of them agreed. For a child, a parent agreed"]] as const).map(([k, text]) => <label key={k} className="flex gap-3 py-1"><input type="radio" name="photos" value={k} required defaultChecked={n?.photos === k} className="mt-0.5 size-4 shrink-0 accent-teal-700" /><span>{text}</span></label>)}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button disabled={!!busy} className={cx(btn, primary)}>{busy || (n ? "Save" : "Send it")}</button>
        <button type="button" disabled={!!busy} onClick={() => onDone("")} className={cx(btn, secondary)}>{id && !n ? "Close" : "Cancel"}</button>
      </div>
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-800">{error}</p>}
    </form>
  );
}

function NewsItem({ n, team, edit }: { n: News; team: boolean; edit: () => void }) {
  const go = useNavigate();
  const [no, setNo] = useState(false);
  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <h3 className="font-semibold">{n.title}</h3>
          <p className="text-[13px] text-muted">{[n.newsNo, placeName(n.where), n.spot, fmtDay(n.day), n.createdBy].filter(Boolean).join(" · ")}</p>
        </div>
        <Badge value={newsStatus[n.status].badge} label={newsStatus[n.status].label} />
      </div>
      <p className="mt-2 max-w-3xl whitespace-pre-wrap break-words text-sm leading-relaxed">{n.text}</p>
      {n.pictures.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {n.pictures.map((p, i) => (
            <li key={p.id} className="relative">
              <a href={pictureUrl(n.id, p.id)} target="_blank" rel="noreferrer"><img src={pictureUrl(n.id, p.id)} alt={`Photo ${i + 1} of ${n.newsNo}`} loading="lazy" className="h-28 w-auto max-w-48 rounded-md border border-line object-cover" /></a>
              {n.mayChange && !n.mayPass && <span className="absolute right-1 top-1"><ActForm run={removeNewsPicture} hidden={{ id: n.id, picture: p.id }} ask="Remove this photo?" tone="secondary" button={<><X className="size-4" /><span className="sr-only">Remove photo {i + 1}</span></>} /></span>}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {n.video && <a href={n.video} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-teal-700 underline">Open the video <ExternalLink className="size-3.5" /></a>}
        {n.status === "used" && <span>Thank you. It became {team ? <Link href={`${SOCIAL}/posts/${n.postId}`} className="font-semibold text-teal-700 underline">{n.postNo}</Link> : n.postNo}.</span>}
        {n.answer && <span className="rounded-md bg-surface px-3 py-2"><b>From the state team:</b> {n.answer}</span>}
        {n.takes.map((d) => <ActForm key={d} run={takeSocialNews} hidden={{ id: n.id, from: d }} button={n.takes.length > 1 ? `Make a post: ${deskNames[d]}` : "Make a post from it"} onDone={(r) => go(`${SOCIAL}/posts/${r.id}`)} />)}
        {n.mayPass && <button type="button" onClick={() => setNo(!no)} aria-expanded={no} className={cx(btn, secondary)}>Do not use it</button>}
        {n.mayChange && !n.mayPass && <><button type="button" onClick={edit} className={cx(btn, secondary)}>Change</button><ActForm run={deleteSocialNews} hidden={{ id: n.id }} ask="Delete this news?" tone="link" button="Delete" /></>}
      </div>
      {no && n.mayPass && <div className="mt-3 max-w-xl"><ActForm run={passSocialNews} hidden={{ id: n.id }} button="Tell them" tone="secondary" onDone={() => setNo(false)}><Field label="A line to the sender" hint="Say why, and what would make it better next time."><textarea name="answer" required rows={2} maxLength={400} className={wide} /></Field></ActForm></div>}
    </li>
  );
}
