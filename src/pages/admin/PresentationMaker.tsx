import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { ArrowDown, ArrowUp, Copy, FileDown, FolderOpen, Plus, Save, Trash2, Undo2, X } from "lucide-react";
import type { ViewData } from "@server/views";
import { AdminTitle } from "@/components/Meta";
import { deletePresentation, deleteSlide } from "@/actions";
import { slideGroups, slideSets, slides, type SlideGroup } from "@/content/slides";
import { NotFoundError, useView } from "@/lib/api";
import { cleanSlide } from "./slides/clean";
import { slideLangs, templateOf, type SlideLang } from "./slides/dom";
import { loadDraft, saveDraft } from "./slides/draft";
import { downloadPdf, downloadPptx } from "./slides/files";
import SlideEditor from "./slides/SlideEditor";
import SlideView from "./slides/SlideView";
import { openSaved, saveForTeam, type Deck } from "./slides/team";
import { Card, PageHead, btn, cx, fmtDate, input, primary, secondary } from "./ui";

type Slide = Deck["slides"][number];
const nameOf = (id: string) => slides.find((s) => s.id === id)?.name ?? "Slide";
const notesOf = (html: string) => html.match(/<aside>([\s\S]*?)<\/aside>/)?.[1].replaceAll("&amp;", "&") ?? "";
const fresh = (id: string): Slide => ({ key: crypto.randomUUID(), id, html: templateOf(id) });
/** Whether opening something else would lose work: it was written on, and is not saved for the team like this. */
const losesWork = (p: Deck) => !!p.changed && p.slides.some((s) => s.html !== templateOf(s.id));
const plural = (n: number) => `${n} slide${n === 1 ? "" : "s"}`;
const empty: Deck = { name: "", lang: "both", slides: [] };

/** The draft of this browser. When it was saved for the team and not changed since, a teammate's newer version is taken. */
async function lastWork(user: string): Promise<Deck | undefined> {
  const d = await loadDraft(user).catch(() => undefined);
  if (!d?.from || d.changed) return d;
  try {
    const now = await openSaved(d.from.id);
    return now.from!.version === d.from.version ? d : now;
  } catch (e) {
    return e instanceof NotFoundError ? { ...d, from: undefined, changed: true } : d;
  }
}

