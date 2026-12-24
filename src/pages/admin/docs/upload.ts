import type { Media, ProofKind } from "@/content/factcheck";
import { LONGEST, asAudio, forPerson, openOriginal, type Original, type Piece } from "./original";

/* A file chosen on the fact check desk, with the start and end of the part that is used. It stays in the browser. */

export interface Upload { original: Original; from: string; to: string; kind: ProofKind }

/** What can be uploaded for each kind of item. */
export const accepts: Record<Media, Original["kind"][]> = {
  news: ["image"],
  message: ["image", "video"],
  video: ["video", "image"],
  audio: ["audio", "video"],
  press: ["video", "image", "audio"],
  photo: ["image"],
};
/** What a proof from each kind of file can be called. */
export const proofKindsOf: Record<Original["kind"], ProofKind[]> = {
  image: ["document", "news", "photo", "press", "video"],
  video: ["video", "press", "audio"],
  audio: ["audio", "press"],
};
export const fileTypes: Record<Original["kind"], string> = { image: "image/*", video: "video/*,.mp4,.mov,.webm,.mkv", audio: "audio/*,.mp3,.m4a,.aac,.opus,.ogg,.wav" };
const kindName: Record<Original["kind"], string> = { image: "a picture", video: "a video", audio: "an audio file" };

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** Seconds from "1:05" or "65"; NaN when it is not a time. */
const seconds = (text: string) => (/^\d+(:[0-5]?\d)?$/.test(text.trim()) ? text.trim().split(":").reduce((n, x) => n * 60 + Number(x), 0) : NaN);

/** Opens a chosen file, or says in words for the person why it cannot be used. */
export async function openUpload(file: File, media?: Media): Promise<Upload | string> {
  try {
    const original = await openOriginal(file);
    if (media && !accepts[media].includes(original.kind)) return `This is ${kindName[original.kind]}. Choose the matching kind under “What did you check?” first.`;
    return { original, from: "0:00", to: original.kind === "image" ? "" : clock(Math.min(Math.ceil(original.seconds), LONGEST)), kind: media ?? proofKindsOf[original.kind][0] };
  } catch (e) {
    return forPerson(e) ?? "That file could not be opened. Please try another one.";
  }
}

/** The part of the file to use, or what is wrong with its times. */
export function pieceOf({ original, from, to }: Upload, kind: ProofKind): Piece | string {
  const used = kind === "audio" ? asAudio(original) : original;
  if (used.kind === "image") return { original: used, part: { from: 0, to: 0 } };
  const part = { from: seconds(from), to: Math.min(seconds(to), used.seconds) };
  if (Number.isNaN(part.from) || Number.isNaN(part.to)) return "Write the times like 0:15.";
  if (part.to - part.from < 0.5) return "The end must be after the start.";
  if (part.to - part.from > LONGEST) return `Choose at most ${LONGEST / 60} minutes: the part that matters.`;
  return { original: used, part };
}
