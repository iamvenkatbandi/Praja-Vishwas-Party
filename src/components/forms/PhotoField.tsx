import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent, type PointerEvent } from "react";
import type { Dict } from "@/content/en";
import { Check } from "./fields";

const SIDE = 600; // the saved photo is 600 × 600
const pick = "cursor-pointer rounded-full px-5 py-2.5 text-[15px] font-semibold ring-1 transition focus-within:ring-2 focus-within:ring-teal-600";

/** Opens a picture the right way up and makes it small enough to move around smoothly on a phone. */
async function open(file: File): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff"; // see-through pictures get a white background
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v));

/**
 * Take or choose a photo, then move and zoom it so the face fills the circle. Only the cut-out square leaves the
 * phone, as the hidden field "photo" (without the place and time a camera stores in the file).
 */
export default function PhotoField({ t, consent, error, required }: { t: Dict["photo"]; consent: string; error?: string; required?: boolean }) {
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  // The part shown: zoom, and the centre as a share of the picture's width and height.
  const [view, setView] = useState({ zoom: 1, x: 0.5, y: 0.5 });
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!source || !canvas.current) return;
    const side = Math.min(source.width, source.height) / view.zoom;
    canvas.current.getContext("2d")!.drawImage(
      source,
      clamp(view.x * source.width - side / 2, source.width - side),
      clamp(view.y * source.height - side / 2, source.height - side),
      side, side, 0, 0, SIDE, SIDE,
    );
    // Saved once the person stops moving it.
    const save = () => setValue(canvas.current?.toDataURL("image/jpeg", 0.86) ?? "");
    const timer = setTimeout(save, 60);
    return () => clearTimeout(timer);
  }, [source, view]);

  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setProblem("");
    try {
      const c = await open(file);
      if (Math.min(c.width, c.height) < 200) return setProblem(t.tooSmall);
      // On an upright photo the face is usually above the middle.
      setView({ zoom: 1, x: 0.5, y: c.height > c.width ? 0.42 : 0.5 });
      setValue("");
      setSource(c);
    } catch {
      setProblem(t.cannotOpen);
    }
  }

  function move(dx: number, dy: number) {
    if (!source) return;
    setView((v) => {
      const half = Math.min(source.width, source.height) / v.zoom / 2;
      const inside = (at: number, size: number) => Math.min(1 - half / size, Math.max(half / size, at));
      // dx and dy are shares of the circle's width.
      return { ...v, x: inside(inside(v.x, source.width) - (dx * half * 2) / source.width, source.width), y: inside(inside(v.y, source.height) - (dy * half * 2) / source.height, source.height) };
    });
  }
  const start = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY };
  };
  const dragTo = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current) return;
    const w = e.currentTarget.clientWidth;
    move((e.clientX - drag.current.x) / w, (e.clientY - drag.current.y) / w);
    drag.current = { x: e.clientX, y: e.clientY };
  };
  const stop = () => { drag.current = null; };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: [-0.04, 0], ArrowRight: [0.04, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04] }[e.key];
    if (!by) return;
    e.preventDefault();
    move(by[0], by[1]);
  };

  const shown = problem || error;
  return (
    <div className="space-y-4">
      {source && (
        <div className="flex flex-col items-center gap-3">
          <canvas
            ref={canvas} width={SIDE} height={SIDE} tabIndex={0} role="img" aria-label={t.adjust}
            onPointerDown={start} onPointerMove={dragTo} onPointerUp={stop} onPointerCancel={stop} onKeyDown={keys}
            className="size-52 cursor-move touch-none rounded-full bg-paper ring-4 ring-gold-500 focus:outline-none focus-visible:ring-teal-600"
          />
          <p className="text-center text-[13px] text-muted">{t.adjust}</p>
          <label className="flex w-full max-w-xs items-center gap-3 text-[14px] font-medium">
            {t.zoom}
            <input type="range" min={1} max={4} step={0.05} value={view.zoom} onChange={(e) => setView((v) => ({ ...v, zoom: Number(e.target.value) }))} className="flex-1 accent-teal-700" />
          </label>
        </div>
      )}
      <div className={`flex flex-wrap gap-2 ${source ? "justify-center" : ""}`}>
        {/* The camera button only helps on phones and tablets. */}
        <label className={`${pick} hidden bg-teal-700 text-white ring-teal-700 pointer-coarse:inline-block`}>
          {t.take}
          <input type="file" accept="image/*" capture="user" onChange={choose} className="sr-only" />
        </label>
        <label className={`${pick} bg-white text-teal-800 ring-line hover:bg-teal-50`}>
          {source ? t.change : t.choose}
          <input type="file" accept="image/*" required={required && !source} onChange={choose} className="sr-only" />
        </label>
        {source && (
          <button type="button" onClick={() => { setSource(null); setValue(""); }} className={`${pick} bg-white text-muted ring-line hover:bg-paper`}>{t.remove}</button>
        )}
      </div>
      {shown && <p role="alert" className="text-[13px] font-medium text-red-700">{shown}</p>}
      {source && (
        <>
          <input type="hidden" name="photo" value={value} />
          <Check name="consentPhoto" required>{consent}</Check>
        </>
      )}
    </div>
  );
}
