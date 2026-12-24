import { useEffect, useRef, useState } from "react";
import { FileDown, Film, ImageDown, Maximize2 } from "lucide-react";
import { factText, type ProofKind } from "@/content/factcheck";
import type { FactFields } from "@/lib/types";
import { download, toBlob } from "./docs/canvas";
import { formatNames, formats, type Format } from "./docs/download";
import { drawFactCard, type CardShape, type FactCard } from "./docs/factCard";
import { downloadRelease } from "./docs/factRelease";
import { langNames, type Lang } from "./docs/letter-lang";
import { LONGEST, forPerson, originalPicture, originalVideo, playedIn, type Design, type Piece, type Release } from "./docs/original";
import { MOST } from "./docs/proofs";
import { Card, btn, cx, primary, secondary } from "./ui";

const two = ["te", "en"] as const;
const shapes: Record<CardShape, string> = { post: "Post", story: "Status, Reel", wide: "Wide" };
const sizeNames: Record<CardShape, string> = { post: "upright", story: "status", wide: "wide" };

/** `text` has no original in it. */
type Choice = "text" | Design;
const choices: Choice[] = ["text", "one", "halves", "board", "page"];
const names: Record<Choice, string> = { text: "Words only", one: "The item", halves: "Item and proof", board: "Proof board", page: "Page per proof" };
const needs: Record<Choice, string> = {
  text: "",
  one: "Upload the item in step 1 to use this.",
  halves: "Upload the item in step 1 and a proof in step 4 to use this.",
  board: "Upload the item in step 1 and at least two proofs in step 4 to use this.",
  page: "Upload the item in step 1 and a proof in step 4 to use this.",
};
/** Small drawings of the templates: x, y, width, height and colour of each part. */
const sketches: Record<Choice, [number, number, number, number, string][]> = {
  text: [[8, 8, 24, 3, "#fdbe16"], [8, 14, 24, 2, "#fff"], [8, 18, 24, 2, "#fff"], [8, 22, 16, 2, "#fff"], [8, 34, 24, 2, "#8fb8b8"], [8, 38, 18, 2, "#8fb8b8"]],
  one: [[7, 7, 26, 20, "#e2574c"], [7, 32, 26, 2, "#fff"], [7, 36, 26, 2, "#fff"], [7, 40, 16, 2, "#fff"]],
  halves: [[5, 6, 18, 15, "#e2574c"], [17, 25, 18, 14, "#3fbf82"], [5, 43, 30, 2, "#fff"]],
  board: [[5, 6, 18, 14, "#e2574c"], [5, 24, 9, 11, "#3fbf82"], [15.5, 24, 9, 11, "#3fbf82"], [26, 24, 9, 11, "#3fbf82"], [5, 40, 30, 2, "#fff"], [5, 44, 20, 2, "#fff"]],
  page: [[6, 6, 28, 21, "#3fbf82"], [6, 31, 28, 2, "#fff"], [6, 35, 20, 2, "#fff"], [6, 40, 9, 6, "#e2574c"]],
};

function cardOf(f: FactFields, refNo: string, lang: Lang): FactCard {
  const pick = (b: { te: string; en: string }) => b[lang] || b[lang === "te" ? "en" : "te"];
  return {
    kind: f.kind, media: f.media, verdict: f.verdict, refNo, date: f.date,
    title: pick(f.title), claim: pick(f.claim), truth: pick(f.truth), seenOn: pick(f.seenOn),
    points: pick(f.points).split("\n"),
    sources: f.sources.map(pick),
  };
}

/** An uploaded proof and the number of its source in the form. */
export interface ProofFile extends Piece { source: number; media: ProofKind }

function draw(r: Release | null, card: FactCard, lang: Lang, shape: CardShape, draft: boolean) {
  return r ? originalPicture(r) : drawFactCard(card, lang, shape, draft);
}

/**
 * The preview and the downloads. With files uploaded, the templates that show them open up, and a video or audio comes out
 * as a video that plays it. For someone who may not publish, everything carries a DRAFT mark until the saved text is on the
 * website, so that nothing goes out without approval.
 */
