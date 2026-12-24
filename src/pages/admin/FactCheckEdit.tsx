import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { FileDown, ImageDown, Plus, X } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { deleteFactCheck, saveFactCheck } from "@/actions";
import { factText, mediaKeys, releaseKinds, verdictColors, verdictKeys, type Media, type ReleaseKind, type Verdict } from "@/content/factcheck";
import { useView } from "@/lib/api";
import type { FactFields, FactStatus } from "@/lib/types";
import BodyEditor from "./BodyEditor";
import { download, toBlob } from "./docs/canvas";
import { drawFactCard, type CardShape, type FactCard } from "./docs/factCard";
import { downloadRelease } from "./docs/factRelease";
import { formatNames, formats, type Format } from "./docs/download";
import { langNames, type Lang } from "./docs/letter-lang";
import { Card, PageHead, btn, cx, input, primary, secondary } from "./ui";

const t = factText.en;
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const shapes: Record<CardShape, string> = { post: "Upright (Instagram, WhatsApp)", wide: "Wide (X, Facebook)" };
const two = ["te", "en"] as const;

const none = { te: "", en: "" };
const blank = (kind: ReleaseKind): FactFields => ({ kind, media: "message", verdict: "false", title: none, claim: none, truth: none, points: none, body: none, seenOn: none, sources: [], date: today(), correction: none, claimUrl: "", notes: "" });

/** The form as typed. Boxes hidden for this kind of release keep their text. */
function readForm(form: HTMLFormElement, before: FactFields): FactFields {
  const fd = new FormData(form);
  const v = (n: string) => String(fd.get(n) ?? "").replace(/\r\n/g, "\n").trim();
  const both = (n: "title" | "claim" | "truth" | "points" | "body" | "seenOn" | "correction") => (fd.has(`${n}Te`) ? { te: v(`${n}Te`), en: v(`${n}En`) } : before[n]);
  const all = (n: string) => fd.getAll(n).map((x) => String(x).trim());
  const [te, en, url] = [all("sourceTe"), all("sourceEn"), all("sourceUrl")];
  return {
    kind: v("kind") as ReleaseKind,
    media: fd.has("media") ? (v("media") as Media) : before.media,
    verdict: fd.has("verdict") ? (v("verdict") as Verdict) : before.verdict,
    title: both("title"), claim: both("claim"), truth: both("truth"), points: both("points"), body: both("body"), seenOn: both("seenOn"), correction: both("correction"),
    sources: te.map((x, i) => ({ te: x, en: en[i], url: url[i] })).filter((s) => s.te || s.en || s.url),
    date: v("date"),
    claimUrl: v("claimUrl"),
    notes: v("notes"),
  };
}

function cardOf(f: FactFields, refNo: string, lang: Lang, picture: HTMLImageElement | null): FactCard {
  const pick = (b: { te: string; en: string }) => b[lang] || b[lang === "te" ? "en" : "te"];
  return {
    kind: f.kind, media: f.media, verdict: f.verdict, refNo, date: f.date, picture,
    title: pick(f.title), claim: pick(f.claim), truth: pick(f.truth), seenOn: pick(f.seenOn),
    points: pick(f.points).split("\n"),
    sources: f.sources.map(pick),
  };
}

export default function FactCheckEdit() {
  const { id } = useParams();
  const data = useView("admin.fact", { id });
  // A new release, or one changed by saving, starts the form afresh with what is stored.
  return <Editor key={`${id}:${data.fact?.updatedAt ?? ""}`} {...data} />;
}

