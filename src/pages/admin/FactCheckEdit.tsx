import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { Plus, X } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { deleteFactCheck, saveFactCheck } from "@/actions";
import { factText, mediaKeys, releaseKinds, verdictColors, verdictKeys, type Media, type ProofKind, type ReleaseKind, type Verdict } from "@/content/factcheck";
import { useView } from "@/lib/api";
import type { FactFields, FactSource, FactStatus } from "@/lib/types";
import BodyEditor from "./BodyEditor";
import FactPictures, { type ProofFile } from "./FactPictures";
import FactUpload, { ProofsUpload } from "./FactUpload";
import { accepts, openUpload, pieceOf, proofKindsOf, type Upload } from "./docs/upload";
import { Card, PageHead, btn, cx, input, primary, secondary } from "./ui";

const t = factText.en;
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const two = ["te", "en"] as const;

const none = { te: "", en: "" };
const noSource: FactSource = { ...none, url: "", shows: none };
const MOST_ROWS = 12;
const filled = (s: FactSource) => !!(s.te || s.en || s.url || s.shows.te || s.shows.en);
const uploadLabel: Record<Media, string> = {
  news: "Upload the newspaper clipping",
  message: "Upload the screenshot of the message",
  video: "Upload the video",
  audio: "Upload the audio",
  press: "Upload the press meet video",
  photo: "Upload the photo",
};
/** The same text for the same values, in whatever order the database gives the parts back. */
const inOrder = (x: unknown) => JSON.stringify(x, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const blank = (kind: ReleaseKind): FactFields => ({ kind, media: "message", verdict: "false", title: none, claim: none, truth: none, points: none, body: none, seenOn: none, sources: [], date: today(), correction: none, claimUrl: "", notes: "" });

/** The form as typed. Boxes hidden for this kind of release keep their text. */
function readForm(form: HTMLFormElement, before: FactFields): FactFields {
  const fd = new FormData(form);
  const v = (n: string) => String(fd.get(n) ?? "").replace(/\r\n/g, "\n").trim();
  const both = (n: "title" | "claim" | "truth" | "points" | "body" | "seenOn" | "correction") => (fd.has(`${n}Te`) ? { te: v(`${n}Te`), en: v(`${n}En`) } : before[n]);
  const all = (n: string) => fd.getAll(n).map((x) => String(x).trim());
  const [te, en, url, showsTe, showsEn] = ["sourceTe", "sourceEn", "sourceUrl", "sourceShowsTe", "sourceShowsEn"].map(all);
  return {
    kind: v("kind") === "info" ? "info" : fd.has("warn") ? "counter" : "result",
    media: !fd.has("media") ? before.media : v("media") === "video" && v("shows") === "press" ? "press" : (v("media") as Media),
    verdict: fd.has("verdict") ? (v("verdict") as Verdict) : before.verdict,
    title: both("title"), claim: both("claim"), truth: both("truth"), points: both("points"), body: both("body"), seenOn: both("seenOn"), correction: both("correction"),
    // Empty rows stay for now, so that each uploaded proof keeps its place.
    sources: te.map((x, i) => ({ te: x, en: en[i], url: url[i], shows: { te: showsTe[i], en: showsEn[i] } })),
    date: v("date"),
    claimUrl: v("claimUrl"),
    notes: v("notes"),
  };
}

/** The files of the release saved last. They are never sent to the server, and saving opens the page afresh. */
let kept: { id: string; fake: Upload | null; proofs: (Upload | null)[] } | null = null;

export default function FactCheckEdit() {
  const { id } = useParams();
  const data = useView("admin.fact", { id });
  // A new release, or one changed by saving, starts the form afresh with what is stored.
  return <Editor key={`${id}:${data.fact?.updatedAt ?? ""}`} {...data} />;
}

/** One numbered part of the form. */
function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <Card title={<span className="flex items-center gap-2.5"><span className="grid size-6 place-items-center rounded-full bg-teal-800 font-sans text-xs font-semibold text-white">{n}</span>{title}</span>} bodyClassName="flex flex-col gap-5">
      {hint && <p className="text-[13px] text-muted">{hint}</p>}
      {children}
    </Card>
  );
}

