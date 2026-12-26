import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useLocation } from "react-router";
import { Check, ExternalLink } from "lucide-react";
import { openLocalPage, saveLocalShare, type LocalResult } from "@/actions";
import { localText } from "@/content/social-local";
import { dayIST } from "@/lib/legal";
import { localeNames, locales, type Locale } from "@/lib/locales";
import { X_MAX, wordsFor, xLength } from "@/lib/social";
import { hourAndDay, isCode, type LocalApp } from "@/lib/social-local";
import { platformNames } from "@/lib/social-map";
import { download } from "@/pages/admin/docs/canvas";
import { PlatformMark } from "@/pages/admin/SocialMap";

/*
 * The page a mandal or village supporter opens on the phone, with a secret link and no login. The code stands behind the #,
 * which browsers never send to a server, and goes along inside each request.
 */

type Page = Extract<LocalResult, { ok: true }>["page"];
type Post = Page["posts"][number];
type Text = (typeof localText)["en"];
type Save = (o: Record<string, string>) => Promise<string>;

const LANG = "pvp.localLang";
const big = "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-semibold disabled:opacity-60";
const dark = `${big} bg-teal-800 text-white`;
const light = `${big} border border-line bg-white text-ink`;
const box = "w-full rounded-xl border border-line bg-white px-4 py-3 text-base";
const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
const te = (l: Locale) => (l === "te" ? "te-IN" : "en-IN");

const readLang = (): Locale => {
  try { return localStorage.getItem(LANG) === "en" ? "en" : "te"; } catch { return "te"; }
};

export default function LocalPosts() {
  const code = useLocation().hash.slice(1);
  return <LocalPage key={code} code={code} />;
}

function LocalPage({ code }: { code: string }) {
  const [lang, setLang] = useState<Locale>(readLang);
  const [page, setPage] = useState<Page | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "gone" | "offline" | "rate">(isCode(code) ? "loading" : "gone");
  const t = localText[lang];
  const load = useCallback(async () => {
    const fd = new FormData();
    fd.set("code", code);
    try {
      const r = await openLocalPage(fd);
      if (r?.ok) { setPage(r.page); setState("ok"); }
      else setState(r?.error === "rate" ? "rate" : "gone");
    } catch {
      setState((s) => (s === "ok" ? s : "offline"));
    }
  }, [code]);
  useEffect(() => {
    if (!isCode(code)) return;
    // Read again when the person comes back from another app, because a post may have been stopped meanwhile.
    const back = () => document.visibilityState === "visible" && void load();
    back();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [code, load]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  /** Saves, and answers with what went wrong, or with nothing. */
  const save: Save = async (o) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries({ ...o, code })) fd.set(k, v);
    try {
      const r = await saveLocalShare(fd);
      if (!r) return t.offline;
      if (r.ok) { setPage(r.page); return ""; }
      if (r.error === "gone") setState("gone");
      else if (r.page) setPage(r.page);
      return t.errors[r.error];
    } catch {
      return t.offline;
    }
  };

  return (
    <div className="min-h-screen bg-surface pb-12 text-ink">
      <title>{t.title}</title>
      <meta name="robots" content="noindex, nofollow" />
      <header className="bg-teal-900 text-white">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-4">
          <img src="/icon.png" alt="" className="size-10 rounded-lg" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-xl font-semibold leading-tight">{page ? (page.village ?? fill(t.mandal, { name: page.mandal })) : t.title}</h1>
            {page && <p className="text-sm text-teal-100">{[page.village && fill(t.mandal, { name: page.mandal }), page.constituency].filter(Boolean).join(", ")}</p>}
          </div>
          <div className="flex rounded-full bg-teal-800 p-1 text-sm" role="group" aria-label="Language">
            {locales.map((l) => <button key={l} type="button" lang={l} aria-pressed={l === lang} onClick={() => { setLang(l); try { localStorage.setItem(LANG, l); } catch { /* private window */ } }} className={`min-h-9 rounded-full px-3 ${l === lang ? "bg-white font-semibold text-teal-900" : "text-white"}`}>{localeNames[l]}</button>)}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-xl space-y-5 px-4 pt-5">
        {state === "loading" && <p role="status">{t.loading}</p>}
        {state === "gone" && <Box title={t.goneTitle}><p>{t.gone}</p></Box>}
        {(state === "offline" || state === "rate") && <Box><p className="mb-4">{state === "rate" ? t.errors.rate : t.offline}</p><button type="button" onClick={() => void load()} className={dark}>{t.retry}</button></Box>}
        {state === "ok" && page && (
          <>
            {page.stopped.map((p) => (
              <section key={p.id} role="alert" className="rounded-2xl border-2 border-red-300 bg-white p-5">
                <h2 className="font-semibold text-red-800">{t.downTitle}</h2>
                <p className="mt-1">{p.title}</p>
                {p.reason && <p className="mt-1 text-[15px] text-muted">{p.reason}</p>}
                <div className="mt-3 space-y-2">
                  {p.links.map((l) => <a key={l} href={l} target="_blank" rel="noreferrer" className={light}>{t.openPost} <ExternalLink className="size-4" /></a>)}
                  <Act label={t.down} busy={t.saving} run={() => save({ id: p.id, what: "down" })} className={`${big} bg-red-700 text-white`} />
                </div>
              </section>
            ))}
            {page.held ? (
              <section role="alert" className="rounded-2xl border-2 border-red-300 bg-white p-5">
                <h2 className="text-lg font-semibold text-red-800">{t.heldTitle}</h2>
                <p className="mt-2">{fill(t.held, { when: hourAndDay(page.held.until, te(lang)) })}</p>
              </section>
            ) : page.posts.length ? page.posts.map((p) => <PostCard key={p.id} p={p} page={page} t={t} lang={lang} code={code} save={save} />) : <Box><p>{t.none}</p></Box>}
            <Box title={t.rulesTitle}>
              <ul className="list-disc space-y-2 pl-5 text-[15px]">{t.rules.map((r) => <li key={r}>{r}</li>)}</ul>
            </Box>
            <p className="px-1 text-sm text-muted">{t.keep}</p>
          </>
        )}
      </main>
    </div>
  );
}