function Editor({ fact, canApprove, letterhead }: ReturnType<typeof useView<"admin.fact">>) {
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const wanted = sp.get("kind") as ReleaseKind;
  const [start] = useState<FactFields>(() => fact ?? blank(releaseKinds.includes(wanted) ? wanted : "result"));
  const [f, setF] = useState(start);
  const [rows, setRows] = useState(() => (start.sources.length ? start.sources : [{ ...none, url: "" }]).map((s, i) => ({ ...s, key: i })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const form = useRef<HTMLFormElement>(null);

  const live = fact?.status === "published";
  const locked = live && !canApprove;
  const read = () => (form.current ? readForm(form.current, f) : f);
  const sync = () => setF(read());
  const same = (x: FactFields) => !!fact && (Object.keys(x) as (keyof FactFields)[]).every((k) => JSON.stringify(x[k]) === JSON.stringify(fact[k]));

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const status = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value as FactStatus;
    setBusy(true);
    setError("");
    try {
      const r = await saveFactCheck(fact?.id ?? null, read(), status);
      if (!r) return;
      if (r.ok) navigate(`/admin/fact-checks/${r.id}?saved=1`, { replace: true });
      else setError(r.error);
    } catch {
      setError("It could not be saved. Your text is still here: check the internet connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const pair = (label: string, name: "title" | "claim" | "truth" | "points" | "seenOn" | "correction", o: { rows?: number; hint?: string; max?: number; placeholder?: [string, string] } = {}) => (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold">{label}</legend>
      {o.hint && <p className="text-[13px] text-muted">{o.hint}</p>}
      <div className="mt-1 grid gap-3 md:grid-cols-2">
        {two.map((l, i) => {
          const p = { name: `${name}${l === "te" ? "Te" : "En"}`, defaultValue: f[name][l], maxLength: o.max, placeholder: o.placeholder?.[i], "aria-label": `${label} (${l === "te" ? "Telugu" : "English"})`, lang: l };
          return (
            <div key={l}>
              <span className="text-[12px] font-medium text-muted">{l === "te" ? "Telugu" : "English"}</span>
              {o.rows ? <textarea {...p} rows={o.rows} className={cx(input, "block w-full leading-relaxed")} /> : <input {...p} className={cx(input, "block w-full")} />}
            </div>
          );
        })}
      </div>
    </fieldset>
  );

  return (
    <div className="pb-8">
      <AdminTitle title={fact ? fact.refNo : "New release"} />
      <PageHead
        eyebrow={fact?.refNo}
        title={fact ? fact.title.en || fact.title.te : "New release"}
        sub="Write in Telugu, English or both. Judge the claim, not the person who shared it."
        actions={<Link href="/admin/fact-checks" className="font-semibold text-teal-700">← Fact check desk</Link>}
      />
      {sp.get("saved") && !error && fact && (
        <p role="status" className="mb-4 rounded-md bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-800">
          {live ? "Saved. It is on the website; changes show within a minute." : fact.status === "ready" ? "Sent for approval. The founder or a state coordinator can now publish it." : "Saved as a draft. Only the team sees it."}
        </p>
      )}
      {locked && <p className="mb-4 rounded-md bg-gold-50 px-4 py-3 text-sm">This is on the website. Ask the founder or a state coordinator to change it. You can still download the pictures and the press release.</p>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_430px]">
        <Card>
          <form ref={form} onSubmit={submit} onInput={sync}>
            <fieldset disabled={locked} className="min-w-0 space-y-5">
              <fieldset className="min-w-0">
                <legend className="text-sm font-semibold">What are you releasing?</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {releaseKinds.map((k) => (
                    <label key={k} className={cx("cursor-pointer rounded-md border px-4 py-2 text-sm font-medium focus-within:ring-2 focus-within:ring-teal-600/40", f.kind === k ? "border-teal-800 bg-teal-800 text-white" : "border-line hover:bg-teal-50")}>
                      <input type="radio" name="kind" value={k} defaultChecked={start.kind === k} className="sr-only" />
                      {k === "counter" ? "Answer to false news" : t.kinds[k]}
                    </label>
                  ))}
                </div>
              </fieldset>
              {pair("Headline", "title", { max: 200, hint: "Say the truth in the headline, so that people who read nothing else still get it." })}
              {f.kind !== "info" && (
                <>
                  <fieldset className="min-w-0">
                    <legend className="text-sm font-semibold">What did you check?</legend>
                    {f.kind === "result" && <p className="text-[13px] text-muted">Each kind has its own picture.</p>}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {mediaKeys.map((k) => (
                        <label key={k} className={cx("cursor-pointer rounded-md border px-3.5 py-2 text-sm font-medium focus-within:ring-2 focus-within:ring-teal-600/40", f.media === k ? "border-teal-800 bg-teal-50 text-teal-900" : "border-line hover:bg-teal-50/50")}>
                          <input type="radio" name="media" value={k} defaultChecked={start.media === k} className="sr-only" />
                          {t.media[k]}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  {pair("The claim", "claim", { rows: 3, max: 600, hint: "The words that are being shared, shortened if needed." })}
                  {pair("Where it was seen", "seenOn", { max: 120, placeholder: ["ఉదా. వాట్సాప్ గ్రూపులు", "e.g. WhatsApp groups"] })}
                  <fieldset className="min-w-0">
                    <legend className="text-sm font-semibold">Result</legend>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {verdictKeys.map((k) => (
                        <label key={k} className={cx("flex cursor-pointer gap-3 rounded-md border p-3 focus-within:ring-2 focus-within:ring-teal-600/40", f.verdict === k ? "border-teal-800 bg-teal-50" : "border-line hover:bg-teal-50/50")}>
                          <input type="radio" name="verdict" value={k} defaultChecked={start.verdict === k} className="mt-1 accent-teal-800" />
                          <span>
                            <span className="text-sm font-semibold" style={{ color: verdictColors[k] }}>{t.verdicts[k]} · {factText.te.verdicts[k]}</span>
                            <span className="block text-[13px] text-muted">{t.verdictMeaning[k]}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  {pair("What is true", "truth", { rows: 3, max: 800, hint: "One or two short sentences. This goes on the picture." })}
                </>
              )}
              {f.kind === "info" && pair("The facts", "points", { rows: 5, max: 1200, hint: "One fact on each line. The picture shows the first four." })}
              <fieldset className="min-w-0">
                <legend className="text-sm font-semibold">Proof and sources</legend>
                <p className="text-[13px] text-muted">At least one is needed. Use the original order, record or full video, not another post.</p>
                <div className="mt-2 space-y-2">
                  {rows.map((r, i) => (
                    <div key={r.key} className="grid gap-2 rounded-md bg-surface p-2 sm:grid-cols-[1fr_1fr_1.2fr_auto]">
                      <input name="sourceTe" defaultValue={r.te} aria-label={`Source ${i + 1}, name in Telugu`} placeholder="Name (Telugu)" maxLength={200} className={cx(input, "w-full min-w-0")} />
                      <input name="sourceEn" defaultValue={r.en} aria-label={`Source ${i + 1}, name in English`} placeholder="Name (English)" maxLength={200} className={cx(input, "w-full min-w-0")} />
                      <input name="sourceUrl" defaultValue={r.url} aria-label={`Source ${i + 1}, web address`} placeholder="https://… (if it has one)" maxLength={1000} className={cx(input, "w-full min-w-0")} />
                      <button type="button" aria-label={`Remove source ${i + 1}`} onClick={() => { setRows(rows.filter((x) => x.key !== r.key)); setTimeout(sync); }} className="rounded-md p-2 text-muted hover:bg-white hover:text-red-700"><X className="size-5" /></button>
                    </div>
                  ))}
                </div>
                {rows.length < 12 && (
                  <button type="button" onClick={() => setRows([...rows, { ...none, url: "", key: Math.max(-1, ...rows.map((x) => x.key)) + 1 }])} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700"><Plus className="size-4" /> Add a source</button>
                )}
              </fieldset>
              <div className="grid gap-3 md:grid-cols-2">
                <BodyEditor name="bodyTe" label="Full explanation (Telugu)" defaultValue={f.body.te} />
                <BodyEditor name="bodyEn" label="Full explanation (English)" defaultValue={f.body.en} />
              </div>
              {fact?.publishedAt && pair("Correction", "correction", { rows: 2, max: 600, hint: "Made a mistake? Fix it above and say here what changed. It shows at the top of the page." })}
              <label className="block text-sm font-semibold">Date<input type="date" name="date" required defaultValue={f.date} className={cx(input, "mt-1 block font-normal")} /></label>
              <div className="space-y-3 rounded-md border border-dashed border-line p-4">
                <p className="text-sm font-semibold">For the team only. This never goes on the website.</p>
                <label className="block text-[13px] text-muted">Link to the post or video with the claim<input name="claimUrl" defaultValue={f.claimUrl} placeholder="https://…" className={cx(input, "mt-1 block w-full")} /></label>
                <label className="block text-[13px] text-muted">Notes: who checked, what you asked, what is still open<textarea name="notes" rows={3} defaultValue={f.notes} className={cx(input, "mt-1 block w-full")} /></label>
              </div>
              {error && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}
              {!locked && (
                // The first button is the one the Enter key presses, so it never publishes by surprise.
                <div className="flex flex-wrap items-center gap-3">
                  {live ? (
                    <>
                      <button value="published" disabled={busy} className={cx(btn, primary)}>{busy ? "Saving…" : "Save changes"}</button>
                      <button value="draft" disabled={busy} className={cx(btn, secondary)}>Take off the website</button>
                      {two.map((l) => <a key={l} href={`/${l}/fact-check/${fact.refNo}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-teal-700">View in {l === "te" ? "Telugu" : "English"} ↗</a>)}
                    </>
                  ) : (
                    <>
                      <button value="draft" disabled={busy} className={cx(btn, secondary)}>{busy ? "Saving…" : fact?.status === "ready" && canApprove ? "Send back as draft" : "Save draft"}</button>
                      {canApprove
                        ? <button value="published" disabled={busy} className={cx(btn, primary)}>{fact?.status === "ready" ? "Approve and publish" : "Publish on website"}</button>
                        : <button value="ready" disabled={busy} className={cx(btn, primary)}>{fact?.status === "ready" ? "Save, still waiting for approval" : "Send for approval"}</button>}
                    </>
                  )}
                </div>
              )}
            </fieldset>
          </form>
          {fact && (canApprove || !fact.publishedAt) && (
            <form
              action={deleteFactCheck}
              onSubmit={(e) => {
                if (!window.confirm(`Delete ${fact.refNo}? It cannot be brought back.`)) e.preventDefault();
              }}
              className="mt-6 border-t border-line pt-6"
            >
              <input type="hidden" name="id" value={fact.id} />
              <button className={cx(btn, "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100")}>Delete</button>
            </form>
          )}
        </Card>
        <Pictures f={f} refNo={fact?.refNo ?? "FC-00000"} final={live && same(f)} live={live} read={read} same={same} letterhead={letterhead} />
      </div>
    </div>
  );
}

/** The live picture and the downloads. Until the saved text is published, pictures carry a DRAFT mark. */
function Pictures({ f, refNo, final, live, read, same, letterhead }: { f: FactFields; refNo: string; final: boolean; live: boolean; read: () => FactFields; same: (f: FactFields) => boolean; letterhead: Parameters<typeof downloadRelease>[2] }) {
  const [lang, setLang] = useState<Lang>("te");
  const [shape, setShape] = useState<CardShape>("post");
  const [picture, setPicture] = useState<HTMLImageElement | null>(null);
  const [shown, setShown] = useState<{ url: string; cut: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const card = useMemo(() => cardOf(f, refNo, lang, picture), [f, refNo, lang, picture]);

  useEffect(() => {
    let stale = false;
    // Waits for a pause in the typing before drawing again.
    const timer = setTimeout(async () => {
      const r = await drawFactCard(card, lang, shape, !final);
      if (!stale) setShown({ url: r.canvas.toDataURL("image/jpeg", 0.85), cut: r.cut });
    }, 200);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [card, lang, shape, final]);

  const choosePicture = (file?: File) => {
    setNote("");
    if (!file) return setPicture(null);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setPicture(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setNote("That file could not be opened as a picture. Use a JPG or PNG screenshot.");
    };
    img.src = url;
  };

  const run = async (key: string, work: () => Promise<unknown>) => {
    setBusy(key);
    setNote("");
    try {
      await work();
    } catch {
      setNote("The file could not be made. Please try again.");
    } finally {
      setBusy("");
    }
  };
  const savePicture = (l: Lang) =>
    run(`card:${l}`, async () => {
      const now = read();
      const { canvas } = await drawFactCard(cardOf(now, refNo, l, picture), l, shape, !(live && same(now)));
      download(await toBlob(canvas), `${refNo}-${l === "te" ? "telugu" : "english"}-${shape === "post" ? "upright" : "wide"}.png`);
    });
  const saveRelease = (l: Lang, format: Format) => run(`a4:${l}:${format}`, () => downloadRelease(read(), refNo, letterhead, l, format));

  const tab = (on: boolean) => cx("min-h-9 flex-1 rounded-md px-3 text-[13px] font-medium", on ? "bg-teal-800 text-white" : "text-ink hover:bg-teal-50");
  return (
    <div className="space-y-5 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
      <Card title="Picture to share">
        <div className="space-y-2">
          <div role="group" aria-label="Language of the preview" className="flex gap-1 rounded-lg border border-line p-1">
            {two.map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={tab(lang === l)}>{langNames[l]}</button>)}
          </div>
          <div role="group" aria-label="Shape" className="flex gap-1 rounded-lg border border-line p-1">
            {(Object.keys(shapes) as CardShape[]).map((s) => <button key={s} type="button" aria-pressed={shape === s} onClick={() => setShape(s)} className={tab(shape === s)}>{shapes[s]}</button>)}
          </div>
        </div>
        <div className={cx("mt-4 grid place-items-center overflow-hidden rounded-md bg-surface", shape === "post" ? "aspect-[4/5]" : "aspect-video")}>
          {shown ? <img src={shown.url} alt="Preview of the picture" className="block h-full w-full object-contain" /> : <span className="text-sm text-muted">Drawing…</span>}
        </div>
        {shown?.cut && <p role="status" className="mt-3 rounded-md bg-gold-50 px-3 py-2 text-[13px]">Some text is too long for this picture and ends in “…”. Make it shorter; put the rest in the full explanation.</p>}
        {f.kind !== "info" && (
          <div className="mt-4">
            <label className="block text-sm font-semibold">Your own clipping, photo or screenshot (optional)
              <input type="file" accept="image/*" onChange={(e) => choosePicture(e.target.files?.[0])} className="mt-1 block w-full text-[13px] font-normal text-muted file:mr-3 file:rounded-md file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:font-medium file:text-teal-800" />
            </label>
            <p className="mt-1 text-[13px] text-muted">It takes the place of the drawn one, with the result across it. For a video, use a screenshot. It stays on this computer and is not saved, so hide names and phone numbers first.</p>
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          {two.map((l) => <button key={l} type="button" disabled={!!busy} onClick={() => savePicture(l)} className={cx(btn, primary)}><ImageDown className="size-4" /> {busy === `card:${l}` ? "Making…" : langNames[l]}</button>)}
        </div>
        {!final && <p className="mt-3 text-[13px] text-muted">{live ? "You have changes that are not saved." : "Not published yet."} Pictures carry a DRAFT mark until the saved text is on the website.</p>}
      </Card>
      <Card title="Press release (A4)">
        <p className="text-sm text-muted">On the Fact Check Wing letterhead, with the full explanation and every source.</p>
        <div className="mt-3 space-y-2">
          {two.map((l) => (
            <div key={l} className="flex items-center gap-2">
              <span className="w-20 text-sm font-semibold">{langNames[l]}</span>
              {formats.map((x) => <button key={x} type="button" disabled={!!busy || !final} onClick={() => saveRelease(l, x)} className={cx(btn, secondary, "flex-1")}><FileDown className="size-4" /> {busy === `a4:${l}:${x}` ? "Making…" : formatNames[x]}</button>)}
            </div>
          ))}
        </div>
        {!final && <p className="mt-3 text-[13px] text-muted">Opens once the saved text is on the website.</p>}
      </Card>
      {note && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{note}</p>}
    </div>
  );
}
