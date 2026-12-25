import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, FileDown, Plus, Trash2, Undo2, X } from "lucide-react";
import { AdminTitle } from "@/components/Meta";
import { slideGroups, slideSets, slides, type SlideGroup } from "@/content/slides";
import { useView } from "@/lib/api";
import { slideLangs, templateOf, type SlideLang } from "./slides/dom";
import { loadDraft, saveDraft } from "./slides/draft";
import { downloadPdf, downloadPptx, type Presentation } from "./slides/files";
import SlideEditor from "./slides/SlideEditor";
import SlideView from "./slides/SlideView";
import { Card, PageHead, btn, cx, input, primary, secondary } from "./ui";

type Slide = Presentation["slides"][number];
const nameOf = (id: string) => slides.find((s) => s.id === id)?.name ?? "Slide";
const notesOf = (html: string) => html.match(/<aside>([\s\S]*?)<\/aside>/)?.[1].replaceAll("&amp;", "&") ?? "";
const fresh = (id: string): Slide => ({ key: crypto.randomUUID(), id, html: templateOf(id) });
const isEdited = (p: Presentation) => p.slides.some((s) => s.html !== templateOf(s.id));
const plural = (n: number) => `${n} slide${n === 1 ? "" : "s"}`;
const empty: Presentation = { name: "", lang: "both", slides: [] };

/** Presentation Maker: choose slides, write on them, and download them as PowerPoint or PDF in the language needed. */
export default function PresentationMaker() {
  const { me } = useView("admin.panel");
  const [deck, setDeck] = useState<Presentation | null>(null);
  const [view, setView] = useState<"choose" | "edit">("choose");
  const [keeps, setKeeps] = useState(true);
  useEffect(() => {
    let live = true;
    loadDraft(me.id)
      .catch(() => undefined)
      .then((d) => {
        if (!live) return;
        setDeck(d ?? empty);
        if (d?.slides.length) setView("edit");
      });
    return () => {
      live = false;
    };
  }, [me.id]);
  useEffect(() => {
    if (!deck) return;
    const t = setTimeout(() => saveDraft(me.id, deck).then(() => setKeeps(true), () => setKeeps(false)), 300);
    return () => clearTimeout(t);
  }, [deck, me.id]);

  return (
    <div className="pb-8">
      <AdminTitle title="Presentation Maker" />
      <PageHead title="Presentation Maker" sub="Choose slides, write on them here, and download them as PowerPoint or PDF in Telugu, English or both." />
      {!keeps && <p role="alert" className="mb-4 rounded-md bg-amber-50 px-4 py-2.5 text-sm text-amber-900">This browser cannot keep your work. Download the file before you close the page.</p>}
      {deck && (view === "choose" ? <Choose deck={deck} setDeck={setDeck} onEdit={() => setView("edit")} /> : <Edit deck={deck} setDeck={setDeck} onChoose={() => setView("choose")} />)}
    </div>
  );
}

