import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent, type PointerEvent } from "react";
import { ImageDown, ImagePlus } from "lucide-react";
import { AdminTitle } from "@/components/Meta";
import { birthdayText } from "@/content/birthday";
import { birthdayAssets, drawBirthday, needsCutout, pulled, sizes, type Assets, type Design, type Greeting, type Photo, type Shape, type View } from "./docs/birthdayCard";
import { download, fileSafe, toBlob } from "./docs/canvas";
import { cutOut } from "./docs/cutout";
import { langNames, type Lang } from "./docs/letter-lang";
import { Card, PageHead, btn, cx, input, primary, secondary } from "./ui";

const designNames: Record<Design, string> = { curve: "Balloons 1", lines: "Balloons 2", frame: "Gold frame" };
const shapeNames: Record<Shape, string> = { post: "Post", story: "Status, Story", wide: "Wide" };
const inEnglish: Record<Lang, string> = { te: "Telugu", en: "English" };
const two = ["te", "en"] as const;
const still: View = { zoom: 1, x: 0, y: 0 };
const keysOf = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[];

interface Words { name: string; post: string; wish: string }
const start = (l: Lang): Words => ({ name: "", post: "", wish: birthdayText[l].wishes[0] });

/** Opens a photo the right way up, small enough to move smoothly. A cut-out without a background stays see-through. */
async function openPhoto(file: File) {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 2400 / Math.max(img.width, img.height));
  const cv = document.createElement("canvas");
  cv.width = Math.round(img.width * k);
  cv.height = Math.round(img.height * k);
  cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
  img.close();
  return cv;
}