export default function FactPictures({ f, refNo, final, live, canApprove, read, same, letterhead, fake, proofs }: { f: FactFields; refNo: string; final: boolean; live: boolean; canApprove: boolean; read: () => FactFields; same: (f: FactFields) => boolean; letterhead: Parameters<typeof downloadRelease>[2]; fake: Piece | null; proofs: ProofFile[] }) {
  const [lang, setLang] = useState<Lang>("te");
  const [shape, setShape] = useState<CardShape>("post");
  const [wanted, setWanted] = useState<Choice | null>(null);
  const [wantedPage, setPage] = useState(0);
  const [shown, setShown] = useState<{ url: string; cut: boolean } | null>(null);
  const [made, setMade] = useState<{ url: string; name: string } | null>(null);
  const [part, setPart] = useState(0);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const stop = useRef<AbortController | null>(null);
  const large = useRef<HTMLDialogElement>(null);

  const usable = (c: Choice) => c === "text" || (!!fake && proofs.length >= { one: 0, halves: 1, board: 2, page: 1 }[c]);
  // Until a template is picked, the one that shows the most of what was uploaded.
  const choice: Choice = wanted && usable(wanted) ? wanted : (["board", "halves", "one"] as const).find(usable) ?? "text";
  const design = choice === "text" ? null : choice;
  const page = Math.min(wantedPage, Math.max(0, proofs.length - 1));

  const releaseOf = (now: FactFields, l: Lang, draft: boolean, at = page): Release | null => {
    if (!design || !fake) return null;
    const pick = (b?: { te: string; en: string }) => b?.[l] || b?.[l === "te" ? "en" : "te"] || "";
    return { card: cardOf(now, refNo, l), lang: l, shape, draft, design, fake, page: at, proofs: proofs.map((p) => ({ ...p, from: pick(now.sources[p.source]), shows: pick(now.sources[p.source]?.shows) })) };
  };
  const marked = !final && !canApprove;
  const release = releaseOf(f, lang, marked);
  const played = release ? playedIn(release) : [];
  const tooLong = played.reduce((n, x) => n + x.part.to - x.part.from, 0) > LONGEST;
  // Draws again only when something in the picture has changed.
  const latest = useRef<() => ReturnType<typeof draw>>(null);
  useEffect(() => {
    latest.current = () => draw(release, cardOf(f, refNo, lang), lang, shape, marked);
  });
  useEffect(() => {
    let stale = false;
    // Waits for a pause in the typing before drawing again.
    const timer = setTimeout(async () => {
      try {
        const r = await latest.current!();
        if (!stale) setShown({ url: r.canvas.toDataURL("image/jpeg", 0.88), cut: r.cut });
      } catch (e) {
        if (!stale) setNote(forPerson(e) ?? "The preview could not be drawn. Please try the file again.");
      }
    }, 200);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [f, refNo, lang, shape, marked, design, page, fake, proofs]);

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
  const nameOf = (l: Lang, end: string, at?: number) => `${refNo || "fact-check"}-${l === "te" ? "telugu" : "english"}-${sizeNames[shape]}${at === undefined ? "" : `-proof-${at + 1}`}.${end}`;
  const many = choice === "page" && proofs.length > 1;
  const savePicture = (l: Lang) =>
    run(`card:${l}`, async () => {
      const now = read();
      const draft = !canApprove && !(live && same(now));
      for (const at of many ? proofs.keys() : [page]) {
        const { canvas } = await draw(releaseOf(now, l, draft, at), cardOf(now, refNo, l), l, shape, draft);
        download(await toBlob(canvas), nameOf(l, "png", many ? at : undefined));
      }
    });
  const saveVideo = (l: Lang) =>
    run(`video:${l}`, async () => {
      const now = read();
      const r = releaseOf(now, l, !canApprove && !(live && same(now)));
      if (!r) return;
      setPart(0);
      stop.current = new AbortController();
      const blob = await originalVideo({ ...r, onProgress: setPart, signal: stop.current.signal });
      const name = nameOf(l, "mp4", many ? page : undefined);
      setMade({ url: URL.createObjectURL(blob), name });
      download(blob, name);
    });
  const saveRelease = (l: Lang, format: Format) => run(`a4:${l}:${format}`, () => downloadRelease(read(), refNo, letterhead, l, format));

  const tab = (on: boolean) => cx("min-h-9 flex-1 whitespace-nowrap rounded-md px-2 text-[13px] font-medium", on ? "bg-teal-800 text-white" : "text-ink hover:bg-teal-50");
  const making = busy.startsWith("video:");
  const row = "grid grid-cols-[6.5rem_1fr_1fr] items-center gap-2";
  return (
    <div className="space-y-5 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
      <Card title="Preview and download" bodyClassName="space-y-4">
        {f.kind !== "info" && (
          <div>
            <div role="group" aria-label="Template" className="grid grid-cols-5 gap-1.5">
              {choices.map((c) => (
                <button key={c} type="button" aria-pressed={choice === c} disabled={!usable(c) || making} title={usable(c) ? names[c] : needs[c]} onClick={() => setWanted(c)} className={cx("flex min-w-0 flex-col items-center gap-1 rounded-md border-2 p-1 text-[11px] font-medium leading-tight disabled:cursor-not-allowed disabled:opacity-40", choice === c ? "border-teal-800 bg-teal-50 text-teal-900" : "border-transparent text-muted hover:border-line")}>
                  <svg viewBox="0 0 40 50" aria-hidden className="w-full max-w-14 rounded bg-teal-950">{sketches[c].map(([x, y, w, h, fill], i) => <rect key={i} x={x} y={y} width={w} height={h} rx={0.8} fill={fill} />)}</svg>
                  {names[c]}
                </button>
              ))}
            </div>
            {!usable("board") && <p className="mt-2 text-[13px] text-muted">{!fake ? "Upload the item in step 1 to open more templates." : proofs.length ? "Upload a second proof in step 4 to open the proof board." : "Upload a proof in step 4 to open the templates with proofs."}</p>}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <div role="group" aria-label="Language of the preview" className="flex flex-1 gap-1 rounded-lg border border-line p-1">
            {two.map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={tab(lang === l)}>{langNames[l]}</button>)}
          </div>
          <div role="group" aria-label="Shape" className="flex flex-1 gap-1 rounded-lg border border-line p-1">
            {(Object.keys(shapes) as CardShape[]).map((s) => <button key={s} type="button" aria-pressed={shape === s} disabled={making} onClick={() => setShape(s)} className={tab(shape === s)}>{shapes[s]}</button>)}
          </div>
        </div>
        {(choice === "halves" || choice === "page") && proofs.length > 1 && (
          <div role="group" aria-label="Proof" className="flex items-center gap-1 rounded-lg border border-line p-1">
            <span className="px-2 text-[13px] text-muted">Proof</span>
            {proofs.map((p, i) => <button key={p.source} type="button" aria-pressed={page === i} disabled={making} onClick={() => setPage(i)} className={tab(page === i)}>{i + 1}</button>)}
          </div>
        )}
        <div className="relative grid h-[40vh] min-h-72 place-items-center overflow-hidden rounded-md bg-surface">
          {shown ? (
            <button type="button" onClick={() => large.current?.showModal()} aria-label="See the picture in large" className="group h-full w-full min-w-0 cursor-zoom-in overflow-hidden">
              <img src={shown.url} alt="Preview of the picture" className="block h-full w-full object-contain" />
              <span className="absolute bottom-2 right-2 rounded-md bg-teal-950/80 p-2 text-white group-hover:bg-teal-950"><Maximize2 className="size-4" /></span>
            </button>
          ) : <span className="text-sm text-muted">Drawing…</span>}
        </div>
        <dialog ref={large} aria-label="The picture in large" onClick={(e) => e.currentTarget.close()} className="m-auto max-h-none max-w-none bg-transparent backdrop:bg-black/80">
          <button type="button" aria-label="Close" className="block cursor-zoom-out">{shown && <img src={shown.url} alt="The picture in large" className="max-h-[94vh] max-w-[94vw]" />}</button>
        </dialog>
        {shown?.cut && <p role="status" className="rounded-md bg-gold-50 px-3 py-2 text-[13px]">Some text is too long for this picture and ends in “…”. Make it shorter; put the rest in the full explanation.</p>}
        {proofs.length > MOST && choice === "board" && <p className="text-[13px] text-muted">The board shows the first {MOST} proofs.</p>}
        <div className="space-y-2">
          {played.length > 0 && (
            <div className={row}>
              <span className="text-sm font-semibold">{many ? `Video, proof ${page + 1}` : "Video"}<span className="block text-xs font-normal text-muted">MP4</span></span>
              {two.map((l) => <button key={l} type="button" disabled={!!busy || tooLong} onClick={() => saveVideo(l)} className={cx(btn, primary, "min-w-0 px-2")}><Film className="size-4" /> {busy === `video:${l}` ? `${Math.round(part * 100)}%` : langNames[l]}</button>)}
            </div>
          )}
          <div className={row}>
            <span className="text-sm font-semibold">{many ? `${proofs.length} pictures` : "Picture"}<span className="block text-xs font-normal text-muted">PNG</span></span>
            {two.map((l) => <button key={l} type="button" disabled={!!busy} onClick={() => savePicture(l)} className={cx(btn, played.length ? secondary : primary, "min-w-0 px-2")}><ImageDown className="size-4" /> {busy === `card:${l}` ? "Making…" : langNames[l]}</button>)}
          </div>
          {making && (
            <div className="flex items-center gap-3">
              <progress value={part} aria-label="Making the video" className="h-2 flex-1 accent-teal-700" />
              <button type="button" onClick={() => stop.current?.abort()} className="text-[13px] font-semibold text-teal-700">Cancel</button>
            </div>
          )}
          {making && <p className="text-[13px] text-muted">Keep this page open until it is done.</p>}
          {tooLong && <p role="alert" className="text-[13px] font-semibold text-red-700">The videos and audios together are longer than {LONGEST / 60} minutes. Shorten them with their start and end times.</p>}
          {played.length > 1 && !tooLong && <p className="text-[13px] text-muted">They play one after another, the checked item first.</p>}
          {made && !making && <video key={made.url} src={made.url} controls playsInline aria-label={made.name} className="max-h-96 w-full rounded-md bg-black" />}
        </div>
        {note && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{note}</p>}
        <div className="border-t border-line pt-4">
          <p className="text-sm font-semibold">Press release (A4)</p>
          <p className="text-[13px] text-muted">On the {factText.en.card.wing} letterhead, with the full explanation and every source.</p>
          <div className="mt-2 space-y-2">
            {two.map((l) => (
              <div key={l} className={row}>
                <span className="text-sm">{langNames[l]}</span>
                {formats.map((x) => <button key={x} type="button" disabled={!!busy || !(final || (canApprove && refNo))} onClick={() => saveRelease(l, x)} className={cx(btn, secondary, "min-w-0 px-2")}><FileDown className="size-4" /> {busy === `a4:${l}:${x}` ? "Making…" : formatNames[x]}</button>)}
              </div>
            ))}
          </div>
        </div>
        {marked ? (
          <p className="rounded-md bg-gold-50 px-3 py-2 text-[13px]">{live ? "You have changes that are not saved." : "Not approved yet."} Until the saved text is on the website, pictures and videos carry a DRAFT mark and the press release stays closed.</p>
        ) : !final && (
          <p className="rounded-md bg-gold-50 px-3 py-2 text-[13px]">{live ? "You have changes that are not saved, so the website still shows the old text." : refNo ? "This is not on the website yet." : "This is not saved yet. Save it once to give the pictures their FC number and to open the press release."}</p>
        )}
      </Card>
    </div>
  );
}
