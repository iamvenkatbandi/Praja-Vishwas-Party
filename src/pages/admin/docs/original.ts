import { RATE } from "../studio/audio";
import { openClip } from "../studio/render";
import type { CardShape } from "./factCard";
import type { FactCard } from "./factBrush";
import { evidence, type Showing } from "./evidence";
import type { Lang } from "./letter-lang";

/*
 * The original clipping, photo, video or audio, opened from the computer of the person making the release. It is read and
 * drawn in the browser only and is never sent anywhere.
 */

export type Original = { name: string; blob: Blob } & (
  | { kind: "image"; image: HTMLImageElement; w: number; h: number }
  | { kind: "video"; w: number; h: number; seconds: number }
  | { kind: "audio"; seconds: number }
);

/** Longer pieces make files too big to share and to hold in the browser's memory. */
export const LONGEST = 300;
const FPS = 25;
/** Bars of loudness per second of sound. */
const PEAKS = 20;

const problem = (text: string) => Object.assign(new Error(text), { forPerson: true });
/** The words of an error that was written for the person, or null. */
export const forPerson = (e: unknown) => (e instanceof Error && (e as { forPerson?: boolean }).forPerson ? e.message : null);

/** Of a video sent in as audio, only the sound is used. */
export const asAudio = (o: Original): Original => (o.kind === "video" ? { kind: "audio", name: o.name, blob: o.blob, seconds: o.seconds } : o);

async function openInput(blob: Blob) {
  const { Input, BlobSource, ALL_FORMATS } = await import("mediabunny");
  return new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
}

async function openImage(file: File): Promise<Original> {
  const image = new Image();
  const url = URL.createObjectURL(file);
  image.src = url;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw problem("That file could not be opened as a picture. Use a JPG or PNG.");
  }
  return { kind: "image", name: file.name, blob: file, image, w: image.naturalWidth, h: image.naturalHeight };
}

export async function openOriginal(file: File): Promise<Original> {
  if (file.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(file.name)) return openImage(file);
  const input = await openInput(file);
  try {
    const video = await input.getPrimaryVideoTrack().catch(() => {
      throw problem("That file could not be opened. Use JPG or PNG for a picture, MP4 for a video, and MP3, M4A or a WhatsApp voice note for audio.");
    });
    if (video) {
      if (!(await video.canDecode())) throw problem("This browser cannot read that video. Open the control room in Chrome or Edge, or save the video as MP4 (H.264) first.");
      return { kind: "video", name: file.name, blob: file, w: await video.getDisplayWidth(), h: await video.getDisplayHeight(), seconds: await video.computeDuration() };
    }
    const audio = await input.getPrimaryAudioTrack();
    if (!audio || !(await audio.canDecode())) throw problem("This browser cannot read that audio. Save it as MP3 or M4A and try again.");
    return { kind: "audio", name: file.name, blob: file, seconds: await audio.computeDuration() };
  } finally {
    input.dispose();
  }
}

/** The sound of a video or audio between two times, or null when it has none. */
export async function soundOf(blob: Blob, from: number, to: number): Promise<AudioBuffer | null> {
  const { AudioBufferSink } = await import("mediabunny");
  const input = await openInput(blob);
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) return null;
    if (!(await track.canDecode())) throw problem("This browser cannot read the sound of that file. Save it as MP4 or MP3 and try again.");
    let out: AudioBuffer | null = null;
    for await (const { buffer, timestamp } of new AudioBufferSink(track).buffers(from, to)) {
      out ??= new AudioBuffer({ length: Math.ceil((to - from) * buffer.sampleRate), numberOfChannels: Math.min(2, buffer.numberOfChannels), sampleRate: buffer.sampleRate });
      const at = Math.round((timestamp - from) * out.sampleRate);
      for (let ch = 0; ch < out.numberOfChannels; ch++) {
        const piece = buffer.getChannelData(Math.min(ch, buffer.numberOfChannels - 1));
        const skip = Math.max(0, -at);
        if (at + skip < out.length && skip < piece.length) out.getChannelData(ch).set(piece.subarray(skip, skip + out.length - Math.max(0, at)), Math.max(0, at));
      }
    }
    if (!out || out.sampleRate === RATE) return out;
    const ctx = new OfflineAudioContext(out.numberOfChannels, Math.ceil(out.duration * RATE), RATE);
    const source = new AudioBufferSourceNode(ctx, { buffer: out });
    source.connect(ctx.destination);
    source.start();
    return await ctx.startRendering();
  } finally {
    input.dispose();
  }
}

/** Loudness from start to end, 0 to 1, the loudest moment being 1. */
export function peaksOf(sound: AudioBuffer): number[] {
  const x = sound.getChannelData(0);
  const hop = Math.floor(sound.sampleRate / PEAKS);
  const out: number[] = [];
  for (let i = 0; i < x.length; i += hop) {
    let e = 0;
    const end = Math.min(x.length, i + hop);
    for (let j = i; j < end; j++) e += x[j] * x[j];
    out.push(Math.sqrt(e / (end - i)));
  }
  const top = Math.max(1e-4, ...out);
  return out.map((v) => Math.sqrt(v / top));
}

