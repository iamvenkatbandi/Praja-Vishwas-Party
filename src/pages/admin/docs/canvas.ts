/* Shared drawing helpers for the membership card and the letterhead. Both are drawn on a canvas, so
 * the preview on screen and the downloaded file are the same picture, and Telugu text is shaped by the browser. */

export const SANS = `"Inter Variable", "Noto Sans Telugu Variable", ui-sans-serif, system-ui, sans-serif`;
export const SERIF = `"Fraunces Variable", "Noto Serif Telugu Variable", Georgia, serif`;
/**
 * The party name in capitals. Fraunces at large sizes switches to its display cut, whose "J" curls below the line
 * and looks unlike the other letters. This is Fraunces fixed at a text size (opsz 48, bold, no "wonky" letters).
 */
export const WORDMARK = `"PVP Wordmark", ${SERIF}`;
export const TELUGU_SANS = `"Noto Sans Telugu Variable", "Inter Variable", sans-serif`;
export const TELUGU_SERIF = `"Noto Serif Telugu Variable", "Fraunces Variable", serif`;

export const colors = {
  teal950: "#052b2d",
  teal900: "#073c3f",
  teal800: "#0a5457",
  teal700: "#0c676b",
  teal600: "#0f7c80",
  teal100: "#dcefef",
  teal50: "#f0f8f8",
  gold600: "#c98d12",
  gold500: "#e8a824",
  gold400: "#f0bd4f",
  gold100: "#fbefd2",
  ink: "#0f2324",
  muted: "#4a5f60",
  line: "#d9e5e5",
};

let fontsReady: Promise<unknown> | null = null;
/** Waits until the party fonts (with their Telugu letters) are loaded, so the first drawing is not in a fallback font. */
export function ensureFonts() {
  if (typeof document === "undefined" || !document.fonts) return Promise.resolve();
  const sample = "Aa1 ప్రజా విశ్వాస్";
  const wordmark = async () => {
    const face = new FontFace("PVP Wordmark", "url(/brand/pvp-wordmark.woff2)", { weight: "700" });
    document.fonts.add(await face.load());
  };
  return (fontsReady ??= Promise.all([
    wordmark().catch(() => {}),
    ...[
      `400 20px "Inter Variable"`, `600 20px "Inter Variable"`, `700 20px "Inter Variable"`,
      `600 20px "Fraunces Variable"`, `700 20px "Fraunces Variable"`,
      `400 20px "Noto Sans Telugu Variable"`, `600 20px "Noto Sans Telugu Variable"`, `700 20px "Noto Sans Telugu Variable"`,
      `600 20px "Noto Serif Telugu Variable"`, `700 20px "Noto Serif Telugu Variable"`,
    ].map((f) => document.fonts.load(f, sample).catch(() => [])),
  ]));
}

const images = new Map<string, Promise<HTMLImageElement>>();
export function loadImage(src: string) {
  let p = images.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        images.delete(src); // so that the next try loads it again
        reject(new Error(`Could not load ${src}`));
      };
      img.src = src;
    });
    images.set(src, p);
  }
  return p;
}

const silhouettes = new Map<string, HTMLCanvasElement>();
/** The party mark in one colour with its teal square removed, for watermarks. */
export function markSilhouette(mark: HTMLImageElement, color: string) {
  const key = `${mark.src}|${color}`;
  const hit = silhouettes.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = mark.naturalWidth;
  cv.height = mark.naturalHeight;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(mark, 0, 0);
  const img = ctx.getImageData(0, 0, cv.width, cv.height);
  const d = img.data;
  const [r0, g0, b0] = [d[0], d[1], d[2]]; // the background colour, from the corner
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.abs(d[i] - r0) + Math.abs(d[i + 1] - g0) + Math.abs(d[i + 2] - b0);
    d[i + 3] = dist < 60 ? 0 : dist < 120 ? Math.round(((dist - 60) / 60) * 255) : 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, cv.width, cv.height);
  silhouettes.set(key, cv);
  return cv;
}

/** Uses the largest font size (down to min) at which the text fits the width. Returns the text, shortened if it still does not fit. */
export function fitFont(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, weight: number, size: number, min: number, family: string) {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (s > min && ctx.measureText(text).width > maxWidth) {
    s -= 1;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  return fit(ctx, text, maxWidth);
}

/** Cuts a word longer than the line, after a hyphen or slash where there is one. Returns what is left. */
function cutLong(ctx: CanvasRenderingContext2D, line: string, maxWidth: number, out: string[]) {
  while (ctx.measureText(line).width > maxWidth && line.length > 1) {
    let cut = line.length - 1;
    while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxWidth) cut--;
    const soft = Math.max(line.lastIndexOf("-", cut - 1), line.lastIndexOf("/", cut - 1));
    if (soft > 0) cut = soft + 1;
    out.push(line.slice(0, cut));
    line = line.slice(cut);
  }
  return line;
}

/** Breaks text into lines that fit the width. Keeps the line breaks the writer typed. */
export function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/(\s+)/).filter((w) => w.length);
    let line = "";
    for (const w of words) {
      const next = line + w;
      if (!line || ctx.measureText(next).width <= maxWidth) {
        line = next;
        // A single word longer than the line is cut where it has to be.
        line = cutLong(ctx, line, maxWidth, out);
        continue;
      }
      out.push(line.trimEnd());
      line = /^\s+$/.test(w) ? "" : w;
      line = cutLong(ctx, line, maxWidth, out);
    }
    out.push(line.trimEnd());
  }
  return out;
}

/** Shortens text with an ellipsis so it fits the width. */
export function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxWidth) t = t.slice(0, -1);
  return t + "…";
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function toBlob(canvas: HTMLCanvasElement, type = "image/png", quality?: number) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make the image"))), type, quality));
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A safe file name from free text. */
export const fileSafe = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60) || "file";

export function fmtLongDate(iso: string, month: "long" | "short" = "long") {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00+05:30`) : new Date(iso);
  return d.toLocaleDateString("en-IN", { day: "numeric", month, year: "numeric", timeZone: "Asia/Kolkata" });
}
