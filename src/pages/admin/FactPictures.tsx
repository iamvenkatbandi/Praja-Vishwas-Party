import { useEffect, useMemo, useRef, useState } from "react";
import { FileDown, Film, ImageDown, Upload } from "lucide-react";
import type { Media } from "@/content/factcheck";
import type { FactFields } from "@/lib/types";
import { download, toBlob } from "./docs/canvas";
import { formatNames, formats, type Format } from "./docs/download";
import { drawFactCard, type CardShape, type FactCard } from "./docs/factCard";
import { downloadRelease } from "./docs/factRelease";
import { langNames, type Lang } from "./docs/letter-lang";
import { LONGEST, asAudio, forPerson, openOriginal, originalPicture, originalVideo, type Original } from "./docs/original";
import { Card, btn, cx, input, primary, secondary } from "./ui";

const two = ["te", "en"] as const;
const shapes: Record<CardShape, string> = { post: "Upright post", story: "Status, Reel", wide: "Wide" };
const sizeNames: Record<CardShape, string> = { post: "upright", story: "status", wide: "wide" };
/** What can be uploaded for each kind of item. */
const accepts: Record<Media, Original["kind"][]> = {
  news: ["image"],
  message: ["image", "video"],
  video: ["video", "image"],
  audio: ["audio", "video"],
  press: ["video", "image", "audio"],
  photo: ["image"],
};
const fileTypes: Record<Original["kind"], string> = { image: "image/*", video: "video/*,.mp4,.mov,.webm,.mkv", audio: "audio/*,.mp3,.m4a,.aac,.opus,.ogg,.wav" };
const uploadLabel: Record<Media, string> = {
  news: "Upload the newspaper clipping",
  message: "Upload the screenshot of the message",
  video: "Upload the original video",
  audio: "Upload the original audio",
  press: "Upload the press meet video, photo or audio",
  photo: "Upload the original photo",
};
const kindName: Record<Original["kind"], string> = { image: "a picture", video: "a video", audio: "an audio file" };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** Seconds from "1:05" or "65"; NaN when it is not a time. */
const seconds = (text: string) => (/^\d+(:[0-5]?\d)?$/.test(text.trim()) ? text.trim().split(":").reduce((n, x) => n * 60 + Number(x), 0) : NaN);

function cardOf(f: FactFields, refNo: string, lang: Lang): FactCard {
  const pick = (b: { te: string; en: string }) => b[lang] || b[lang === "te" ? "en" : "te"];
  return {
    kind: f.kind, media: f.media, verdict: f.verdict, refNo, date: f.date,
    title: pick(f.title), claim: pick(f.claim), truth: pick(f.truth), seenOn: pick(f.seenOn),
    points: pick(f.points).split("\n"),
    sources: f.sources.map(pick),
  };
}

/**
 * The preview and the downloads. Once the original is uploaded it becomes the main thing in the picture; a video or audio
 * comes out as a video that plays it. Until the saved text is published, everything carries a DRAFT mark.
 */
