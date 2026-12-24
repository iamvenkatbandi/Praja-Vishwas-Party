import type { VideoLine, VideoSettings } from "@/lib/types";
import { TELUGU_SANS, TELUGU_SERIF, SANS, colors, ensureFonts, loadImage, roundRect, wrap } from "../docs/canvas";
import { RATE, mixTrack } from "./audio";

/* Draws the video frame by frame on a canvas and packs it, with the voice, into an MP4. All in the browser. */

export const FPS = 24;
export const sizes = { vertical: [1080, 1920], square: [1080, 1080] } as const;
const LEAD = 0.4;
const PAUSE = 0.38;
const END_CARD = 2.8;

/** Where the studio man's face sits in his picture (832 x 1472); the lip service gets this square. */
const FACE = { x: 136, y: 40, size: 560 };

export type Look = VideoSettings & { own?: { blob: Blob; isVideo: boolean }; /** At least one line is spoken by an AI voice. */ aiVoice: boolean };
type Shot = { start: number; end: number; line: number };
type Picture = { source: CanvasImageSource; width: number; height: number };
/** Gives the picture for a moment inside a shot. */
type Scene = { frame(shot: number, t: number): Promise<Picture>; focusY: number; close(): void };

/** The words on the AI label. Empty only for real footage with a real person's voice: nothing in it is AI-made. */
export function labelOf(v: Pick<Look, "presenter" | "realFootage" | "aiVoice">) {
  if (v.presenter !== "own" || !v.realFootage) return "AI-GENERATED VIDEO";
  return v.aiVoice ? "AI-GENERATED VOICE" : "";
}
const labelTelugu = (v: Look) => (v.presenter === "own" && v.realFootage ? "ఈ గొంతు AI తో తయారు చేసింది" : "ఇది AI తో తయారు చేసిన వీడియో");
/** Height of the label band: the top 10% of the picture. */
const bandOf = (v: Look, H: number) => (labelOf(v) ? Math.ceil(H * 0.1) : 0);

/* ---------- Pictures ---------- */

export async function openClip(blob: Blob, width?: number) {
  const { Input, BlobSource, ALL_FORMATS, CanvasSink } = await import("mediabunny");
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track || !(await track.canDecode())) throw new Error("This browser cannot read that video clip. Use an MP4 clip in Chrome or Edge.");
  const seconds = await track.computeDuration();
  const sink = new CanvasSink(track, { poolSize: 4, ...(width ? { width } : {}) });
  type Wrapped = { canvas: HTMLCanvasElement | OffscreenCanvas; timestamp: number };
  let it: AsyncGenerator<Wrapped, void, unknown> | null = null;
  let current: Wrapped | null = null;
  let next: Wrapped | null = null;
  const pull = async () => {
    const r = await it!.next();
    return r.done ? null : r.value;
  };
  return {
    seconds,
    /** The picture at a time. Fast when times go forward; going back starts reading again. */
    async at(t: number): Promise<Picture> {
      if (!it || (current && t < current.timestamp - 1e-3)) {
        await it?.return();
        it = sink.canvases(Math.max(0, t)) as AsyncGenerator<Wrapped, void, unknown>;
        current = await pull();
        next = await pull();
      }
      while (next && next.timestamp <= t + 1e-3) {
        current = next;
        next = await pull();
      }
      if (!current) throw new Error("The video clip is empty.");
      return { source: current.canvas, width: current.canvas.width, height: current.canvas.height };
    },
    close() {
      void it?.return();
      input.dispose();
    },
  };
}