function Editor({ fact, canApprove, letterhead }: ReturnType<typeof useView<"admin.fact">>) {
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const wanted = sp.get("kind") as ReleaseKind;
  const [start] = useState<FactFields>(() => fact ?? blank(releaseKinds.includes(wanted) ? wanted : "result"));
  const [f, setF] = useState(start);
  const [files] = useState(() => (fact && kept?.id === fact.id ? kept : null));
  const [fake, setFake] = useState(files?.fake ?? null);
  const [rows, setRows] = useState(() => (start.sources.length ? start.sources : [noSource]).map((s, i) => ({ ...s, key: i, file: files?.proofs[i] ?? null })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const form = useRef<HTMLFormElement>(null);

  const live = fact?.status === "published";
  const locked = live && !canApprove;
  // A locked form gives no values, and nothing in it can have changed.
  const read = () => (form.current && !locked ? readForm(form.current, f) : f);
  const sync = () => {
    setError("");
    setF(read());
  };
  const same = (x: FactFields) => {
    const now = { ...x, sources: x.sources.filter(filled) };
    return !!fact && (Object.keys(now) as (keyof FactFields)[]).every((k) => inOrder(now[k]) === inOrder(fact[k]));
  };

  // The file stays chosen while another kind is tried, but is used only where it fits.
  const fakePiece = useMemo(() => {
    const p = fake && f.kind !== "info" && accepts[f.media].includes(fake.original.kind) ? pieceOf(fake, f.media) : null;
    return typeof p === "string" ? null : p;
  }, [fake, f.kind, f.media]);
  const proofFiles = useMemo(
    () => rows.flatMap((r, source): ProofFile[] => {
      const p = r.file && pieceOf(r.file, r.file.kind);
      return r.file && p && typeof p !== "string" ? [{ ...p, source, media: r.file.kind }] : [];
    }),
    [rows],
  );

  const [opening, setOpening] = useState(false);
  const [fileError, setFileError] = useState("");
  /** Puts each file in a proof of its own: first in the empty ones, then in new ones. */
  const addProofs = async (files: File[]) => {
    if (!files.length) return;
    setOpening(true);
    const opened = await Promise.all(files.map(async (x) => ({ name: x.name, result: await openUpload(x) })));
    setOpening(false);
    const problems = opened.flatMap(({ name, result }) => (typeof result === "string" ? [`${name}: ${result}`] : []));
    const good = opened.flatMap(({ result }) => (typeof result === "string" ? [] : [result]));
    const written = read().sources;
    setRows((all) => {
      const left = [...good];
      const next = all.map((r, i) => (left.length && !r.file && !(written[i] && filled(written[i])) ? { ...r, file: left.shift()! } : r));
      let key = Math.max(-1, ...all.map((x) => x.key));
      while (left.length && next.length < MOST_ROWS) next.push({ ...noSource, key: ++key, file: left.shift()! });
      return next;
    });
    const free = rows.filter((r, i) => !r.file && !(written[i] && filled(written[i]))).length + MOST_ROWS - rows.length;
    if (good.length > free) problems.push(`A release holds ${MOST_ROWS} proofs, so the last ${good.length - free} did not fit.`);
    setFileError(problems.join("\n"));
    setTimeout(sync);
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const status = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value as FactStatus;
    const now = read();
    if (f.kind !== "info" && rows.some((r, i) => r.file && !now.sources[i].te && !now.sources[i].en)) return setError("Give every uploaded proof a name in step 4: where it is from.");
    setBusy(true);
    setError("");
    try {
      const r = await saveFactCheck(fact?.id ?? null, now, status);
      if (!r) return;
      if (r.ok) {
        kept = { id: r.id, fake, proofs: rows.filter((_, i) => filled(now.sources[i])).map((x) => x.file) };
        navigate(`/admin/fact-checks/${r.id}?saved=1`, { replace: true });
      }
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
        <div className="min-w-0">
          <form ref={form} onSubmit={submit} onInput={sync} className="space-y-5">
            <Step n={1} title={f.kind === "info" ? "What you are releasing" : "What you checked"}>
              <fieldset disabled={locked} className="min-w-0">
                <legend className="text-sm font-semibold">Kind of release</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(["result", "info"] as const).map((k) => (
                    <label key={k} className={cx("cursor-pointer rounded-md border px-4 py-2 text-sm font-medium focus-within:ring-2 focus-within:ring-teal-600/40", (f.kind === "info") === (k === "info") ? "border-teal-800 bg-teal-800 text-white" : "border-line hover:bg-teal-50")}>
                      <input type="radio" name="kind" value={k} defaultChecked={(start.kind === "info") === (k === "info")} className="sr-only" />
                      {t.kinds[k]}
                    </label>
                  ))}
                </div>
              </fieldset>
              {f.kind !== "info" && (
                <>
                  <fieldset disabled={locked} className="min-w-0">
                    <legend className="text-sm font-semibold">What did you check?</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {mediaKeys.filter((k) => k !== "press").map((k) => (
                        <label key={k} className={cx("cursor-pointer rounded-md border px-3.5 py-2 text-sm font-medium focus-within:ring-2 focus-within:ring-teal-600/40", (f.media === "press" ? "video" : f.media) === k ? "border-teal-800 bg-teal-50 text-teal-900" : "border-line hover:bg-teal-50/50")}>
                          <input type="radio" name="media" value={k} defaultChecked={(start.media === "press" ? "video" : start.media) === k} className="sr-only" />
                          {k === "video" ? "Video" : t.media[k]}
                        </label>
                      ))}
                    </div>
                    {(f.media === "video" || f.media === "press") && (
                      <fieldset className="mt-4 min-w-0">
                        <legend className="text-sm font-semibold">Name shown on the video</legend>
                        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
                          {(["video", "press"] as const).map((k) => (
                            <label key={k} className="flex cursor-pointer items-center gap-2 text-sm">
                              <input type="radio" name="shows" value={k} defaultChecked={f.media === k} className="accent-teal-800" />
                              {t.media[k]} · {factText.te.media[k]}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    )}
                  </fieldset>
                  <div>
                    <FactUpload label={uploadLabel[f.media]} media={f.media} kind={f.media} value={fake} onChange={setFake} />
                    {fake && !accepts[f.media].includes(fake.original.kind) && <p role="status" className="mt-2 text-[13px] font-semibold text-red-700">This file does not suit “{t.media[f.media]}”, so it is not on the picture. Choose another file.</p>}
                    <p className="mt-2 text-[13px] text-muted">Files stay on this computer and are not saved here, so keep them for when you come back. Hide phone numbers and private names first.</p>
                  </div>
                </>
              )}
            </Step>
            {f.kind !== "info" && (
              <Step n={2} title="The claim and the result">
                <fieldset disabled={locked} className="min-w-0 space-y-5">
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
                  {f.verdict !== "true" && (
                    <label className="flex cursor-pointer gap-3 text-sm">
                      <input type="checkbox" name="warn" defaultChecked={start.kind === "counter"} className="mt-1 accent-teal-800" />
                      <span><span className="font-semibold">Warn people not to forward it</span><span className="block text-[13px] text-muted">For false news that is spreading fast. The picture gets the heading “{t.card.counter}” ({factText.te.card.counter}).</span></span>
                    </label>
                  )}
                </fieldset>
              </Step>
            )}
            <Step n={f.kind === "info" ? 2 : 3} title={f.kind === "info" ? "The facts" : "The truth"}>
              <fieldset disabled={locked} className="min-w-0 space-y-5">
                {f.kind !== "info" && pair("What is true", "truth", { rows: 3, max: 800, hint: "One or two short sentences. This goes on the picture." })}
                {pair("Headline", "title", { max: 200, hint: f.kind === "info" ? "This goes on the picture and the website." : "For the website and the press release. Say the truth in it, so that people who read nothing else still get it." })}
                {f.kind === "info" && pair("The facts", "points", { rows: 5, max: 1200, hint: "One fact on each line. The picture shows the first four." })}
              </fieldset>
            </Step>
            <Step n={f.kind === "info" ? 3 : 4} title="Proof and sources" hint={`At least one is needed. Use the original order, record or full video, not another post.${f.kind === "info" ? "" : " Up to four proofs with a file can go on the picture beside the false item."}`}>
              {f.kind !== "info" && !locked && (
                <div>
                  <ProofsUpload busy={opening} onFiles={(x) => void addProofs(x)} />
                  {fileError && <p role="alert" className="mt-2 whitespace-pre-line text-[13px] font-semibold text-red-700">{fileError}</p>}
                </div>
              )}
              {rows.map((r, i) => {
                const field = (name: string, label: string, value: string, max: number, placeholder?: string, lang?: string) => (
                  <label className="block min-w-0 text-[13px] text-muted">{label}
                    <input name={name} defaultValue={value} aria-label={`Proof ${i + 1}, ${label}`} placeholder={placeholder} maxLength={max} lang={lang} className={cx(input, "mt-0.5 block w-full")} />
                  </label>
                );
                return (
                  <section key={r.key} aria-label={`Proof ${i + 1}`} className="space-y-3 rounded-lg border border-line bg-surface p-4">
                    <div className="flex min-h-9 items-center gap-3">
                      <h3 className="flex-1 text-sm font-semibold">Proof {i + 1}</h3>
                      {r.file && f.kind !== "info" && (
                        <label className="flex items-center gap-2 text-[13px] text-muted"><span className="sr-only sm:not-sr-only">Shown on the picture as</span>
                          <select value={r.file.kind} onInput={(e) => e.stopPropagation() /* else the form draws again and puts the old choice back before onChange */} onChange={(e) => setRows(rows.map((x) => (x.key === r.key && x.file ? { ...x, file: { ...x.file, kind: e.target.value as ProofKind } } : x)))} className={cx(input, "min-h-9 py-1")}>
                            {proofKindsOf[r.file.original.kind].map((k) => <option key={k} value={k}>{t.media[k]}</option>)}
                          </select>
                        </label>
                      )}
                      {!locked && <button type="button" aria-label={`Remove proof ${i + 1}`} onClick={() => { setRows(rows.filter((x) => x.key !== r.key)); setTimeout(sync); }} className="rounded-md p-2 text-muted hover:bg-white hover:text-red-700"><X className="size-5" /></button>}
                    </div>
                    {f.kind !== "info" && <FactUpload label="Upload the clipping, photo, document, video or audio" kind={r.file?.kind ?? "document"} value={r.file} onChange={(file) => setRows((all) => all.map((x) => (x.key === r.key ? { ...x, file } : x)))} onMore={locked ? undefined : (x) => void addProofs(x)} />}
                    <fieldset disabled={locked} className="grid min-w-0 gap-3 md:grid-cols-2">
                      {field("sourceTe", "Where it is from (Telugu)", r.te, 200, "ఉదా. జిల్లా కలెక్టర్ ప్రకటన", "te")}
                      {field("sourceEn", "Where it is from (English)", r.en, 200, "e.g. District Collector’s statement", "en")}
                      {field("sourceShowsTe", "What it shows (Telugu)", r.shows.te, 300, undefined, "te")}
                      {field("sourceShowsEn", "What it shows (English)", r.shows.en, 300, undefined, "en")}
                      <div className="md:col-span-2">{field("sourceUrl", "Web address, if it has one", r.url, 1000, "https://…")}</div>
                    </fieldset>
                  </section>
                );
              })}
              {rows.length < MOST_ROWS && !locked && (
                <button type="button" onClick={() => { setRows([...rows, { ...noSource, key: Math.max(-1, ...rows.map((x) => x.key)) + 1, file: null }]); setTimeout(sync); }} className={cx(btn, secondary, "self-start")}><Plus className="size-4" /> Add another proof</button>
              )}
            </Step>
            <Step n={f.kind === "info" ? 4 : 5} title="Full explanation" hint="For the website and the press release. It does not go on the picture.">
              <fieldset disabled={locked} className="min-w-0 space-y-5">
                <div className="grid gap-3 md:grid-cols-2">
                  <BodyEditor name="bodyTe" label="Telugu" defaultValue={f.body.te} rows={8} />
                  <BodyEditor name="bodyEn" label="English" defaultValue={f.body.en} rows={8} />
                </div>
                {fact?.publishedAt && pair("Correction", "correction", { rows: 2, max: 600, hint: "Made a mistake? Fix it above and say here what changed. It shows at the top of the page." })}
                <label className="block text-sm font-semibold">Date<input type="date" name="date" required defaultValue={f.date} className={cx(input, "mt-1 block font-normal")} /></label>
              </fieldset>
            </Step>
            <Card title="For the team only">
              <fieldset disabled={locked} className="min-w-0 space-y-3">
                <p className="text-[13px] text-muted">This never goes on the website.</p>
                <label className="block text-[13px] text-muted">Link to the post or video with the claim<input name="claimUrl" defaultValue={f.claimUrl} placeholder="https://…" className={cx(input, "mt-1 block w-full")} /></label>
                <label className="block text-[13px] text-muted">Notes: who checked, what you asked, what is still open<textarea name="notes" rows={3} defaultValue={f.notes} className={cx(input, "mt-1 block w-full")} /></label>
              </fieldset>
            </Card>
            {!locked && (
              // Always in sight. The first button is the one the Enter key presses, so it never publishes by surprise.
              <div className="sticky bottom-0 z-20 -mx-1 rounded-t-lg border border-line bg-white px-4 py-3 shadow-[0_-6px_18px_rgba(0,0,0,.08)]">
                {error && <p role="alert" className="mb-3 rounded-md bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800">{error}</p>}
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
              </div>
            )}
          </form>
          {fact && (canApprove || !fact.publishedAt) && (
            <form
              action={deleteFactCheck}
              onSubmit={(e) => {
                if (!window.confirm(`Delete ${fact.refNo}? It cannot be brought back.`)) e.preventDefault();
              }}
              className="mt-5"
            >
              <input type="hidden" name="id" value={fact.id} />
              <button className={cx(btn, "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100")}>Delete this release</button>
            </form>
          )}
        </div>
        <FactPictures f={f} refNo={fact?.refNo ?? ""} final={live && same(f)} live={live} canApprove={canApprove} read={read} same={same} letterhead={letterhead} fake={fakePiece} proofs={proofFiles} />
      </div>
    </div>
  );
}
