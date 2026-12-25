import { useEffect, useRef, useState } from "react";
import { Check, FileDown, X } from "lucide-react";
import { AdminTitle } from "@/components/Meta";
import { slideGroups, slideSets, slides, type SlideGroup } from "@/content/slides";
import { downloadSlides, notesOf } from "./docs/slidesPptx";
import { Card, PageHead, btn, cx, primary, secondary } from "./ui";

const picture = (id: string) => `/slides/preview/${id}.webp`;
const nameOf = (id: string) => slides.find((s) => s.id === id)?.name ?? id;

/** Slide templates: choose an occasion or single slides, then download them as one PowerPoint file. */
export default function Slides() {
  const [group, setGroup] = useState<SlideGroup | "">("");
  const [picked, setPicked] = useState<string[]>([]);
  const [setName, setSetName] = useState("");
  const [open, setOpen] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toggle = (id: string) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const get = async () => {
    setBusy(true);
    setError("");
    try {
      await downloadSlides(picked, `Praja Vishwas ${setName || "slides"}`);
    } catch {
      setError("The PowerPoint file could not be made. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="pb-8">
      <AdminTitle title="Slide templates" />
      <PageHead title="Slide templates" sub="Choose an occasion or single slides, download them as one PowerPoint file, and replace the words in [brackets]. Each slide has advice in its speaker notes." />
      <Card title="Start from an occasion" className="mb-5" bodyClassName="space-y-3">
        <div className="flex flex-wrap gap-2">
          {slideSets.map((s) => (
            <button key={s.name} type="button" aria-pressed={setName === s.name} onClick={() => { setPicked(s.ids); setSetName(s.name); }} className={cx(btn, setName === s.name ? primary : secondary)}>
              {s.name} <span className="font-normal opacity-70">{s.ids.length} slides</span>
            </button>
          ))}
        </div>
        <p className="text-[13px] text-muted">Before you open the first file, install the <a href="/slides/Ramabhadra.ttf" download className="font-semibold text-teal-700 underline">Telugu heading font</a> once on that computer. Without it, headings show in a plain font.</p>
      </Card>
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Show">
        {(["", ...Object.keys(slideGroups)] as (SlideGroup | "")[]).map((g) => (
          <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)} className={cx("min-h-8 rounded-md px-3 text-[13px] font-medium", group === g ? "bg-teal-800 text-white" : "text-muted hover:bg-teal-50")}>
            {g ? slideGroups[g] : "All"} ({slides.filter((s) => !g || s.group === g).length})
          </button>
        ))}
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {slides.filter((s) => !group || s.group === group).map((s) => {
          const n = picked.indexOf(s.id) + 1;
          return (
            <li key={s.id} className={cx("overflow-hidden rounded-lg border bg-white", n ? "border-teal-700 ring-2 ring-teal-700/25" : "border-line")}>
              <button type="button" onClick={() => setOpen(s.id)} aria-label={`Look at ${s.name}`} className="block w-full">
                <img src={picture(s.id)} alt="" width={1280} height={720} loading="lazy" className="aspect-video w-full border-b border-line" />
              </button>
              <div className="flex items-center gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1 text-sm font-semibold">{s.name}</span>
                <button type="button" aria-pressed={!!n} aria-label={n ? `Take out ${s.name}` : `Add ${s.name}`} onClick={() => toggle(s.id)} className={cx(btn, "min-h-8 px-3 py-1", n ? primary : secondary)}>{n ? <><Check className="size-4" /> No. {n}</> : "Add"}</button>
              </div>
            </li>
          );
        })}
      </ul>
      {picked.length > 0 && (
        <div className="sticky bottom-0 z-20 mt-5 rounded-t-lg border border-line bg-white px-4 py-3 shadow-[0_-6px_18px_rgba(0,0,0,.08)]">
          {error && <p role="alert" className="mb-3 rounded-md bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800">{error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={busy} onClick={() => void get()} className={cx(btn, primary)}><FileDown className="size-4" /> {busy ? "Preparing…" : `Download PowerPoint, ${picked.length} slide${picked.length > 1 ? "s" : ""}`}</button>
            <button type="button" onClick={() => { setPicked([]); setSetName(""); }} className={cx(btn, secondary)}>Clear</button>
            <span className="text-[13px] text-muted">Slides come in the order of their numbers.</span>
          </div>
        </div>
      )}
      {open && <Viewer id={open} picked={picked.includes(open)} onToggle={() => toggle(open)} onClose={() => setOpen("")} />}
    </div>
  );
}

function Viewer({ id, picked, onToggle, onClose }: { id: string; picked: boolean; onToggle: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} aria-label={nameOf(id)} className="m-auto w-[min(1100px,94vw)] overflow-hidden rounded-lg bg-white backdrop:bg-teal-950/70">
      <img src={picture(id)} alt={`The slide “${nameOf(id)}”`} width={1280} height={720} className="aspect-video w-full" />
      <div className="flex flex-wrap items-start gap-4 p-5">
        <div className="min-w-60 flex-1">
          <h2 className="font-display text-lg font-semibold">{nameOf(id)}</h2>
          <p className="mt-1 text-sm text-muted">{notesOf(id)}</p>
        </div>
        <button type="button" onClick={onToggle} className={cx(btn, picked ? secondary : primary)}>{picked ? "Take out" : "Add this slide"}</button>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-2 text-muted hover:bg-teal-50"><X className="size-5" /></button>
      </div>
    </dialog>
  );
}