function LangSelect({ deck, setDeck }: { deck: Presentation; setDeck: (p: Presentation) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      Language
      <select value={deck.lang} onChange={(e) => setDeck({ ...deck, lang: e.target.value as SlideLang })} className={input}>
        {Object.entries(slideLangs).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </label>
  );
}

function Choose({ deck, setDeck, onEdit }: { deck: Presentation; setDeck: (p: Presentation) => void; onEdit: () => void }) {
  const [group, setGroup] = useState<SlideGroup | "">("");
  const [open, setOpen] = useState("");
  const add = (id: string) => setDeck({ ...deck, slides: [...deck.slides, fresh(id)] });
  const start = (name: string, ids: string[]) => {
    if (isEdited(deck) && !window.confirm("Start a new presentation? The one you are working on will be removed.")) return;
    setDeck({ ...deck, name, slides: ids.map(fresh) });
    onEdit();
  };
  return (
    <>
      <Card title="Start from an occasion" className="mb-5" bodyClassName="flex flex-wrap gap-2">
        {slideSets.map((s) => (
          <button key={s.name} type="button" onClick={() => start(s.name, s.ids)} className={cx(btn, secondary)}>
            {s.name} <span className="font-normal opacity-70">{plural(s.ids.length)}</span>
          </button>
        ))}
      </Card>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
          {(["", ...Object.keys(slideGroups)] as (SlideGroup | "")[]).map((g) => (
            <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)} className={cx("min-h-8 rounded-md px-3 text-[13px] font-medium", group === g ? "bg-teal-800 text-white" : "text-muted hover:bg-teal-50")}>
              {g ? slideGroups[g] : "All"} ({slides.filter((s) => !g || s.group === g).length})
            </button>
          ))}
        </div>
        <LangSelect deck={deck} setDeck={setDeck} />
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {slides.filter((s) => !group || s.group === group).map((s) => {
          const n = deck.slides.filter((x) => x.id === s.id).length;
          return (
            <li key={s.id} className={cx("overflow-hidden rounded-lg border bg-white [contain-intrinsic-size:auto_300px] [content-visibility:auto]", n ? "border-teal-700 ring-2 ring-teal-700/25" : "border-line")}>
              <button type="button" onClick={() => setOpen(s.id)} aria-label={`Look at ${s.name}`} className="block w-full border-b border-line">
                <SlideView html={templateOf(s.id)} lang={deck.lang} />
              </button>
              <div className="flex items-center gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1 text-sm font-semibold">{s.name}{n > 0 && <span className="block text-[13px] font-normal text-teal-700">{n === 1 ? "Added" : `Added ${n} times`}</span>}</span>
                <button type="button" aria-label={`Add ${s.name}`} onClick={() => add(s.id)} className={cx(btn, secondary, "min-h-8 px-3 py-1")}>{n ? "Add again" : "Add"}</button>
              </div>
            </li>
          );
        })}
      </ul>
      {deck.slides.length > 0 && (
        <div className="sticky bottom-0 z-20 mt-5 rounded-t-lg border border-line bg-white px-4 py-3 shadow-[0_-6px_18px_rgba(0,0,0,.08)]">
          <button type="button" onClick={onEdit} className={cx(btn, primary)}>Edit and download, {plural(deck.slides.length)}</button>
        </div>
      )}
      {open && <Viewer id={open} lang={deck.lang} onAdd={() => { add(open); setOpen(""); }} onClose={() => setOpen("")} />}
    </>
  );
}

function Viewer({ id, lang, onAdd, onClose }: { id: string; lang: SlideLang; onAdd: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} aria-label={nameOf(id)} className="m-auto w-[min(1100px,94vw)] overflow-hidden rounded-lg bg-white backdrop:bg-teal-950/70">
      <SlideView html={templateOf(id)} lang={lang} />
      <div className="flex flex-wrap items-start gap-4 p-5">
        <div className="min-w-60 flex-1">
          <h2 className="font-display text-lg font-semibold">{nameOf(id)}</h2>
          <p className="mt-1 text-sm text-muted">{notesOf(templateOf(id))}</p>
        </div>
        <button type="button" onClick={onAdd} className={cx(btn, primary)}>Add this slide</button>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-2 text-muted hover:bg-teal-50"><X className="size-5" /></button>
      </div>
    </dialog>
  );
}

