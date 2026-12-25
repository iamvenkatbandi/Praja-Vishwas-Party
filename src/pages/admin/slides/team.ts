import type { ViewData } from "@server/views";
import { savePresentation } from "@/actions";
import { fetchView } from "@/lib/api";
import { loadImage } from "../docs/canvas";
import { cleanSlide, pictureUrl } from "./clean";
import type { Presentation } from "./files";

/* Saving a presentation for the team, and opening one. Pictures are sent one by one, so that no request is too big. */

/** The presentation on the screen. `from` is the saved one it belongs to; `changed` says that it is not saved like this. */
export interface Deck extends Presentation { from?: { id: string; version: number; by: string; at: string }; changed?: boolean }

export async function openSaved(id: string): Promise<Deck> {
  const p = (await fetchView("admin.presentation", { id })) as ViewData<"admin.presentation">;
  return { name: p.name, lang: p.lang, slides: p.slides.map((s) => ({ ...s, html: cleanSlide(s.id, s.html) })), from: { id: p.id, version: p.version, by: p.updatedBy, at: p.updatedAt } };
}

const LIMIT = 3.5 * 1024 * 1024;
/** The picture as a file. A PNG that is too big to send is made smaller. */
async function fileFrom(src: string): Promise<Blob> {
  let file = await (await fetch(src)).blob();
  if (file.size <= LIMIT) return file;
  const img = await loadImage(src);
  for (let k = 0.8; file.size > LIMIT; k *= 0.8) {
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    file = await new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error("picture"))), "image/png"));
  }
  return file;
}

const sent = new Map<string, string>(); // pictures already sent from this page
async function send(src: string) {
  const known = sent.get(src);
  if (known) return known;
  const res = await fetch(pictureUrl.slice(0, -1), { method: "POST", body: await fileFrom(src), credentials: "same-origin" });
  if (!res.ok) throw new Error("picture");
  const url = pictureUrl + ((await res.json()) as { id: string }).id;
  sent.set(src, url);
  return url;
}

export async function saveForTeam(d: Deck) {
  const inside = /data:image\/(?:png|jpeg);base64,[\w+/=]+/g;
  for (const src of new Set(d.slides.flatMap((s) => s.html.match(inside) ?? []))) await send(src);
  const slides = d.slides.map((s) => ({ ...s, html: s.html.replace(inside, (src) => sent.get(src)!) }));
  return savePresentation({ name: d.name, lang: d.lang, slides }, d.from && { id: d.from.id, version: d.from.version });
}