/** Birthday greetings for leaders: name, post and photo in, a ready picture out. All of it happens in the browser. */
export default function BirthdayWishes() {
  const [design, setDesign] = useState<Design>("curve");
  const [shape, setShape] = useState<Shape>("post");
  const [lang, setLang] = useState<Lang>("te");
  const [words, setWords] = useState<Record<Lang, Words>>({ te: start("te"), en: start("en") });
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [cutting, setCutting] = useState(false);
  const [view, setView] = useState<View>(still);
  const [assets, setAssets] = useState<{ of: string; got: Assets } | null>(null);
  const [cut, setCut] = useState(false);
  const [note, setNote] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(0); // the number of the photo chosen last
  const drag = useRef<{ x: number; y: number } | null>(null);
  const w = words[lang];
  const set = (part: Partial<Words>) => setWords((all) => ({ ...all, [lang]: { ...all[lang], ...part } }));

  const wanted = `${needsCutout(design)}:${shape}`;
  const ready = assets?.of === wanted ? assets.got : null;

  useEffect(() => {
    let live = true;
    birthdayAssets(design, shape).then((got) => live && setAssets({ of: wanted, got }), () => live && setNote("The preview could not be loaded. Reload the page."));
    return () => {
      live = false;
    };
  }, [design, shape, wanted]);
  useEffect(() => {
    if (!ready) return;
    const frame = requestAnimationFrame(() => {
      if (canvas.current) setCut(drawBirthday(canvas.current, { design, shape, lang, ...w, photo, view }, ready));
    });
    return () => cancelAnimationFrame(frame);
  }, [ready, design, shape, lang, w, photo, view]);

  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setNote("");
    const mine = ++latest.current;
    let full: HTMLCanvasElement;
    try {
      full = await openPhoto(file);
    } catch {
      if (mine === latest.current) setNote("That photo could not be opened. Please use a JPG or PNG.");
      return;
    }
    if (mine !== latest.current) return;
    setView(still);
    setPhoto({ full, cutout: null });
    setCutting(true);
    let problem = "";
    try {
      const cutout = await cutOut(full);
      if (mine === latest.current) setPhoto({ full, cutout });
      if (!cutout) problem = "No person was found in this photo. Try another photo, or use the Gold frame design.";
    } catch {
      problem = "The background could not be removed. Check your connection and choose the photo again, or use the Gold frame design.";
    }
    if (mine !== latest.current) return;
    setCutting(false);
    setNote(problem);
  }

  const move = (dx: number, dy: number) => setView((v) => pulled({ design, shape, photo, view: v }, dx, dy));
  const dragTo = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current) return;
    const k = e.currentTarget.width / e.currentTarget.getBoundingClientRect().width;
    move((e.clientX - drag.current.x) * k, (e.clientY - drag.current.y) * k);
    drag.current = { x: e.clientX, y: e.clientY };
  };
  const stop = () => { drag.current = null; };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (!by || !movable) return;
    e.preventDefault();
    move(by[0], by[1]);
  };

  async function save() {
    if (!ready) return;
    setNote("");
    try {
      // Drawn afresh, so that the file always has the words on the form.
      const out = document.createElement("canvas");
      const g: Greeting = { design, shape, lang, ...w, photo, view };
      drawBirthday(out, g, ready);
      download(await toBlob(out), `birthday-${fileSafe(w.name)}-${lang === "te" ? "telugu" : "english"}-${shape}.png`);
    } catch {
      setNote("The picture could not be made. Please try again.");
    }
  }

  const movable = !!photo && (!needsCutout(design) || !!photo.cutout);
  const missing = [!w.name.trim() && `the name in ${inEnglish[lang]}`, !movable && !cutting && "a photo"].filter(Boolean).join(" and ");
  const tab = (on: boolean) => cx("min-h-9 flex-1 whitespace-nowrap rounded-md px-2 text-[13px] font-medium", on ? "bg-teal-800 text-white" : "text-ink hover:bg-teal-50");
  const group = "flex gap-1 rounded-lg border border-line p-1";
  const label = "block text-sm font-semibold";
  return (
    <div className="pb-8">
      <AdminTitle title="Birthday wishes" />
      <PageHead title="Birthday wishes" sub="Add a leader's name, post and photo, choose a design, and download the greeting. Nothing is stored: the photo stays in this browser." />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card title="The leader" bodyClassName="space-y-5">
          <div>
            <p className={label}>Language of the greeting</p>
            <div role="group" aria-label="Language of the greeting" className={cx(group, "mt-1.5")}>
              {two.map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={tab(lang === l)}>{langNames[l]}</button>)}
            </div>
          </div>
          <label className={label}>
            Name in {inEnglish[lang]}
            <input value={w.name} maxLength={60} lang={lang} onChange={(e) => set({ name: e.target.value })} placeholder={birthdayText[lang].name} className={cx(input, "mt-1.5 w-full font-normal")} />
            {lang === "te" && <span className="mt-1 block text-[13px] font-normal text-muted">గారు is added after a Telugu name.</span>}
          </label>
          <label className={label}>
            Post in {inEnglish[lang]}
            <input value={w.post} maxLength={90} lang={lang} onChange={(e) => set({ post: e.target.value })} placeholder={birthdayText[lang].post} className={cx(input, "mt-1.5 w-full font-normal")} />
          </label>
          <div>
            <p className={label}>Photo</p>
            <label className={cx(btn, secondary, "mt-1.5 cursor-pointer focus-within:ring-2 focus-within:ring-teal-600")}>
              <ImagePlus className="size-4" /> {photo ? "Change photo" : "Choose a photo"}
              <input type="file" accept="image/*" onChange={choose} className="sr-only" />
            </label>
            {cutting && <p role="status" className="mt-2 text-[13px] text-muted">Removing the background… The first photo takes longer.</p>}
            {movable && (
              <>
                <label className="mt-3 flex items-center gap-3 text-sm">
                  Zoom
                  <input type="range" min={0.5} max={3} step={0.05} value={view.zoom} onChange={(e) => setView((v) => ({ ...v, zoom: Number(e.target.value) }))} className="flex-1 accent-teal-700" />
                </label>
                <p className="mt-1 text-[13px] text-muted">Drag the photo in the preview to place the face.</p>
              </>
            )}
          </div>
          <div>
            <label className={label}>
              Wishes in {inEnglish[lang]}
              <textarea value={w.wish} maxLength={260} rows={3} lang={lang} onChange={(e) => set({ wish: e.target.value })} className={cx(input, "mt-1.5 w-full font-normal")} />
              <span className="mt-1 block text-[13px] font-normal text-muted">Write three lines to show the middle one large and in gold.</span>
            </label>
            <div role="group" aria-label="Ready wishes" className="mt-2 flex flex-wrap gap-2">
              {birthdayText[lang].wishes.map((s, i) => <button key={s} type="button" aria-pressed={w.wish === s} onClick={() => set({ wish: s })} className={cx("min-h-8 rounded-full border px-3 text-[13px] font-medium", w.wish === s ? "border-teal-800 bg-teal-50 text-teal-900" : "border-line text-muted hover:bg-teal-50")}>Ready wish {i + 1}</button>)}
            </div>
          </div>
        </Card>
        <Card title="Preview and download" className="xl:sticky xl:top-20" bodyClassName="space-y-4">
          <div role="group" aria-label="Design" className={group}>
            {keysOf(designNames).map((d) => <button key={d} type="button" aria-pressed={design === d} onClick={() => { setDesign(d); setView(still); }} className={tab(design === d)}>{designNames[d]}</button>)}
          </div>
          <div role="group" aria-label="Size" className={group}>
            {keysOf(shapeNames).map((s) => <button key={s} type="button" aria-pressed={shape === s} title={sizes[s].join(" × ")} onClick={() => { setShape(s); setView(still); }} className={tab(shape === s)}>{shapeNames[s]}</button>)}
          </div>
          <div className="grid place-items-center rounded-md bg-surface p-3">
            <canvas
              ref={canvas} tabIndex={movable ? 0 : undefined} role="img" aria-label={movable ? "Preview. Move the photo with the arrow keys." : "Preview of the greeting"}
              onPointerDown={(e) => { if (movable) { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; } }}
              onPointerMove={dragTo} onPointerUp={stop} onPointerCancel={stop} onKeyDown={keys}
              className={cx("block max-h-[48vh] max-w-full rounded", movable && "cursor-move touch-none")}
            />
          </div>
          {cut && <p role="status" className="rounded-md bg-gold-50 px-3 py-2 text-[13px]">Some text is too long for this picture and ends in “…”. Make it shorter.</p>}
          {note && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{note}</p>}
          <button type="button" disabled={!ready || !!missing || (cutting && needsCutout(design))} onClick={save} className={cx(btn, primary, "w-full")}><ImageDown className="size-4" /> Download picture (PNG)</button>
          {missing && <p className="text-center text-[13px] text-muted">Add {missing} to download.</p>}
        </Card>
      </div>
    </div>
  );
}
