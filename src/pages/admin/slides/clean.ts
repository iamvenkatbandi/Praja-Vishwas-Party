import { templateOf } from "./dom";

/*
 * A saved slide is HTML that came from a teammate's browser, so only what a slide is made of is let through:
 * no scripts, no links to other websites. The rest is dropped before the slide is drawn.
 */

const tags = new Set("section div p span h1 h2 h3 b br img aside table tbody tr th td svg line path circle x-shape x-icon x-connector".split(" "));
const attributes = new Set(
  "id lang class style src alt kind name head x1 x2 y1 y2 route turn width height viewbox d fill stroke stroke-width stroke-linejoin stroke-linecap stroke-dasharray cx cy r colspan rowspan aria-label aria-hidden xmlns".split(" "),
);
export const pictureUrl = "/api/admin/presentation-pictures/";
const sources = [/^\/slides\/art\/[\w-]+\.(png|jpg)$/, /^\/api\/admin\/presentation-pictures\/[0-9a-f]{64}$/, /^data:image\/(png|jpeg);base64,[\w+/=]+$/];

export function cleanSlide(id: string, html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const sec = doc.body.firstElementChild;
  if (sec?.localName !== "section") return templateOf(id);
  sec.id = id;
  for (const el of [sec, ...sec.querySelectorAll("*")]) {
    if (!tags.has(el.localName)) {
      el.remove();
      continue;
    }
    for (const { name, value } of [...el.attributes]) {
      const n = name.toLowerCase();
      const ok =
        n.startsWith("data-") ||
        (attributes.has(n) && (n === "src" ? el.localName === "img" && sources.some((s) => s.test(value)) : n === "style" ? !/[\\@]|\/\*|url|image|expression|fixed/i.test(value) : n !== "fill" && n !== "stroke" ? true : !/url/i.test(value)));
      if (!ok) el.removeAttribute(name);
    }
  }
  return sec.outerHTML;
}
