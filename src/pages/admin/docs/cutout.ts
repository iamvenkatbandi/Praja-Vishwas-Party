import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import type { InferenceSession } from "onnxruntime-web/wasm";

/*
 * Cuts a person out of a photo, in the browser: the photo is not sent anywhere.
 * The model is MODNet (github.com/ZHKKKe/MODNet, Apache 2.0), as converted at huggingface.co/Xenova/modnet. It is loaded
 * only when the first photo is cut.
 */

/** The person without the background, the part of the canvas they fill, and where the head is: its middle and its height down to the neck. */
export interface Cutout { canvas: HTMLCanvasElement; box: { x: number; y: number; w: number; h: number }; head: { x: number; h: number } | null }

let session: Promise<InferenceSession> | null = null;
const load = async () => {
  const ort = await import("onnxruntime-web/wasm");
  ort.env.wasm.wasmPaths = { wasm: wasmUrl };
  ort.env.wasm.numThreads = 1; // more need headers that this site does not send
  return ort.InferenceSession.create("/birthday/modnet.onnx", { executionProviders: ["wasm"] });
};

const canvasOf = (w: number, h: number) => {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return { cv, ctx: cv.getContext("2d", { willReadFrequently: true })! };
};

/** The share of see-through pixels, 0 to 1. */
function clearShare({ data }: ImageData) {
  let n = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 20) n++;
  return n / (data.length / 4);
}

/** The neck is the narrowest row between the head and the shoulders. Null when there is none, as with long hair or a covered head. */
function headOf(rows: { from: number; to: number }[], top: number, bottom: number) {
  const width = (y: number) => rows[y].to - rows[y].from + 1;
  let [widest, neck] = [top, -1];
  for (let y = top; y <= bottom; y++) {
    if (neck < 0 && width(y) > width(widest)) widest = y;
    if (width(y) < width(widest) * 0.86 && (neck < 0 || width(y) < width(neck))) neck = y;
    if (neck < 0 || width(y) <= width(neck) * 1.35) continue;
    // A head is about as tall as it is wide. A flatter shape on top is a bun or a cap: look further down.
    if (neck - top > width(widest) * 0.85) return { x: (rows[widest].from + rows[widest].to) / 2, h: neck - top };
    [widest, neck] = [y, -1];
  }
  return null;
}

/** Null when no person was found. */
export async function cutOut(photo: HTMLCanvasElement): Promise<Cutout | null> {
  const { cv, ctx } = canvasOf(photo.width, photo.height);
  ctx.drawImage(photo, 0, 0);
  const whole = ctx.getImageData(0, 0, cv.width, cv.height);
  // A photo that already comes without its background is used as it is.
  if (clearShare(whole) < 0.05) {
    const k = 512 / Math.min(photo.width, photo.height);
    const [w, h] = [photo.width, photo.height].map((x) => Math.min(1536, Math.max(32, Math.round((x * k) / 32) * 32)));
    const small = canvasOf(w, h);
    small.ctx.imageSmoothingQuality = "high";
    small.ctx.fillStyle = "#fff";
    small.ctx.fillRect(0, 0, w, h);
    small.ctx.drawImage(photo, 0, 0, w, h);
    const px = small.ctx.getImageData(0, 0, w, h);
    const input = new Float32Array(w * h * 3);
    for (let i = 0; i < w * h; i++) for (let ch = 0; ch < 3; ch++) input[ch * w * h + i] = px.data[i * 4 + ch] / 127.5 - 1;
    const ort = await import("onnxruntime-web/wasm");
    session ??= load().catch((e) => {
      session = null; // so that the next photo tries again
      throw e;
    });
    const s = await session;
    const out = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, h, w]) });
    const matte = out[s.outputNames[0]].data as Float32Array;
    for (let i = 0; i < w * h; i++) px.data[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, matte[i])) * 255);
    small.ctx.putImageData(px, 0, 0);
    ctx.globalCompositeOperation = "destination-in";
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(small.cv, 0, 0, cv.width, cv.height);
    ctx.globalCompositeOperation = "source-over";
  }

  // The part the person fills, measured on a small copy. Loose specks do not count.
  const k = 300 / Math.max(cv.width, cv.height);
  const m = canvasOf(Math.max(1, Math.round(cv.width * k)), Math.max(1, Math.round(cv.height * k)));
  m.ctx.drawImage(cv, 0, 0, m.cv.width, m.cv.height);
  const { data, width: mw, height: mh } = m.ctx.getImageData(0, 0, m.cv.width, m.cv.height);
  const cols = new Array<number>(mw).fill(0);
  const rows = new Array<number>(mh).fill(0);
  const spans = rows.map(() => ({ from: mw, to: 0 }));
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) if (data[(y * mw + x) * 4 + 3] > 128) {
    cols[x]++;
    rows[y]++;
    spans[y].from = Math.min(spans[y].from, x);
    spans[y].to = Math.max(spans[y].to, x);
  }
  const span = (a: number[]) => [a.findIndex((n) => n > 2), a.findLastIndex((n) => n > 2)];
  const [[x0, x1], [y0, y1]] = [span(cols), span(rows)];
  if (x0 < 0 || y0 < 0 || (x1 - x0) * (y1 - y0) < mw * mh * 0.03) return null;
  const box = { x: x0 / k, y: y0 / k, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k };

  const head = headOf(spans, y0, y1);

  // Where the photo itself ends in the middle of a shoulder, the edge fades instead of ending in a straight line.
  const soft = box.w * 0.07;
  ctx.globalCompositeOperation = "destination-out";
  for (const [touches, from, to] of [[x0 === 0, 0, soft], [x1 === mw - 1, cv.width, cv.width - soft]] as const) {
    if (!touches) continue;
    const g = ctx.createLinearGradient(from, 0, to, 0);
    g.addColorStop(0, "#000");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(from, to), 0, soft, cv.height);
  }
  ctx.globalCompositeOperation = "source-over";
  return { canvas: cv, box, head: head && { x: head.x / k, h: head.h / k } };
}