const Box = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className="rounded-2xl border border-line bg-white p-5">{title && <h2 className="mb-2 text-lg font-semibold">{title}</h2>}{children}</section>
);

function Act({ label, busy, run, className }: { label: string; busy: string; run: () => Promise<string>; className: string }) {
  const [on, setOn] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" disabled={on} onClick={async () => { setOn(true); setError(await run()); setOn(false); }} className={className}>{on ? busy : label}</button>
      {error && <p role="alert" className="text-[15px] font-medium text-red-700">{error}</p>}
    </>
  );
}

/** One box and one button. */
function Ask({ label, name, value, rows, button, busy, run }: { label: string; name: string; value?: string; rows?: number; button: string; busy: string; run: (v: string) => Promise<string> }) {
  const [on, setOn] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (on) return;
    const v = String(new FormData(e.currentTarget).get(name) ?? "");
    setOn(true);
    setError(await run(v));
    setOn(false);
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block"><span className="sr-only">{label}</span>
        {rows ? <textarea name={name} rows={rows} required maxLength={300} defaultValue={value} className={box} /> : <input name={name} inputMode="url" autoComplete="off" required maxLength={500} defaultValue={value} placeholder={label} className={box} />}
      </label>
      {error && <p role="alert" className="text-[15px] font-medium text-red-700">{error}</p>}
      <button disabled={on} className={dark}>{on ? busy : button}</button>
    </form>
  );
}