export type Part = { from: number; to: number };
export type Ready = { showing: Showing; source: CanvasImageSource | null };

export async function prepare(o: Original, { from, to }: Part): Promise<Ready> {
  if (o.kind === "image") return { showing: { kind: "image", w: o.w, h: o.h }, source: o.image };
  if (o.kind === "audio") {
    const sound = await soundOf(o.blob, from, to);
    if (!sound) throw problem("There is no sound in this part of the file.");
    return { showing: { kind: "audio", peaks: peaksOf(sound), seconds: to - from }, source: null };
  }
  const clip = await openClip(o.blob);
  try {
    // A moment in, because many videos open on a black picture.
    const { source } = await clip.at(from + Math.min(1, (to - from) / 2));
    return { showing: { kind: "video", w: o.w, h: o.h }, source: await createImageBitmap(source as ImageBitmapSource) };
  } finally {
    clip.close();
  }
}

/** The file is read again only when it or the chosen part changes, not on every letter typed. */
let last: { key: string; blob: Blob; ready: Promise<Ready> } | null = null;

/** The release as a still picture, with the original in it. Of a video or audio, the part from one time to another is used. */
export async function originalPicture(card: FactCard, lang: Lang, shape: CardShape, original: Original, part: Part, draft: boolean) {
  const key = `${original.kind}:${part.from}:${part.to}`;
  if (last?.blob !== original.blob || last.key !== key) last = { key, blob: original.blob, ready: prepare(original, part) };
  const { showing, source } = await last.ready;
  const picture = await evidence(card, lang, shape, showing, draft);
  return { canvas: picture.paint(source, showing.kind === "audio" ? showing.seconds * 0.35 : 0), cut: picture.cut };
}

/** The whole release as an MP4: the original plays inside the template, with its own sound. */
export async function originalVideo(o: {
  card: FactCard;
  lang: Lang;
  shape: CardShape;
  draft: boolean;
  original: Extract<Original, { kind: "video" | "audio" }>;
  from: number;
  to: number;
  onProgress: (part: number) => void;
  signal: AbortSignal;
}): Promise<Blob> {
  const { original, from } = o;
  const seconds = Math.min(o.to - from, LONGEST);
  const sound = await soundOf(original.blob, from, from + seconds);
  if (original.kind === "audio" && !sound) throw problem("There is no sound in this part of the file.");
  const showing: Showing = original.kind === "video" ? { kind: "video", w: original.w, h: original.h } : { kind: "audio", peaks: sound ? peaksOf(sound) : [0], seconds };
  const picture = await evidence(o.card, o.lang, o.shape, showing, o.draft);
  const { canvas } = picture;

  const mb = await import("mediabunny");
  // WhatsApp, Instagram and YouTube want H.264 with AAC sound.
  const options = { width: canvas.width, height: canvas.height, bitrate: original.kind === "video" ? 5_000_000 : 1_800_000 };
  const codec = (await mb.canEncodeVideo("avc", options)) ? "avc" : await mb.getFirstEncodableVideoCodec(["vp9", "vp8", "av1"], options);
  if (!codec) throw problem("This browser cannot make videos. Open the control room in Chrome or Edge on a computer.");
  if (sound && !(await mb.canEncodeAudio("aac", { numberOfChannels: sound.numberOfChannels, sampleRate: RATE, bitrate: 128_000 }))) (await import("@mediabunny/aac-encoder")).registerAacEncoder();
  const target = new mb.BufferTarget();
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const video = new mb.CanvasSource(canvas, { codec, bitrate: options.bitrate });
  output.addVideoTrack(video, { frameRate: FPS });
  const audio = sound && new mb.AudioBufferSource({ codec: "aac", bitrate: 128_000 });
  if (audio) output.addAudioTrack(audio);

  // Large originals are read at the size they are shown.
  const clip = original.kind === "video" ? await openClip(original.blob, original.w > 1280 ? 1280 : undefined) : null;
  try {
    await output.start();
    const added = audio ? audio.add(sound).then(() => audio.close()) : Promise.resolve();
    // If drawing stops first (for example on Cancel), a late sound error must not go unhandled.
    added.catch(() => undefined);
    const frames = Math.max(1, Math.floor(seconds * FPS));
    for (let n = 0; n < frames; n++) {
      if (o.signal.aborted) throw new DOMException("Cancelled", "AbortError");
      const now = n / FPS;
      picture.paint(clip ? (await clip.at(from + now)).source : null, now);
      await video.add(now, 1 / FPS);
      if (n % 6 === 0) {
        o.onProgress(n / frames);
        await new Promise((r) => setTimeout(r));
      }
    }
    video.close();
    await added;
    await output.finalize();
  } catch (e) {
    if (output.state !== "finalized" && output.state !== "canceled") await output.cancel().catch(() => undefined);
    throw e;
  } finally {
    clip?.close();
  }
  return new Blob([target.buffer!], { type: "video/mp4" });
}