export default function FactPictures({ f, refNo, final, live, read, same, letterhead }: { f: FactFields; refNo: string; final: boolean; live: boolean; read: () => FactFields; same: (f: FactFields) => boolean; letterhead: Parameters<typeof downloadRelease>[2] }) {
  const [lang, setLang] = useState<Lang>("te");
  const [chosen, setChosen] = useState<CardShape>("post");
  const [file, setFile] = useState<Original | null>(null);
  const [range, setRange] = useState({ from: "", to: "" });
  const [shown, setShown] = useState<{ url: string; cut: boolean } | null>(null);
  const [made, setMade] = useState<{ url: string; name: string } | null>(null);
  const [part, setPart] = useState(0);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const stop = useRef<AbortController | null>(null);
  const card = useMemo(() => cardOf(f, refNo, lang), [f, refNo, lang]);

  // The file stays chosen while another kind is tried, but is used only where it fits.
  const fits = !!file && f.kind !== "info" && accepts[f.media].includes(file.kind);
  const original = useMemo(() => (fits && file ? (f.media === "audio" ? asAudio(file) : file) : null), [fits, file, f.media]);
  const plays = original && original.kind !== "image" ? original : null;
  const shape = !original && chosen === "story" ? "post" : chosen;
  const from = plays ? seconds(range.from) : 0;
  const to = plays ? Math.min(seconds(range.to), plays.seconds) : 0;
  const badRange = !plays ? ""
    : Number.isNaN(from) || Number.isNaN(to) ? "Write the times like 0:15."
    : to - from < 0.5 ? "The end must be after the start."
    : to - from > LONGEST ? `Choose at most ${LONGEST / 60} minutes: the part with the claim.`
    : "";

  useEffect(() => {
    if (badRange) return;
    let stale = false;
    // Waits for a pause in the typing before drawing again.
    const timer = setTimeout(async () => {
      try {
        const r = original ? await originalPicture(card, lang, shape, original, { from, to }, !final) : await drawFactCard(card, lang, shape === "wide" ? "wide" : "post", !final);
        if (!stale) setShown({ url: r.canvas.toDataURL("image/jpeg", 0.85), cut: r.cut });
      } catch (e) {
        if (!stale) setNote(forPerson(e) ?? "The preview could not be drawn. Please try the file again.");
      }
    }, 200);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [card, lang, shape, final, original, from, to, badRange]);

  useEffect(() => () => {
    if (made) URL.revokeObjectURL(made.url);
  }, [made]);
  useEffect(() => () => stop.current?.abort(), []);

  const run = async (key: string, work: () => Promise<unknown>) => {
    setBusy(key);
    setNote("");
    try {
      await work();
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setNote(forPerson(e) ?? "The file could not be made. Please try again.");
    } finally {
      setBusy("");
    }
  };
  const choose = (picked?: File) => {
    if (!picked) return;
    void run("open", async () => {
      const o = await openOriginal(picked);
      if (!accepts[f.media].includes(o.kind)) throw Object.assign(new Error(`This is ${kindName[o.kind]}. Choose the matching kind under “What did you check?” first.`), { forPerson: true });
      setMade(null);
      if (o.kind !== "image") setRange({ from: "0:00", to: clock(Math.min(Math.ceil(o.seconds), LONGEST)) });
      setFile(o);
    });
  };
  const nameOf = (l: Lang, end: string) => `${refNo}-${l === "te" ? "telugu" : "english"}-${sizeNames[shape]}.${end}`;
  const savePicture = (l: Lang) =>
    run(`card:${l}`, async () => {
      const now = read();
      const [c, draft] = [cardOf(now, refNo, l), !(live && same(now))];
      const { canvas } = original ? await originalPicture(c, l, shape, original, { from, to }, draft) : await drawFactCard(c, l, shape === "wide" ? "wide" : "post", draft);
      download(await toBlob(canvas), nameOf(l, "png"));
    });
  const saveVideo = (l: Lang) =>
    run(`video:${l}`, async () => {
      if (!plays) return;
      const now = read();
      setPart(0);
      stop.current = new AbortController();
      const blob = await originalVideo({ card: cardOf(now, refNo, l), lang: l, shape, draft: !(live && same(now)), original: plays, from, to, onProgress: setPart, signal: stop.current.signal });
      const name = nameOf(l, "mp4");
      setMade({ url: URL.createObjectURL(blob), name });
      download(blob, name);
    });
  const saveRelease = (l: Lang, format: Format) => run(`a4:${l}:${format}`, () => downloadRelease(read(), refNo, letterhead, l, format));

  const tab = (on: boolean) => cx("min-h-9 flex-1 rounded-md px-2 text-[13px] font-medium", on ? "bg-teal-800 text-white" : "text-ink hover:bg-teal-50");
  const making = busy.startsWith("video:");
  return (
    <div className="space-y-5 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
      <Card title={plays ? "Picture and video to share" : "Picture to share"}>
        {f.kind !== "info" && (
          <div className="mb-4">
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!busy) choose(e.dataTransfer.files[0]);
              }}
              className="relative flex cursor-pointer items-center gap-3 rounded-md border-2 border-dashed border-teal-700/40 bg-teal-50 px-4 py-3 focus-within:ring-2 focus-within:ring-teal-600/40 hover:border-teal-700"
            >
              <Upload className="size-5 shrink-0 text-teal-700" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-teal-900">{busy === "open" ? "Opening…" : original ? "Change the original" : uploadLabel[f.media]}</span>
                <span className="block truncate text-[13px] text-muted">{original ? original.name : "Choose a file or drop it here"}</span>
              </span>
              <input
                type="file"
                accept={accepts[f.media].map((k) => fileTypes[k]).join(",")}
                disabled={!!busy}
                onChange={(e) => {
                  choose(e.target.files?.[0]);
                  e.target.value = "";
                }}
                className="sr-only"
              />
            </label>
            {original && <button type="button" disabled={!!busy} onClick={() => { setFile(null); setMade(null); }} className="mt-2 text-[13px] font-semibold text-teal-700">Remove the original</button>}
            {plays && (
              <div className="mt-3">
                <div className="flex items-end gap-3">
                  {(["from", "to"] as const).map((k) => (
                    <label key={k} className="flex-1 text-[13px] text-muted">{k === "from" ? "Start" : "End"}
                      <input value={range[k]} disabled={making} onChange={(e) => { setNote(""); setRange({ ...range, [k]: e.target.value }); }} inputMode="numeric" className={cx(input, "mt-1 block w-full")} />
                    </label>
                  ))}
                  <span className="pb-2.5 text-[13px] text-muted">of {clock(plays.seconds)}</span>
                </div>
                {badRange && <p role="alert" className="mt-2 text-[13px] font-semibold text-red-700">{badRange}</p>}
              </div>
            )}
            <p className="mt-2 text-[13px] text-muted">The original stays on this computer and is not saved here. Hide phone numbers and private names before you upload it.</p>
          </div>
        )}
        <div className="space-y-2">
          <div role="group" aria-label="Language of the preview" className="flex gap-1 rounded-lg border border-line p-1">
            {two.map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={tab(lang === l)}>{langNames[l]}</button>)}
          </div>
          <div role="group" aria-label="Shape" className="flex gap-1 rounded-lg border border-line p-1">
            {(Object.keys(shapes) as CardShape[]).filter((s) => original || s !== "story").map((s) => <button key={s} type="button" aria-pressed={shape === s} disabled={making} onClick={() => setChosen(s)} className={tab(shape === s)}>{shapes[s]}</button>)}
          </div>
        </div>
        <div className={cx("mt-4 grid place-items-center overflow-hidden rounded-md bg-surface", { post: "aspect-[4/5]", story: "mx-auto aspect-[9/16] max-h-[560px]", wide: "aspect-video" }[shape])}>
          {shown ? <img src={shown.url} alt="Preview of the picture" className="block h-full w-full object-contain" /> : <span className="text-sm text-muted">Drawing…</span>}
        </div>
        {shown?.cut && <p role="status" className="mt-3 rounded-md bg-gold-50 px-3 py-2 text-[13px]">Some text is too long for this picture and ends in “…”. Make it shorter; put the rest in the full explanation.</p>}
        {plays && (
          <div className="mt-4">
            <p className="text-sm font-semibold">Video that plays the original (MP4)</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {two.map((l) => <button key={l} type="button" disabled={!!busy || !!badRange} onClick={() => saveVideo(l)} className={cx(btn, primary)}><Film className="size-4" /> {busy === `video:${l}` ? `${Math.round(part * 100)}%` : langNames[l]}</button>)}
            </div>
            {making && (
              <div className="mt-2 flex items-center gap-3">
                <progress value={part} aria-label="Making the video" className="h-2 flex-1 accent-teal-700" />
                <button type="button" onClick={() => stop.current?.abort()} className="text-[13px] font-semibold text-teal-700">Cancel</button>
              </div>
            )}
            {making && <p className="mt-1 text-[13px] text-muted">Keep this page open until it is done.</p>}
            {made && !making && <video key={made.url} src={made.url} controls playsInline aria-label={made.name} className="mt-3 max-h-96 w-full rounded-md bg-black" />}
          </div>
        )}
        <div className="mt-4">
          {plays && <p className="text-sm font-semibold">Picture (PNG)</p>}
          <div className={cx("grid grid-cols-2 gap-2", plays && "mt-2")}>
            {two.map((l) => <button key={l} type="button" disabled={!!busy || !!badRange} onClick={() => savePicture(l)} className={cx(btn, plays ? secondary : primary)}><ImageDown className="size-4" /> {busy === `card:${l}` ? "Making…" : langNames[l]}</button>)}
          </div>
        </div>
        {!final && <p className="mt-3 text-[13px] text-muted">{live ? "You have changes that are not saved." : "Not published yet."} Pictures and videos carry a DRAFT mark until the saved text is on the website.</p>}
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