function PostCard({ p, page, t, lang, code, save }: { p: Post; page: Page; t: Text; lang: Locale; code: string; save: Save }) {
  const done = p.apps.every((k) => p.links[k]);
  const [open, setOpen] = useState(false);
  const [line, setLine] = useState(!p.line);
  const day = p.day === dayIST() ? t.today : new Date(`${p.day}T00:00:00Z`).toLocaleDateString(te(lang), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const time = p.time && new Date(`2000-01-01T${p.time}:00Z`).toLocaleTimeString(te(lang), { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" });
  return (
    <article className="rounded-2xl border border-line bg-white p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold leading-snug">{p.title}</h2>
          <p className={`mt-0.5 text-sm ${p.late && !done ? "font-semibold text-red-700" : "text-muted"}`}>{[day, time && fill(t.bestTime, { time })].filter(Boolean).join(" · ")}</p>
        </div>
        {done ? <span className="flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800"><Check className="size-4" />{t.posted}</span> : <span className="flex gap-1.5">{p.apps.map((k) => <PlatformMark key={k} p={k} className="size-6" />)}</span>}
      </div>
      {!open ? <button type="button" onClick={() => setOpen(true)} aria-expanded={false} className={`${done ? light : dark} mt-4`}>{done ? t.seePost : t.open}</button> : (
        <div className="mt-5 space-y-6">
          {(p.pictures.length > 0 || p.video) && <Step title={p.pictures.length ? t.s1 : undefined}><Pictures p={p} t={t} code={code} /></Step>}
          {p.tip && <p className="rounded-xl bg-surface px-4 py-3 text-[15px]"><b>{t.note}</b> {p.tip}</p>}
          {p.ai && <p className="rounded-xl bg-gold-50 px-4 py-3 text-[15px]">{t.ai}</p>}
          <Step title={t.s2}>
            {line ? <><p className="mb-3 text-[15px] text-muted">{t.lineHelp}</p><Ask label={t.s2} name="line" value={p.line} rows={3} button={t.saveLine} busy={t.saving} run={async (v) => { const e = await save({ id: p.id, what: "line", line: v }); if (!e) setLine(false); return e; }} /></>
              : <p className="text-[15px]">“{p.line}” <button type="button" onClick={() => setLine(true)} className="min-h-9 font-semibold text-teal-700 underline">{t.changeLine}</button></p>}
          </Step>
          {p.line && !line && (
            <Step title={t.s3}>
              <div className="space-y-5">
                {p.apps.map((k) => <AppStep key={k} k={k} p={p} page={page} t={t} save={save} />)}
                {done && <p role="status" className="rounded-xl bg-teal-50 px-4 py-3 font-semibold text-teal-900">{t.thanks}</p>}
              </div>
            </Step>
          )}
          <button type="button" onClick={() => setOpen(false)} className={light}>{t.close}</button>
        </div>
      )}
    </article>
  );
}

const Step = ({ title, children }: { title?: string; children: ReactNode }) => <section>{title && <h3 className="mb-2 font-semibold text-teal-900">{title}</h3>}{children}</section>;

function AppStep({ k, p, page, t, save }: { k: LocalApp; p: Post; page: Page; t: Text; save: Save }) {
  const [copied, setCopied] = useState<"" | "ok" | "no">("");
  const text = wordsFor(p, k, p.line);
  const over = k === "x" ? xLength(text) - X_MAX : 0;
  const link = p.links[k];
  const account = page.accounts[k];
  return (
    <div className="rounded-xl border border-line p-4">
      <p className="mb-3 flex items-center gap-2 font-semibold"><PlatformMark p={k} className="size-6" />{platformNames[k]}</p>
      {link ? <a href={link} target="_blank" rel="noreferrer" className={light}>{t.seePost} <ExternalLink className="size-4" /></a> : (
        <div className="space-y-3">
          <p className="max-h-44 overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-surface px-4 py-3 text-[15px] leading-relaxed">{text}</p>
          {over > 0 && <p className="text-[15px] font-medium text-red-700">{fill(t.long, { n: over })}</p>}
          <button type="button" onClick={async () => setCopied(await navigator.clipboard.writeText(text).then(() => "ok" as const, () => "no" as const))} className={light}><span aria-live="polite">{copied === "ok" ? t.copied : copied === "no" ? t.copyFailed : t.copy}</span></button>
          {account?.url && <a href={account.url} target="_blank" rel="noreferrer" className={light}>{fill(t.openApp, { name: account.handle })} <ExternalLink className="size-4" /></a>}
          <Ask label={t.link} name="url" button={t.saveLink} busy={t.saving} run={(url) => save({ id: p.id, what: "link", platform: k, url })} />
        </div>
      )}
    </div>
  );
}

/** The pictures, fetched with the secret code in a header. */
function Pictures({ p, t, code }: { p: Post; t: Text; code: string }) {
  const [list, setList] = useState<{ file: File; src: string }[] | null>(null);
  const [note, setNote] = useState<"" | "saved" | "failed">("");
  const ids = p.pictures.map((x) => x.id).join();
  useEffect(() => {
    let on = true;
    const made: string[] = [];
    void Promise.all(p.pictures.map(async (x) => {
      const res = await fetch(`/api/local-pictures/${p.id}/${x.id}`, { headers: { "X-Local-Code": code } });
      if (!res.ok) throw new Error();
      const file = new File([await res.blob()], `${x.name.replace(/\W+/g, "-")}.${x.type === "image/png" ? "png" : "jpg"}`, { type: x.type });
      const src = URL.createObjectURL(file);
      if (on) made.push(src); else URL.revokeObjectURL(src);
      return { file, src };
    })).then((l) => on && setList(l), () => on && setNote("failed"));
    return () => { on = false; made.forEach((x) => URL.revokeObjectURL(x)); };
    // The page is read again often; the pictures only change with their ids.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id, ids, code]);
  const keep = async () => {
    if (!list) return;
    const files = list.map((x) => x.file);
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
    setNote("saved");
  };
  return (
    <div className="space-y-3">
      {list && <div className="flex snap-x gap-3 overflow-x-auto pb-1">{list.map((x, i) => <img key={x.src} src={x.src} alt={`${i + 1} / ${list.length}`} className={`snap-center rounded-xl border border-line ${list.length > 1 ? "w-[80%] shrink-0" : "w-full"}`} />)}</div>}
      {p.pictures.length > 0 && note !== "failed" && <button type="button" disabled={!list} onClick={() => void keep()} className={light}>{list ? t.savePicture : t.loading}</button>}
      {note && <p role="status" className="text-[15px]">{note === "saved" ? t.saved : t.pictureFailed}</p>}
      {p.video && <a href={p.video} target="_blank" rel="noreferrer" className={light}>{t.openVideo} <ExternalLink className="size-4" /></a>}
    </div>
  );
}