function Edit({ deck, setDeck, onChoose }: { deck: Presentation; setDeck: (p: Presentation) => void; onChoose: () => void }) {
  const [current, setCurrent] = useState(deck.slides[0]?.key ?? "");
  // Slides before each change, and the name of the last change: typing on in the same text is one step.
  const [past, setPast] = useState<{ slides: Slide[]; at: string }[]>([]);
  const [step, setStep] = useState("");
  const [round, setRound] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const at = Math.max(0, deck.slides.findIndex((s) => s.key === current));
  const slide = deck.slides[at] as Slide | undefined;

  const set = (next: Slide[], name: string) => {
    if (name !== step) setPast([...past.slice(-49), { slides: deck.slides, at: slide?.key ?? "" }]);
    setStep(name);
    setDeck({ ...deck, slides: next });
  };
  const undo = () => {
    const last = past[past.length - 1];
    setPast(past.slice(0, -1));
    setStep("");
    setDeck({ ...deck, slides: last.slides });
    setCurrent(last.at);
    setRound(round + 1);
  };
  const move = (by: number) => {
    const next = [...deck.slides];
    [next[at], next[at + by]] = [next[at + by], next[at]];
    set(next, `move ${Date.now()}`);
  };
  const copy = () => {
    const c = { ...slide!, key: crypto.randomUUID() };
    set(deck.slides.toSpliced(at + 1, 0, c), `copy ${c.key}`);
    setCurrent(c.key);
  };
  const remove = () => {
    const next = deck.slides.toSpliced(at, 1);
    set(next, `remove ${slide!.key}`);
    setCurrent(next[Math.min(at, next.length - 1)]?.key ?? "");
  };
  const get = async (kind: "PowerPoint" | "PDF") => {
    setBusy(kind);
    setError("");
    try {
      await (kind === "PDF" ? downloadPdf : downloadPptx)({ ...deck, name: deck.name.trim() || "Praja Vishwas presentation" });
    } catch {
      setError(`The ${kind} file could not be made. Try again.`);
    } finally {
      setBusy("");
    }
  };
  const small = cx(btn, secondary, "min-h-9 px-3 py-1.5");
  return (
    <>
      <div className="mb-5 flex flex-wrap items-end gap-3 rounded-lg border border-line bg-white p-4">
        <label className="min-w-56 flex-1 text-sm font-medium">
          Name of the presentation
          <input value={deck.name} onChange={(e) => setDeck({ ...deck, name: e.target.value })} placeholder="Press meet, 8 January" className={cx(input, "mt-1 block w-full")} />
        </label>
        <LangSelect deck={deck} setDeck={setDeck} />
        <button type="button" disabled={!!busy || !slide} onClick={() => void get("PDF")} className={cx(btn, primary)}><FileDown className="size-4" /> {busy === "PDF" ? "Preparing…" : "Download PDF"}</button>
        <button type="button" disabled={!!busy || !slide} onClick={() => void get("PowerPoint")} className={cx(btn, primary)}><FileDown className="size-4" /> {busy === "PowerPoint" ? "Preparing…" : "Download PowerPoint"}</button>
        {error && <p role="alert" className="w-full rounded-md bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800">{error}</p>}
      </div>
      <div className="grid gap-5 lg:grid-cols-[190px_minmax(0,1fr)]">
        <div className="min-w-0">
          <ol className="flex gap-3 overflow-x-auto p-1 lg:max-h-[70vh] lg:flex-col lg:overflow-y-auto" aria-label="Slides">
            {deck.slides.map((s, i) => (
              <li key={s.key} className="w-36 shrink-0 lg:w-full">
                <button type="button" aria-current={s === slide} aria-label={`Slide ${i + 1}, ${nameOf(s.id)}`} onClick={() => setCurrent(s.key)} className={cx("block w-full overflow-hidden rounded-md border text-left", s === slide ? "border-teal-700 ring-2 ring-teal-700/40" : "border-line")}>
                  <SlideView html={s.html} lang={deck.lang} page={i + 1} />
                </button>
              </li>
            ))}
          </ol>
          <button type="button" onClick={onChoose} className={cx(small, "mt-3 w-full")}><Plus className="size-4" /> Add slides</button>
        </div>
        {slide ? (
          <div className="min-w-0">
            <SlideEditor key={[slide.key, round, deck.lang, at].join()} html={slide.html} lang={deck.lang} page={at + 1} onChange={(html, name) => set(deck.slides.map((s) => (s.key === slide.key ? { ...s, html } : s)), `${slide.key} ${name}`)} />
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" className={small} disabled={!past.length} onClick={undo}><Undo2 className="size-4" /> Undo</button>
              <button type="button" className={small} disabled={at === 0} onClick={() => move(-1)}><ArrowUp className="size-4" /> Move slide earlier</button>
              <button type="button" className={small} disabled={at === deck.slides.length - 1} onClick={() => move(1)}><ArrowDown className="size-4" /> Move slide later</button>
              <button type="button" className={small} onClick={copy}><Copy className="size-4" /> Copy slide</button>
              <button type="button" className={small} onClick={remove}><Trash2 className="size-4" /> Delete slide</button>
            </div>
            <p className="mt-4 max-w-3xl text-sm text-muted">{notesOf(slide.html)}</p>
            <p className="mt-4 max-w-3xl border-t border-line pt-4 text-[13px] text-muted">
              Your work is kept in this browser, on this computer only. What you write in one language is not translated: write the other language too if you need it.
              For PowerPoint, install the <a href="/slides/Ramabhadra.ttf" download className="font-semibold text-teal-700 underline">Telugu heading font</a> once on that computer. The PDF does not need it.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-line bg-white p-8 text-sm text-muted">
            <p>There are no slides yet.</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={onChoose} className={cx(btn, primary)}>Add slides</button>
              {past.length > 0 && <button type="button" className={cx(btn, secondary)} onClick={undo}><Undo2 className="size-4" /> Undo</button>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