async function asset(path: string) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Could not load ${path}`);
  return res.blob();
}

async function maskedScene(): Promise<Scene> {
  // The third clip has the biggest hand movement, so it comes less often.
  const order = [0, 1, 2, 1, 0, 1];
  const clips = await Promise.all([1, 2, 3].map(async (n) => openClip(await asset(`/studio/masked-${n}.webm`))));
  // Each clip goes on from where it stopped the last time it was shown.
  const from = [0, 0, 0.4];
  let shown = -1;
  let base = 0;
  let lastT = 0;
  return {
    focusY: 0.3,
    async frame(shot, t) {
      const k = order[shot % order.length];
      if (shot !== shown) {
        if (shown >= 0) from[order[shown % order.length]] = base + lastT;
        shown = shot;
        base = from[k];
      }
      lastT = t;
      return clips[k].at((base + t) % clips[k].seconds);
    },
    close: () => clips.forEach((c) => c.close()),
  };
}

/** The square of the studio man's picture that the lip service animates. */
export async function studioFace(): Promise<Blob> {
  const img = await loadImage("/studio/studio-man.jpg");
  const cv = document.createElement("canvas");
  cv.width = cv.height = 512;
  cv.getContext("2d")!.drawImage(img, FACE.x, FACE.y, FACE.size, FACE.size, 0, 0, 512, 512);
  return new Promise((resolve, reject) => cv.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make the picture"))), "image/png"));
}

/** The studio man: his picture, with the moving face laid over it and its edges blended away. */
async function studioScene(talk: (Blob | null)[]): Promise<Scene> {
  const img = await loadImage("/studio/studio-man.jpg");
  const clips = await Promise.all(talk.map((b) => (b ? openClip(b, FACE.size) : null)));
  const cv = document.createElement("canvas");
  cv.width = img.naturalWidth;
  cv.height = img.naturalHeight;
  const g = cv.getContext("2d")!;
  const face = document.createElement("canvas");
  face.width = face.height = FACE.size;
  const f = face.getContext("2d")!;
  const edge = 46;
  return {
    focusY: 0.12,
    async frame(shot, t) {
      g.drawImage(img, 0, 0);
      const clip = clips[shot];
      if (clip) {
        const p = await clip.at(Math.min(t, clip.seconds - 0.02));
        f.globalCompositeOperation = "copy";
        f.drawImage(p.source, 0, 0, FACE.size, FACE.size);
        f.globalCompositeOperation = "destination-in";
        for (const [x1, y1] of [[1, 0], [0, 1]]) {
          const grad = f.createLinearGradient(0, 0, x1 * FACE.size, y1 * FACE.size);
          grad.addColorStop(0, "transparent");
          grad.addColorStop(edge / FACE.size, "#000");
          grad.addColorStop(1 - edge / FACE.size, "#000");
          grad.addColorStop(1, "transparent");
          f.fillStyle = grad;
          f.fillRect(0, 0, FACE.size, FACE.size);
        }
        g.drawImage(face, FACE.x, FACE.y);
      }
      return { source: cv, width: cv.width, height: cv.height };
    },
    close: () => clips.forEach((c) => c?.close()),
  };
}

async function ownScene(own: Look["own"]): Promise<Scene> {
  if (!own) throw new Error("Choose your picture or clip first.");
  if (!own.isVideo) {
    const img = await createImageBitmap(own.blob);
    // Tall photos of people have the face near the top.
    return { focusY: img.height > img.width ? 0.15 : 0.4, frame: async () => ({ source: img, width: img.width, height: img.height }), close: () => img.close() };
  }
  const clip = await openClip(own.blob);
  let base = 0;
  let shown = -1;
  let lastT = 0;
  return {
    focusY: 0.4,
    async frame(shot, t) {
      if (shot !== shown) {
        if (shown >= 0) base += lastT + 1 / FPS;
        shown = shot;
      }
      lastT = t;
      return clip.at((base + t) % clip.seconds);
    },
    close: () => clip.close(),
  };
}

function openScene(look: Look, talk: (Blob | null)[]) {
  return look.presenter === "masked" ? maskedScene() : look.presenter === "studio" ? studioScene(talk) : ownScene(look.own);
}

/* ---------- Words on the picture ---------- */

/** Splits a long line into captions of a readable length, at commas and full stops where it can. */
export function captions(text: string, max = 62): string[] {
  const out: string[] = [];
  for (const piece of text.split(/(?<=[.!?।,;])\s+/)) {
    for (const word of piece.split(/\s+/).filter(Boolean)) {
      const last = out[out.length - 1];
      if (last !== undefined && `${last} ${word}`.length <= max) out[out.length - 1] = `${last} ${word}`.trim();
      else out.push(word);
    }
    // A new sentence starts a new caption once the last one is long enough.
    if (out.length && out[out.length - 1].length > max * 0.55) out.push("");
  }
  return out.filter(Boolean);
}

/** The caption showing at a point (0 to 1) of a line; longer captions stay longer. */
function captionAt(parts: string[], p: number) {
  const total = parts.reduce((n, c) => n + c.length, 0);
  let seen = 0;
  for (const c of parts) {
    seen += c.length;
    if (p <= seen / total) return c;
  }
  return parts[parts.length - 1] || "";
}

function drawLabel(g: CanvasRenderingContext2D, W: number, H: number, look: Look) {
  const h = bandOf(look, H);
  if (!h) return;
  g.fillStyle = colors.teal950;
  g.fillRect(0, 0, W, h);
  g.fillStyle = colors.gold500;
  g.fillRect(0, h - 5, W, 5);
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const s = h / 192;
  g.fillStyle = "#fff";
  g.font = `700 ${Math.max(34, 54 * s)}px ${SANS}`;
  g.fillText(labelOf(look), W / 2, h * 0.5);
  g.fillStyle = colors.gold400;
  g.font = `600 ${Math.max(26, 38 * s)}px ${TELUGU_SANS}`;
  g.fillText(labelTelugu(look), W / 2, h * 0.82);
}

/** Wraps text into lines of about the same length, so no word is left alone on the last line. */
function wrapEven(g: CanvasRenderingContext2D, text: string, max: number) {
  let lines = wrap(g, text, max);
  const n = lines.length;
  for (let w = max - 30; n > 1 && w > max / 2; w -= 30) {
    const next = wrap(g, text, w);
    if (next.length > n) break;
    lines = next;
  }
  return lines;
}

function drawCaption(g: CanvasRenderingContext2D, W: number, H: number, te: string, en: string) {
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const max = W - 190;
  g.font = `700 54px ${TELUGU_SANS}`;
  const lines = te ? wrapEven(g, te, max) : [];
  const teW = Math.max(0, ...lines.map((l) => g.measureText(l).width));
  g.font = `600 33px ${SANS}`;
  const sub = en ? wrapEven(g, en, max) : [];
  const enW = Math.max(0, ...sub.map((l) => g.measureText(l).width));
  if (!lines.length && !sub.length) return;
  const h = 40 + lines.length * 80 + (sub.length ? sub.length * 46 + 10 : 0) + 18;
  const w = Math.max(teW, enW) + 84;
  // Above the buttons and caption that Instagram and YouTube lay over the bottom of a vertical video.
  const bottom = H > W ? H - 330 : H - 60;
  const y = bottom - h;
  g.fillStyle = "rgba(5,43,45,0.86)";
  roundRect(g, (W - w) / 2, y, w, h, 26);
  g.fill();
  g.fillStyle = "#fff";
  g.font = `700 54px ${TELUGU_SANS}`;
  lines.forEach((l, i) => g.fillText(l, W / 2, y + 86 + i * 80));
  g.fillStyle = colors.gold400;
  g.font = `600 33px ${SANS}`;
  sub.forEach((l, i) => g.fillText(l, W / 2, y + 40 + lines.length * 80 + 42 + i * 46));
}

function drawEndCard(g: CanvasRenderingContext2D, W: number, H: number, look: VideoSettings, mark: HTMLImageElement) {
  const grad = g.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, Math.max(W, H) * 0.7);
  grad.addColorStop(0, colors.teal700);
  grad.addColorStop(1, colors.teal950);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const size = H > W ? 420 : 300;
  const top = H > W ? H * 0.27 : H * 0.17;
  g.save();
  roundRect(g, (W - size) / 2, top, size, size, 40);
  g.clip();
  g.drawImage(mark, (W - size) / 2, top, size, size);
  g.restore();
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  let y = top + size + 150;
  const text = (t: string, font: string, color: string, step: number) => {
    if (!t) return;
    g.font = font;
    g.fillStyle = color;
    for (const l of wrap(g, t, W - 140)) {
      g.fillText(l, W / 2, y);
      y += step;
    }
    y += 24;
  };
  text(look.endTitle, `700 104px ${TELUGU_SERIF}`, "#fff", 130);
  text(look.endText, `600 46px ${TELUGU_SANS}`, "#fff", 70);
  text(look.endAction, `700 46px ${TELUGU_SANS}`, colors.gold400, 70);
}

function drawPicture(g: CanvasRenderingContext2D, W: number, H: number, top: number, p: Picture, focusY: number, zoom: number) {
  // The label covers the top of the frame, so the picture fills the part under it.
  const h = H - top;
  const k = Math.max(W / p.width, h / p.height) * zoom;
  const sw = W / k;
  const sh = h / k;
  g.drawImage(p.source, (p.width - sw) / 2, (p.height - sh) * focusY, sw, sh, 0, top, W, h);
}

/** Shots change size a little from line to line, like a real edit, and move in slowly. */
const zoomOf = (look: VideoSettings, shot: number, t: number) => (look.presenter === "own" && !look.realFootage ? 1 : shot % 2 ? 1.1 : 1) * (look.presenter === "own" ? 1 : 1 + Math.min(t, 8) * 0.004);

/** One still, for the preview while writing. */
export async function preview(canvas: HTMLCanvasElement, look: Look, line: Pick<VideoLine, "te" | "en"> | "end", shot: number, alive: () => boolean) {
  const [W, H] = sizes[look.format];
  await ensureFonts();
  const g = Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d")!;
  if (line === "end") {
    drawEndCard(g, W, H, look, await loadImage("/brand/mark.png"));
  } else {
    g.fillStyle = colors.teal900;
    g.fillRect(0, 0, W, H);
    if (look.presenter !== "own" || look.own) {
      const scene = await openScene(look, []);
      try {
        const p = await scene.frame(shot, 0);
        drawPicture(g, W, H, bandOf(look, H), p, scene.focusY, zoomOf(look, shot, 0));
      } finally {
        scene.close();
      }
    }
    drawCaption(g, W, H, captions(line.te)[0] || "", line.en);
  }
  drawLabel(g, W, H, look);
  if (!alive()) return;
  canvas.width = W;
  canvas.height = H;
  canvas.getContext("2d")!.drawImage(g.canvas, 0, 0);
}

/* ---------- The video ---------- */

export type Made = { blob: Blob; seconds: number; shareable: boolean };

/**
 * Makes the whole video.
 * lines and sounds go together, one sound per line; talk has the studio man's clip for each line.
 */
export async function makeVideo(o: {
  title: string;
  look: Look;
  lines: VideoLine[];
  sounds: Float32Array[];
  talk: (Blob | null)[];
  onProgress: (part: number) => void;
  signal: AbortSignal;
}): Promise<Made> {
  const { look, lines, sounds } = o;
  const [W, H] = sizes[look.format];
  const mb = await import("mediabunny");
  await ensureFonts();
  const mark = await loadImage("/brand/mark.png");

  let t = LEAD;
  const starts = sounds.map((s) => {
    const at = t;
    t += s.length / RATE + PAUSE;
    return at;
  });
  const speechEnd = t - PAUSE + 0.35;
  const seconds = speechEnd + (look.endCard ? END_CARD : 0.4);
  const shots: Shot[] = lines.map((_, i) => ({ line: i, start: i ? starts[i] - 0.12 : 0, end: i + 1 < lines.length ? starts[i + 1] - 0.12 : look.endCard ? speechEnd : seconds }));
  const parts = lines.map((l) => captions(l.te));

  // Instagram, YouTube and WhatsApp want H.264 with AAC sound.
  const videoOptions = { width: W, height: H, bitrate: 7_000_000 };
  const shareable = await mb.canEncodeVideo("avc", videoOptions);
  const codec = shareable ? "avc" : await mb.getFirstEncodableVideoCodec(["vp9", "vp8", "av1"], videoOptions);
  if (!codec) throw new Error("This browser cannot make videos. Open the control room in Chrome or Edge on a computer.");
  if (!(await mb.canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: RATE, bitrate: 160_000 }))) (await import("@mediabunny/aac-encoder")).registerAacEncoder();

  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const g = canvas.getContext("2d", { alpha: false })!;
  const target = new mb.BufferTarget();
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const video = new mb.CanvasSource(canvas, { codec, bitrate: videoOptions.bitrate });
  const audio = new mb.AudioBufferSource({ codec: "aac", bitrate: 160_000 });
  output.addVideoTrack(video, { frameRate: FPS });
  output.addAudioTrack(audio);
  output.setMetadataTags({ title: o.title, artist: look.madeBy, comment: [labelOf(look), look.madeBy && `Made by ${look.madeBy}`].filter(Boolean).join(". ") });

  const scene = await openScene(look, o.talk);
  try {
    await output.start();
    const sound = audio.add(mixTrack(sounds.map((s, i) => ({ at: starts[i], sound: s })), seconds)).then(() => audio.close());
    // If drawing stops first (for example on Cancel), a late sound error must not go unhandled.
    sound.catch(() => undefined);
    const frames = Math.round(seconds * FPS);
    for (let n = 0; n < frames; n++) {
      if (o.signal.aborted) throw new DOMException("Cancelled", "AbortError");
      const now = n / FPS;
      if (look.endCard && now >= speechEnd) {
        drawEndCard(g, W, H, look, mark);
      } else {
        const k = shots.findLastIndex((s) => s.start <= now);
        const shot = shots[k];
        // The lips start with the sound; before that the clip waits on its first picture.
        const into = look.presenter === "studio" ? Math.max(0, now - starts[k]) : now - shot.start;
        const p = await scene.frame(k, into);
        g.fillStyle = "#000";
        g.fillRect(0, 0, W, H);
        drawPicture(g, W, H, bandOf(look, H), p, scene.focusY, zoomOf(look, k, now - shot.start));
        const length = sounds[k].length / RATE;
        if (now >= starts[k] - 0.1 && now <= starts[k] + length + 0.3) drawCaption(g, W, H, captionAt(parts[k], (now - starts[k]) / length), lines[k].en);
      }
      drawLabel(g, W, H, look);
      await video.add(now, 1 / FPS);
      if (n % 6 === 0) {
        o.onProgress(n / frames);
        await new Promise((r) => setTimeout(r));
      }
    }
    video.close();
    await sound;
    await output.finalize();
  } catch (e) {
    if (output.state !== "finalized" && output.state !== "canceled") await output.cancel().catch(() => undefined);
    throw e;
  } finally {
    scene.close();
  }
  return { blob: new Blob([target.buffer!], { type: "video/mp4" }), seconds, shareable };
}
