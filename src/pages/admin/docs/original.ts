import { RATE } from "../studio/audio";
import { openClip } from "../studio/render";
import type { CardShape } from "./factCard";
import type { FactCard } from "./factBrush";
import type { ProofKind } from "@/content/factcheck";
import { evidence, type Moment, type Showing } from "./evidence";
import type { Lang } from "./letter-lang";
import { MOST, proofPicture, type ProofDesign } from "./proofs";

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
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) throw problem("A PDF cannot be placed in the picture. Take a screenshot of the page and upload that.");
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
async function soundOf(blob: Blob, from: number, to: number): Promise<AudioBuffer | null> {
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
function peaksOf(sound: AudioBuffer): number[] {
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

type Part = { from: number; to: number };
type Ready = { showing: Showing; source: CanvasImageSource | null };

async function prepare(o: Original, { from, to }: Part): Promise<Ready> {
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

/** Files are read again only when the chosen part changes, not on every letter typed. */
const readies = new WeakMap<Blob, { key: string; ready: Promise<Ready> }>();
function readyOf({ original, part }: Piece) {
  const key = `${original.kind}:${part.from}:${part.to}`;
  let kept = readies.get(original.blob);
  if (kept?.key !== key) readies.set(original.blob, (kept = { key, ready: prepare(original, part) }));
  return kept.ready;
}

/** An uploaded file and the part of it that is used. */
export interface Piece { original: Original; part: Part }
export interface ProofPiece extends Piece { media: ProofKind; from: string; shows: string }
/** one = the false item alone. */
export type Design = "one" | ProofDesign;
export interface Release {
  card: FactCard;
  lang: Lang;
  shape: CardShape;
  draft: boolean;
  design: Design;
  fake: Piece;
  proofs: ProofPiece[];
  /** Which proof, for the designs that show one. */
  page: number;
}

/** The originals that a picture shows, the false item first. */
const shownIn = ({ design, fake, proofs, page }: Pick<Release, "design" | "fake" | "proofs" | "page">): Piece[] => [fake, ...(design === "one" ? [] : design === "board" ? proofs.slice(0, MOST) : [proofs[page]])];

/** The originals that a video plays, one after another. On the page of one proof, the false item is only a small reminder. */
export const playedIn = (r: Pick<Release, "design" | "fake" | "proofs" | "page">) => shownIn(r).filter((x, i) => x.original.kind !== "image" && !(r.design === "page" && i === 0));

async function arrange(r: Release) {
  const pieces = shownIn(r);
  const ready = await Promise.all(pieces.map(readyOf));
  const { card, lang, shape, draft, proofs } = r;
  const picture = r.design === "one"
    ? await evidence(card, lang, shape, ready[0].showing, draft)
    : await proofPicture(card, lang, shape, r.design, { media: card.media, showing: ready[0].showing }, ready.slice(1).map(({ showing }, i) => {
        const { media, from, shows } = pieces[i + 1] as ProofPiece;
        return { media, from, shows, showing };
      }), { page: r.page, total: proofs.length, draft });
  const still = ready.map(({ showing, source }): Moment => ({ source, time: showing.kind === "audio" ? showing.seconds * 0.35 : 0 }));
  return { picture, pieces, still };
}

/** The release as a still picture, with the originals in it. */
export async function originalPicture(r: Release) {
  const { picture, still } = await arrange(r);
  picture.paint(still);
  return { canvas: picture.canvas, cut: picture.cut };
}

/** Seconds of quiet between two originals, and at the end for reading the truth. */
const PAUSE = 0.6;
const LAST = 3;

/** The whole release as an MP4: the originals play inside the template one after another, with their own sound. */
export async function originalVideo(r: Release & { onProgress: (part: number) => void; signal: AbortSignal }): Promise<Blob> {
  const { picture, pieces, still } = await arrange(r);
  const { canvas } = picture;
  const played = playedIn(r);
  let at = 0;
  const turns = played.map((piece) => {
    const { from, to } = piece.part;
    const turn = { piece, slot: pieces.indexOf(piece), start: at, end: at + to - from, from };
    at = turn.end + PAUSE;
    return turn;
  });
  const alone = r.design === "one";
  const seconds = at - PAUSE + (alone ? 0 : LAST);

  // All sounds on one track, each in its turn.
  let sound: AudioBuffer | null = null;
  for (const { piece, start } of turns) {
    const one = await soundOf(piece.original.blob, piece.part.from, piece.part.to);
    if (!one && piece.original.kind === "audio") throw problem("There is no sound in this part of the file.");
    if (!one) continue;
    sound ??= new AudioBuffer({ length: Math.ceil(seconds * RATE), numberOfChannels: 2, sampleRate: RATE });
    const first = Math.round(start * RATE);
    for (let ch = 0; ch < 2; ch++) {
      const x = one.getChannelData(Math.min(ch, one.numberOfChannels - 1));
      sound.getChannelData(ch).set(x.subarray(0, sound.length - first), first);
    }
  }

  const mb = await import("mediabunny");
  // WhatsApp, Instagram and YouTube want H.264 with AAC sound.
  const options = { width: canvas.width, height: canvas.height, bitrate: played.some((x) => x.original.kind === "video") ? 5_000_000 : 1_800_000 };
  const codec = (await mb.canEncodeVideo("avc", options)) ? "avc" : await mb.getFirstEncodableVideoCodec(["vp9", "vp8", "av1"], options);
  if (!codec) throw problem("This browser cannot make videos. Open the control room in Chrome or Edge on a computer.");
  if (sound && !(await mb.canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: RATE, bitrate: 128_000 }))) (await import("@mediabunny/aac-encoder")).registerAacEncoder();
  const target = new mb.BufferTarget();
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const video = new mb.CanvasSource(canvas, { codec, bitrate: options.bitrate });
  output.addVideoTrack(video, { frameRate: FPS });
  const audio = sound && new mb.AudioBufferSource({ codec: "aac", bitrate: 128_000 });
  if (audio) output.addAudioTrack(audio);

  let clip = null as { slot: number; reader: Awaited<ReturnType<typeof openClip>> } | null;
  try {
    await output.start();
    const added = audio && sound ? audio.add(sound).then(() => audio.close()) : Promise.resolve();
    // If drawing stops first (for example on Cancel), a late sound error must not go unhandled.
    added.catch(() => undefined);
    const frames = Math.max(1, Math.floor(seconds * FPS));
    // Sounds that wait for their turn stand at the start.
    const now = still.map((m, i): Moment => (turns.some((x) => x.slot === i) ? { ...m, time: 0 } : m));
    for (let n = 0; n < frames; n++) {
      if (r.signal.aborted) throw new DOMException("Cancelled", "AbortError");
      const time = n / FPS;
      const turn = turns.find((x) => time >= x.start && time < x.end);
      for (const x of turns) if (time >= x.end) now[x.slot] = { ...still[x.slot], time: x.end - x.start };
      if (turn) {
        const { original } = turn.piece;
        if (original.kind === "video" && clip?.slot !== turn.slot) {
          clip?.reader.close();
          // Large originals are read at the size they are shown.
          clip = { slot: turn.slot, reader: await openClip(original.blob, original.w > 1280 ? 1280 : undefined) };
        }
        now[turn.slot] = { source: original.kind === "video" && clip ? (await clip.reader.at(turn.from + time - turn.start)).source : null, time: time - turn.start };
      }
      picture.paint(now, alone || !turn ? -1 : turn.slot);
      await video.add(time, 1 / FPS);
      if (n % 6 === 0) {
        r.onProgress(n / frames);
        await new Promise((done) => setTimeout(done));
      }
    }
    video.close();
    await added;
    await output.finalize();
  } catch (e) {
    if (output.state !== "finalized" && output.state !== "canceled") await output.cancel().catch(() => undefined);
    throw e;
  } finally {
    clip?.reader.close();
  }
  return new Blob([target.buffer!], { type: "video/mp4" });
}
