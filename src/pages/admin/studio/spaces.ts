import type { Client } from "@gradio/client";

/*
 * The two free Hugging Face Spaces the Video studio uses, called straight from the browser:
 * each visitor's own internet connection has its own small free allowance per day.
 */

const VOICE = { id: "maya-research/maya2-native-studio", url: "https://maya-research-maya2-native-studio.hf.space" };
const LIPS = { id: "hugging-apps/leaptalk-talking-head", url: "https://hugging-apps-leaptalk-talking-head.hf.space" };
/** Longest speech the lip service takes in one go. */
export const MAX_TALK_SECONDS = 20;

export const voices = [
  { id: "Sreekar", label: "Sreekar (man, natural Telugu speaker)" },
  { id: "Jahnavi", label: "Jahnavi (woman, warm)" },
  { id: "Vasant", label: "Vasant (older man, steady)" },
];

const KEY = "pvp.studio.hfKey";
/** An optional key from the person's own free Hugging Face account, for more free time. Kept in this browser only, never on our server. */
export const savedKey = () => localStorage.getItem(KEY) || "";
export function saveKey(key: string) {
  if (key) localStorage.setItem(KEY, key);
  else localStorage.removeItem(KEY);
  clients.clear();
}

const clients = new Map<string, Promise<Client>>();
function connect(space: { id: string; url: string }) {
  let c = clients.get(space.id);
  if (!c) {
    c = import("@gradio/client").then((g) => g.Client.connect(space.url, savedKey().startsWith("hf_") ? { token: savedKey() as `hf_${string}` } : {}));
    c.catch(() => clients.delete(space.id));
    clients.set(space.id, c);
  }
  return c;
}

/** Turns what a Space answers into something the person can act on. */
function explain(e: unknown, what: string): Error {
  const m = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : String(e);
  if (/quota|exceeded/i.test(m)) return new Error(`Today's free ${what} time is used up. The lines already made are kept. Add a free Hugging Face key under "Voice", try again tomorrow, or record the rest yourself.`);
  if (/fetch|network|connect|resolve|metadata|config/i.test(m)) return new Error(`The free ${what} service is not answering. Try again in a few minutes, or use your own recording.`);
  return new Error(`The free ${what} service could not do this: ${m}`);
}

async function file(space: { url: string }, path: string) {
  const res = await fetch(new URL(path, space.url));
  if (!res.ok) throw new Error(`fetch ${res.status}`);
  return res.blob();
}

/** Speaks Telugu text. Each call gives a slightly different take. */
export async function speak(text: string, voice: string): Promise<Blob> {
  try {
    const app = await connect(VOICE);
    const r = await app.predict<[{ audio_url: string }]>("/speak", { text, lang: "te", voice, normalize: true, seed: 0, randomize: true });
    return await file(VOICE, r.data[0].audio_url);
  } catch (e) {
    throw explain(e, "voice");
  }
}

/** Makes the studio man's face say the sound. Returns a 512 x 512 clip that starts with the sound. */
export async function moveLips(face: Blob, sound: Blob, seconds: number): Promise<Blob> {
  try {
    const app = await connect(LIPS);
    const r = await app.predict<[{ video?: { url: string }; url?: string }]>("/generate", {
      portrait_image: face,
      speech_audio: sound,
      max_seconds: Math.min(MAX_TALK_SECONDS, Math.ceil(seconds)),
      num_inference_steps: 1,
      guidance_scale: 1,
      seed: 42,
      auto_crop_face: false,
    });
    const url = r.data[0].video?.url || r.data[0].url;
    if (!url) throw new Error("no video came back");
    return await file(LIPS, url);
  } catch (e) {
    throw explain(e, "lip movement");
  }
}