/** Presentation Maker: choose slides, write on them, save them for the team, and download them as PowerPoint or PDF in the language needed. */
export default function PresentationMaker() {
  const { me } = useView("admin.panel");
  const { on, list, deletedSlides, canDeleteSlides } = useView("admin.presentations");
  const [deck, setDeck] = useState<Deck | null>(null);
  const [view, setView] = useState<"saved" | "choose" | "edit">(list.length ? "saved" : "choose");
  const [round, setRound] = useState(0); // a new number for each presentation that is opened, so that Undo starts afresh
  const [error, setError] = useState("");
  const [keeps, setKeeps] = useState(true);
  useEffect(() => {
    let live = true;
    void lastWork(me.id).then((d) => {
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

  const show = (d: Deck, next: "choose" | "edit") => {
    setDeck(d);
    setRound(round + 1);
    setError("");
    setView(next);
  };
  const leave = () => !deck || !losesWork(deck) || window.confirm("The presentation you are working on is not saved for the team. Leave it and lose the changes?");
  const open = async (id: string) => {
    if (!leave()) return;
    try {
      show(await openSaved(id), "edit");
    } catch (e) {
      setError(e instanceof NotFoundError ? "A teammate deleted this presentation." : "The presentation could not be opened. Try again.");
    }
  };
  return (
    <div className="pb-8">
      <AdminTitle title="Presentation Maker" />
      <PageHead title="Presentation Maker" sub="Choose slides, write on them here, and download them as PowerPoint or PDF in Telugu, English or both." actions={
        <>
          {on && view !== "saved" && <button type="button" onClick={() => setView("saved")} className={cx(btn, secondary)}><FolderOpen className="size-4" /> Saved presentations ({list.length})</button>}
          {view !== "choose" && <button type="button" onClick={() => leave() && show({ ...empty, lang: deck?.lang ?? "both" }, "choose")} className={cx(btn, secondary)}><Plus className="size-4" /> New presentation</button>}
        </>
      } />
      {!keeps && <p role="alert" className="mb-4 rounded-md bg-amber-50 px-4 py-2.5 text-sm text-amber-900">This browser cannot keep your work. Save it for the team or download the file before you close the page.</p>}
      {error && <p role="alert" className="mb-4 rounded-md bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800">{error}</p>}
      {deck && view === "saved" && <Saved list={list} current={deck.slides.length ? deck : null} onOpen={open} onBack={() => setView("edit")} onError={setError} />}
      {deck && view === "choose" && <Choose deck={deck} setDeck={setDeck} gone={deletedSlides} canDelete={canDeleteSlides} onStart={(d) => leave() && show(d, "edit")} onEdit={() => setView("edit")} />}
      {deck && view === "edit" && <Edit key={round} deck={deck} setDeck={setDeck} canSave={on} onChoose={() => setView("choose")} onOpen={(id) => void openSaved(id).then((d) => show(d, "edit"), () => setError("The newer one could not be opened. Try again."))} />}
    </div>
  );
}

type SetDeck = Dispatch<SetStateAction<Deck | null>>;

/** What the team has saved. */
function Saved({ list, current, onOpen, onBack, onError }: { list: ViewData<"admin.presentations">["list"]; current: Deck | null; onOpen: (id: string) => Promise<void>; onBack: () => void; onError: (e: string) => void }) {
  const [busy, setBusy] = useState("");
  const remove = async (id: string, name: string) => {
    if (!window.confirm(`Delete “${name}” for the whole team? This cannot be undone.`)) return;
    setBusy(id);
    try {
      onError((await deletePresentation(id))?.error ?? "");
    } catch {
      onError("It could not be deleted. Try again.");
    } finally {
      setBusy("");
    }
  };
  return (
    <>
      {current && (
        <button type="button" onClick={onBack} className={cx(btn, primary, "mb-5")}>Back to {current.name.trim() ? `“${current.name.trim()}”` : "the presentation you are working on"}</button>
      )}
      {!list.length && <p className="rounded-lg border border-line bg-white p-8 text-sm text-muted">Nothing is saved yet. Make a presentation and press “Save for the team”. It then shows here for everybody in the control room.</p>}
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((p) => (
          <li key={p.id} className="overflow-hidden rounded-lg border border-line bg-white [contain-intrinsic-size:auto_340px] [content-visibility:auto]">
            <SlideView html={cleanSlide(p.first.id, p.first.html)} lang={p.lang} className="border-b border-line" />
            <div className="px-4 py-3">
              <h2 className="font-semibold [overflow-wrap:anywhere]">{p.name}</h2>
              <p className="mt-0.5 text-[13px] text-muted">{plural(p.count)}, {slideLangs[p.lang]}</p>
              <p className="text-[13px] text-muted">Saved by {p.updatedBy}, {fmtDate(p.updatedAt)}</p>
              <div className="mt-3 flex gap-2">
                <button type="button" disabled={!!busy} aria-label={`Open ${p.name}`} onClick={() => { setBusy(p.id); void onOpen(p.id).finally(() => setBusy("")); }} className={cx(btn, primary, "min-h-9 px-4 py-1.5")}>Open</button>
                {p.canDelete && <button type="button" disabled={!!busy} aria-label={`Delete ${p.name}`} onClick={() => void remove(p.id, p.name)} className={cx(btn, secondary, "min-h-9 px-3 py-1.5")}><Trash2 className="size-4" /> Delete</button>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function LangSelect({ deck, setDeck }: { deck: Deck; setDeck: SetDeck }) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      Language
      <select value={deck.lang} onChange={(e) => setDeck({ ...deck, lang: e.target.value as SlideLang })} className={input}>
        {Object.entries(slideLangs).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </label>
  );
}

function Choose({ deck, setDeck, gone, canDelete, onStart, onEdit }: { deck: Deck; setDeck: SetDeck; gone: string[]; canDelete: boolean; onStart: (d: Deck) => void; onEdit: () => void }) {
  const [group, setGroup] = useState<SlideGroup | "">("");
  const [open, setOpen] = useState("");
  const [asking, setAsking] = useState("");
  const left = slides.filter((s) => !gone.includes(s.id));
  const sets = slideSets.map((s) => ({ ...s, ids: s.ids.filter((id) => !gone.includes(id)) })).filter((s) => s.ids.length);
  const add = (id: string) => setDeck({ ...deck, slides: [...deck.slides, fresh(id)], changed: true });
  return (
    <>
      <Card title="Start from an occasion" className="mb-5" bodyClassName="flex flex-wrap gap-2">
        {sets.map((s) => (
          <button key={s.name} type="button" onClick={() => onStart({ name: s.name, lang: deck.lang, slides: s.ids.map(fresh), changed: true })} className={cx(btn, secondary)}>
            {s.name} <span className="font-normal opacity-70">{plural(s.ids.length)}</span>
          </button>
        ))}
      </Card>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
          {(["", ...Object.keys(slideGroups)] as (SlideGroup | "")[]).map((g) => (
            <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)} className={cx("min-h-8 rounded-md px-3 text-[13px] font-medium", group === g ? "bg-teal-800 text-white" : "text-muted hover:bg-teal-50")}>
              {g ? slideGroups[g] : "All"} ({left.filter((s) => !g || s.group === g).length})
            </button>
          ))}
        </div>
        <LangSelect deck={deck} setDeck={setDeck} />
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {left.filter((s) => !group || s.group === group).map((s) => {
          const n = deck.slides.filter((x) => x.id === s.id).length;
          return (
            <li key={s.id} className={cx("overflow-hidden rounded-lg border bg-white [contain-intrinsic-size:auto_300px] [content-visibility:auto]", n ? "border-teal-700 ring-2 ring-teal-700/25" : "border-line")}>
              <button type="button" onClick={() => setOpen(s.id)} aria-label={`Look at ${s.name}`} className="block w-full border-b border-line">
                <SlideView html={templateOf(s.id)} lang={deck.lang} />
              </button>
              <div className="flex items-center gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1 text-sm font-semibold">{s.name}{n > 0 && <span className="block text-[13px] font-normal text-teal-700">{n === 1 ? "Added" : `Added ${n} times`}</span>}</span>
                <button type="button" aria-label={`Add ${s.name}`} onClick={() => add(s.id)} className={cx(btn, secondary, "min-h-8 px-3 py-1")}>{n ? "Add again" : "Add"}</button>
                {canDelete && <button type="button" aria-label={`Delete ${s.name}`} title="Delete this slide for the whole team" onClick={() => setAsking(s.id)} className="rounded-md p-2 text-muted hover:bg-red-50 hover:text-red-800"><Trash2 className="size-4" /></button>}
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
      {asking && <DeleteSlide key={asking} id={asking} lang={deck.lang} onClose={() => setAsking("")} />}
    </>
  );
}

/** Asks before a slide is deleted from the Presentation Maker for everybody. */
function DeleteSlide({ id, lang, onClose }: { id: string; lang: SlideLang; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => ref.current?.showModal(), []);
  const remove = async () => {
    setBusy(true);
    try {
      const r = await deleteSlide(id);
      if (!r?.error) return onClose();
      setError(r.error);
    } catch {
      setError("It could not be deleted. Check the internet connection and try again.");
    }
    setBusy(false);
  };
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="delete-slide" className="m-auto w-[min(520px,94vw)] overflow-hidden rounded-lg bg-white backdrop:bg-teal-950/70">
      <SlideView html={templateOf(id)} lang={lang} className="border-b border-line" />
      <div className="p-5">
        <h2 id="delete-slide" className="font-display text-lg font-semibold">Delete “{nameOf(id)}” permanently?</h2>
        <p className="mt-2 text-sm text-muted">It goes away from the Presentation Maker for the whole team, and there is no button to bring it back. Presentations that already have this slide keep it.</p>
        {error && <p role="alert" className="mt-3 rounded-md bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800">{error}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => void remove()} className={cx(btn, "bg-red-700 text-white hover:bg-red-800")}><Trash2 className="size-4" /> {busy ? "Deleting…" : "Delete permanently"}</button>
          <button type="button" disabled={busy} autoFocus onClick={onClose} className={cx(btn, secondary)}>Keep it</button>
        </div>
      </div>
    </dialog>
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

function Edit({ deck, setDeck, canSave, onChoose, onOpen }: { deck: Deck; setDeck: SetDeck; canSave: boolean; onChoose: () => void; onOpen: (id: string) => void }) {
  const [current, setCurrent] = useState(deck.slides[0]?.key ?? "");
  // Slides before each change, and the name of the last change: typing on in the same text is one step.
  const [past, setPast] = useState<{ slides: Slide[]; at: string }[]>([]);
  const [step, setStep] = useState("");
  const [round, setRound] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [newer, setNewer] = useState(false);
  const at = Math.max(0, deck.slides.findIndex((s) => s.key === current));
  const slide = deck.slides[at] as Slide | undefined;

  const set = (next: Slide[], name: string) => {
    if (name !== step) setPast([...past.slice(-49), { slides: deck.slides, at: slide?.key ?? "" }]);
    setStep(name);
    setDeck({ ...deck, slides: next, changed: true });
  };
  const undo = () => {
    const last = past[past.length - 1];
    setPast(past.slice(0, -1));
    setStep("");
    setDeck({ ...deck, slides: last.slides, changed: true });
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
  const save = async (d: Deck) => {
    setBusy("save");
    setError("");
    setNewer(false);
    try {
      const r = await saveForTeam(d);
      // Somebody may have gone on writing while it was being sent.
      if (r.ok) setDeck((x) => x && { ...x, name: x.name === deck.name ? d.name : x.name, from: r, changed: x.slides !== d.slides || (x.name !== deck.name && x.name !== d.name) });
      else {
        setError(r.error);
        setNewer(r.why === "newer");
        if (r.why === "gone") setDeck((x) => x && { ...x, from: undefined, changed: true });
      }
    } catch {
      setError("It could not be saved. Check the internet connection and try again. Your work is still kept in this browser.");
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
          <input value={deck.name} maxLength={160} onChange={(e) => setDeck({ ...deck, name: e.target.value, changed: true })} placeholder="Press meet, 8 January" className={cx(input, "mt-1 block w-full")} />
        </label>
        <LangSelect deck={deck} setDeck={setDeck} />
        {canSave && <button type="button" disabled={!!busy || !slide || (!!deck.from && !deck.changed)} onClick={() => void save(deck)} className={cx(btn, primary)}><Save className="size-4" /> {busy === "save" ? "Saving…" : "Save for the team"}</button>}
        <button type="button" disabled={!!busy || !slide} onClick={() => void get("PDF")} className={cx(btn, secondary)}><FileDown className="size-4" /> {busy === "PDF" ? "Preparing…" : "Download PDF"}</button>
        <button type="button" disabled={!!busy || !slide} onClick={() => void get("PowerPoint")} className={cx(btn, secondary)}><FileDown className="size-4" /> {busy === "PowerPoint" ? "Preparing…" : "Download PowerPoint"}</button>
        {canSave && (
          <p role="status" className="w-full text-[13px] text-muted">
            {!deck.from ? "Not saved for the team yet." : deck.changed ? "Your latest changes are not saved for the team yet." : `Saved by ${deck.from.by}, ${fmtDate(deck.from.at)}. Everybody in the control room can open and change it.`}
          </p>
        )}
        {error && (
          <div role="alert" className="w-full rounded-md bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800">
            <p>{error}</p>
            {newer && deck.from && (
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" disabled={!!busy} onClick={() => void save({ ...deck, name: `${deck.name.trim()} (copy)`, from: undefined })} className={small}>Save mine as a separate copy</button>
                <button type="button" disabled={!!busy} onClick={() => window.confirm("Open the newer one? Your own changes since then will be lost.") && onOpen(deck.from!.id)} className={small}>Open the newer one</button>
              </div>
            )}
          </div>
        )}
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
              {canSave ? "Work that is not saved for the team is kept only in this browser, on this computer." : "Your work is kept in this browser, on this computer only."} What you write in one language is not translated: write the other language too if you need it.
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
