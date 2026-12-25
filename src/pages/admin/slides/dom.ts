import "@fontsource/ramabhadra";
import data from "@/content/slide-templates.json";

/*
 * A slide of the Presentation Maker is one <section> of HTML, 1920 x 1080, drawn inside a shadow root so that
 * the page's own styles stay out. Each text holds a Telugu and an English part (see scripts/slides/build.mjs),
 * and the shadow host's data-l says which of them show.
 */

export type SlideLang = "both" | "te" | "en";
export const slideLangs: Record<SlideLang, string> = { both: "Telugu and English", te: "Telugu", en: "English" };

const { css, slides: templates } = data as { css: string; slides: { id: string; html: string }[] };
const byId = new Map(templates.map((s) => [s.id, s.html]));
export const templateOf = (id: string) => byId.get(id) ?? "";

const rules = `
:host{all:initial;display:block;width:1920px;height:1080px}
section{position:relative;width:1920px;height:1080px;overflow:hidden}
aside{display:none}
x-shape,x-icon{display:block;box-sizing:border-box}
x-shape[kind=ellipse]{border-radius:50%}
table{border-collapse:collapse}
x-icon svg,.wire{width:100%;height:100%;display:block}
.wire{position:absolute;overflow:visible}
[data-t=en],[data-both=en] [data-t=te]{display:none}
.mix [data-t=en],.sub [data-t=en],[data-both=en] [data-t=en]{display:inline}
:host([data-l=te]) .sub,:host([data-l=te]) .dot,:host([data-l=te]) [data-t=en],:host([data-l=en]) .sub,:host([data-l=en]) .dot,:host([data-l=en]) [data-t=te]{display:none}
:host([data-l=te]) [data-t=te],:host([data-l=en]) [data-t=en]{display:inline}
[contenteditable]{cursor:text;outline:2px dashed transparent;outline-offset:6px;border-radius:4px}
[contenteditable]:hover{outline-color:#F5B300}
[contenteditable]:focus{outline:3px solid #F5B300}
[contenteditable]:empty{display:inline-block;min-width:80px;min-height:1em;outline-color:#F5B300}
.cal [contenteditable]:empty{outline:1px dashed #B9CFCB}
img[role=button]{cursor:pointer}
:host([data-edit]) .map path,:host([data-edit]) [data-place]{cursor:pointer}
:host([data-edit]) .map path:hover{fill-opacity:.7}
:host([data-edit]) .map~p{pointer-events:none}
:host([data-edit]) .map~p span{pointer-events:auto}
img[role=button]:hover,img[role=button]:focus-visible{outline:6px solid #F5B300;outline-offset:-6px}
`;
let sheet: CSSStyleSheet | null = null;
function styles() {
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(css + rules);
  }
  return sheet;
}

/** Draws a slide into a host element and returns its <section>. */
export function mountSlide(host: HTMLElement, html: string, lang: SlideLang, page: number) {
  const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  root.adoptedStyleSheets = [styles()];
  host.dataset.l = lang;
  root.innerHTML = html;
  const sec = root.querySelector("section")!;
  sec.querySelector(".pg")?.setAttribute("data-n", String(page));
  settle(sec);
  return sec;
}

const sample = "Aa1 ప్రజా విశ్వాస్";
export const slideFonts = () => Promise.all(['400 40px "Ramabhadra"', ...[400, 600, 700, 800].flatMap((w) => [`${w} 40px "Inter Variable"`, `${w} 40px "Noto Sans Telugu Variable"`])].map((f) => document.fonts.load(f, sample).catch(() => [])));

export const shown = (el: Element) => el.getClientRects().length > 0;
const all = <T extends HTMLElement>(el: ParentNode, q: string) => [...el.querySelectorAll<T>(q)];
/** The paragraph, heading or table cell that a text part is in. */
export const blockOf = (el: Element) => el.closest<HTMLElement>("p,h1,h2,h3,td,th")!;

/* ---------- fitting: text that grows past the slide gets smaller, on screen and in the files, but not in what is saved ---------- */

function overflowing(sec: HTMLElement): HTMLElement | true | null {
  const o = sec.getBoundingClientRect();
  const k = o.width / 1920 || 1;
  for (const el of all(sec, ".card")) if ((el.getBoundingClientRect().bottom - o.top) / k > 945) return true;
  for (const el of all(sec, "[data-t],img,table")) {
    if (el.closest(".foot") || !shown(el)) continue;
    const r = el.getBoundingClientRect();
    if ((r.right - o.left) / k > 1850) return el.dataset.t ? blockOf(el) : true;
    if ((r.bottom - o.top) / k > 978 || (r.top - o.top) / k < 24) return true;
    const box = el.closest<HTMLElement>("div[style*='position:absolute'][style*='height']");
    if (box && box.scrollHeight > box.clientHeight + 6) return el.dataset.t ? blockOf(el) : true;
  }
  return null;
}

const unsettle = (sec: HTMLElement) =>
  all(sec, "[data-auto]").forEach((b) => {
    b.style.fontSize = b.dataset.auto!;
    delete b.dataset.auto;
  });

/** Makes the longest texts smaller until everything is on the slide. Returns false when it still does not fit. */
export function settle(sec: HTMLElement) {
  unsettle(sec);
  if (sec.id === "press-backdrop" || sec.id === "photo-full") return true;
  let bad = overflowing(sec);
  if (!bad) return true;
  const texts = all(sec, "[data-t]").filter((t) => shown(t) && !t.closest(".foot,.num"));
  const changed = texts.filter((t) => t.dataset.e);
  const size = new Map<HTMLElement, { start: number; now: number }>();
  for (const b of new Set((changed.length ? changed : texts).map(blockOf))) {
    const px = parseFloat(getComputedStyle(b).fontSize);
    size.set(b, { start: px, now: px });
  }
  for (let i = 0; bad && i < 160; i++) {
    const can = [...size].filter(([, s]) => s.now > Math.max(18, s.start * 0.5));
    if (!can.length) return false;
    const [b, s] = can.find(([x]) => x === bad) ?? can.reduce((x, y) => (y[0].getBoundingClientRect().height > x[0].getBoundingClientRect().height ? y : x));
    b.dataset.auto ??= b.style.fontSize;
    s.now *= 0.92;
    b.style.fontSize = `${s.now}px`;
    bad = overflowing(sec);
  }
  return !bad;
}

/** The slide as it is saved: without the editing marks and the fitted sizes. */
export function saved(sec: HTMLElement) {
  const c = sec.cloneNode(true) as HTMLElement;
  unsettle(c);
  c.querySelector(".pg")?.removeAttribute("data-n");
  all(c, "[contenteditable]").forEach((t) => ["contenteditable", "spellcheck", "role", "aria-label"].forEach((a) => t.removeAttribute(a)));
  all(c, "img[role=button]").forEach((t) => ["role", "tabindex"].forEach((a) => t.removeAttribute(a)));
  return c.outerHTML;
}

/* ---------- editing ---------- */

/** Pictures a person can change: everything except the party's emblem. */
export const canChange = (img: HTMLImageElement) => !/\/art\/(emblem|badge)\.png$/.test(img.getAttribute("src") ?? "");

export function makeEditable(sec: HTMLElement) {
  if (sec.id === "press-backdrop") return;
  all(sec, "[data-t]").forEach((t) => {
    t.setAttribute("contenteditable", "true");
    t.setAttribute("spellcheck", "false");
    t.setAttribute("role", "textbox");
    t.setAttribute("aria-label", "Text on the slide");
  });
  all<HTMLImageElement>(sec, "img").filter(canChange).forEach((i) => {
    i.setAttribute("role", "button");
    i.setAttribute("tabindex", "0");
  });
}

/** The nearest element up from a text that has the given mark, so that a copied box finds its own parts. */
function near(from: Element, q: string) {
  for (let p = from.parentElement; p; p = p.parentElement) {
    const hit = p.querySelector<HTMLElement>(q);
    if (hit) return hit;
  }
  return null;
}
const enOf = (el: Element | null) => el?.querySelector<HTMLElement>("[data-t=en]") ?? null;

/** After typing: keeps the English line under a Telugu text the same as that text's own English. */
function link(t: HTMLElement) {
  if (t.dataset.t !== "en") return;
  const line = t.closest<HTMLElement>("[data-of]");
  if (line) {
    const [a, b] = line.dataset.of!.split(" ").map((k) => enOf(near(line, `[data-k=${k}]`)));
    if (!b) {
      if (a) a.innerHTML = t.innerHTML;
      return;
    }
    const m = t.innerText.match(/^(.+?)(: |\? )([\s\S]+)$/);
    if (a) a.textContent = m ? m[1] + (m[2] === "? " ? "?" : "") : "";
    b.textContent = m ? m[3] : t.innerText;
    return;
  }
  const k = t.closest<HTMLElement>("[data-k]")?.dataset.k;
  const under = k && near(t, `[data-of~=${k}]`);
  if (!under) return;
  const parts = under.dataset.of!.split(" ").map((x) => enOf(near(under, `[data-k=${x}]`)));
  const to = enOf(under)!;
  if (parts.length === 1) to.innerHTML = t.innerHTML;
  else to.textContent = [parts[0]?.innerText, parts[1]?.innerText].filter(Boolean).join(/\?$/.test(parts[0]?.innerText ?? "") ? " " : ": ");
}

const number = (s: string | null | undefined) => Math.max(0, parseFloat((s ?? "").replace(/[^\d.]/g, "")) || 0);

/** Bars follow the numbers written beside them. */
export function syncBars(sec: HTMLElement) {
  const rows = all(sec, ".body > .row");
  const width = (el: Element, px: number) => ((el as HTMLElement).style.width = `${Math.round(px)}px`);
  if (sec.id === "bar-chart") {
    const top = Math.max(...rows.map((r) => number(r.children[2].textContent)), 1);
    rows.forEach((r) => width(r.children[1], Math.max(2, (number(r.children[2].textContent) / top) * 1092)));
  } else if (sec.id === "progress" || sec.id === "survey") {
    rows.forEach((r) => width(r.children[1].children[0], Math.min(100, number(r.children[2].textContent)) * 9));
  } else if (sec.id === "share-chart") {
    [...rows[0].children].forEach((bar, i) => ((bar as HTMLElement).style.flexGrow = String(number(rows[1].children[i].querySelector("p")?.textContent))));
  }
}

export const seriesOf = (sec: HTMLElement): number[][] | null => JSON.parse(sec.querySelector<SVGElement>("svg[data-series]")?.dataset.series ?? "null");

/** Draws the line chart again from its numbers. */
export function setSeries(sec: HTMLElement, series: number[][]) {
  const svg = sec.querySelector<SVGElement>("svg[data-series]")!;
  svg.dataset.series = JSON.stringify(series);
  const most = Math.max(...series.flat(), 1);
  const step = 10 ** Math.floor(Math.log10(most / 4));
  const top = 4 * step * ([1, 2, 2.5, 5, 10].find((n) => n * step * 4 >= most) ?? 25);
  const y = (v: number) => 440 - (v / top) * 440;
  const [second, first] = svg.querySelectorAll("path");
  const dots = svg.querySelectorAll("circle");
  const texts = all(sec, ".body p");
  [first, second].forEach((p, i) => {
    p.setAttribute("d", series[i].map((v, x) => `${x ? "L" : "M"}${150 + x * 320} ${y(v).toFixed(1)}`).join(" "));
    dots[i].setAttribute("cy", y(series[i][4]).toFixed(1));
    const name = texts[texts.length - 2 + i];
    name.querySelector("[data-v]")!.textContent = String(series[i][4]);
    name.style.top = `${Math.round(y(series[i][4]) - 24)}px`;
  });
  const [a, b] = texts.slice(-2);
  const gap = parseFloat(b.style.top) - parseFloat(a.style.top);
  if (Math.abs(gap) < 46) b.style.top = `${parseFloat(a.style.top) + (gap < 0 ? -46 : 46)}px`;
  texts.slice(0, 5).forEach((p, i) => ((p.firstElementChild ?? p).textContent = String(+((top / 4) * i).toFixed(2))));
}

/* ---------- the map of the districts: a coloured district has its name on it, a town is a dot with a name ---------- */

export const mapColors = { first: "#F5B300", second: "#62B5AE" };
const plain: Record<string, string> = { AP: "#DCE9E6", TG: "#EFE6CC" };
const districtsOf = (sec: ParentNode) => [...sec.querySelectorAll<SVGPathElement>(".map path[data-en]")];

/** The districts of the map slide with their colours; null for every other slide. */
export function mapOf(sec: HTMLElement) {
  const all = districtsOf(sec).map((p) => ({ name: p.dataset.en!, state: p.dataset.s!, color: Object.values(mapColors).find((c) => c === p.getAttribute("fill")) }));
  return all.length ? all.sort((a, b) => a.name.localeCompare(b.name)) : null;
}

/** A name on the map, in the middle of a point. */
function nameOnMap(sec: HTMLElement, x: number, y: number, te: string, en: string) {
  const p = document.createElement("p");
  p.style.cssText = `position:absolute;left:${x - 100}px;top:${y}px;width:200px;transform:translateY(-50%);text-align:center;font-size:21px;font-weight:700;line-height:25px;color:#1E2B2C`;
  for (const [lang, text] of [["te", te], ["en", en]]) {
    const t = document.createElement("span");
    t.dataset.t = lang;
    t.textContent = text;
    p.append(t);
  }
  sec.querySelector(".map")!.parentElement!.append(p);
  return p;
}

/** Colours a district, or clears it when it has that colour already. */
export function markDistrict(sec: HTMLElement, name: string, color: string) {
  const d = districtsOf(sec).find((p) => p.dataset.en === name)!;
  const label = all(sec, "[data-for]").find((p) => p.dataset.for === name);
  if (d.getAttribute("fill") === color) {
    d.setAttribute("fill", plain[d.dataset.s!]);
    label?.remove();
    return;
  }
  d.setAttribute("fill", color);
  const [x, y] = d.dataset.at!.split(" ").map(Number);
  if (!label) nameOnMap(sec, x, y, d.dataset.te!, name).dataset.for = name;
}

/** Puts a dot on the map at a point of the window, with a name to fill in. */
export function addPlace(sec: HTMLElement, clientX: number, clientY: number) {
  const r = sec.querySelector(".map")!.getBoundingClientRect();
  const [x, y] = [clientX - r.left, clientY - r.top].map((v) => Math.round((v * 927) / r.width));
  dotOnMap(sec, x, y, "[ఊరు]", "[Town]", "#A8452A");
}
function dotOnMap(sec: HTMLElement, x: number, y: number, te: string, en: string, color: string) {
  const key = crypto.randomUUID().slice(0, 8);
  const dot = document.createElement("div");
  dot.dataset.place = key;
  dot.style.cssText = `position:absolute;left:${x - 9}px;top:${y - 9}px;width:18px;height:18px;box-sizing:border-box;border-radius:50%;background:${color};border:2px solid #FFFEFA`;
  sec.querySelector(".map")!.parentElement!.append(dot);
  nameOnMap(sec, x, y + 24, te, en).dataset.town = key;
  return dot;
}
/** Marks a small village, which has no border of its own, with a dot and its name; again takes it away. */
export function markSpot(sec: HTMLElement, { en, te, at }: Spot, color: string) {
  const old = all(sec, "[data-spot]").find((x) => x.dataset.spot === en);
  if (old) return removePlace(old);
  const dot = dotOnMap(sec, at[0], at[1], te, en, color);
  dot.dataset.spot = en;
  dot.style.borderColor = "#1E2B2C"; // to be seen on a village of the same colour
}
export const spotsOf = (sec: ParentNode) => all(sec, "[data-spot]").map((x) => x.dataset.spot!);
export function removePlace(dot: HTMLElement) {
  all(dot.parentElement!, "p[data-town]").find((p) => p.dataset.town === dot.dataset.place)?.remove();
  dot.remove();
}

/** Every district with its outline, taken from the slide with the whole map. */
const outlines = () => districtsOf(new DOMParser().parseFromString(templateOf("district-map"), "text/html").body);
export const districtNames = () => outlines().map((p) => ({ name: p.dataset.en!, state: p.dataset.s! })).sort((a, b) => a.name.localeCompare(b.name));

/** Draws another district on the slide of one district, as large as fits, and writes its name in the heading. */
export function setDistrict(sec: HTMLElement, name: string) {
  const from = outlines().find((p) => p.dataset.en === name)!;
  const svg = sec.querySelector<SVGSVGElement>(".one")!;
  const path = svg.querySelector("path")!;
  path.setAttribute("d", from.getAttribute("d")!);
  const b = path.getBBox();
  const pad = Math.max(b.width, b.height) / 50;
  svg.setAttribute("viewBox", [b.x - pad, b.y - pad, b.width + 2 * pad, b.height + 2 * pad].map((v) => v.toFixed(1)).join(" "));
  svg.setAttribute("stroke-width", (pad / 2.5).toFixed(2));
  all(sec, ".dn").forEach((x) => (x.textContent = x.closest("[data-t=en]") ? name : from.dataset.te!));
}

/* ---------- the maps of the mandals of a district and the villages of a mandal ---------- */

interface Place { en?: string; te?: string; at?: [number, number]; d: string }
/** A small village or hamlet inside the border of another village. */
export interface Spot { en: string; te: string; at: [number, number] }
export interface Mandal extends Place { en: string; te: string; villages: Place[]; places?: Spot[] }

/** The mandals of a district with their villages. A file for each district, read when it is chosen. */
export async function loadMandals(district: string): Promise<Mandal[]> {
  const file = district.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
  const r = await fetch(`/slides/maps/${file}.json`);
  if (!r.ok) throw new Error("map");
  return r.json();
}

/** What a map slide shows: the mandals of a district or the villages of a mandal; null for every other slide. */
export function areaOf(sec: HTMLElement) {
  const svg = sec.querySelector<SVGElement>(".map[data-area]");
  return svg && { kind: svg.dataset.area as "mandals" | "villages", district: svg.dataset.district!, mandal: svg.dataset.mandal };
}

/** Draws the mandals of another district, or the villages of another mandal. Colours, names and dots start again. */
export function setArea(sec: HTMLElement, district: string, mandals: Mandal[], mandal?: Mandal) {
  const from = outlines().find((p) => p.dataset.en === district)!;
  const svg = sec.querySelector<SVGElement>(".map")!;
  all(svg.parentElement!, "[data-for],[data-place],[data-town]").forEach((x) => x.remove());
  svg.dataset.district = district;
  if (mandal) svg.dataset.mandal = mandal.en;
  svg.replaceChildren(
    ...(mandal?.villages ?? mandals).map((x) => {
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", x.d);
      p.setAttribute("fill", x.en ? plain[from.dataset.s!] : "#EDEBE2");
      if (x.en) Object.assign(p.dataset, { s: from.dataset.s, te: x.te, en: x.en, at: x.at!.join(" ") });
      return p;
    }),
  );
  const write = (c: string, en: string, te: string) => all(sec, `.${c}`).forEach((x) => (x.textContent = x.closest("[data-t=en]") ? en : te));
  write("dn", district, from.dataset.te!);
  if (mandal) write("mn", mandal.en, mandal.te);
}

/* ---------- the calendar ---------- */

const monthsTe = "జనవరి ఫిబ్రవరి మార్చి ఏప్రిల్ మే జూన్ జులై ఆగస్టు సెప్టెంబర్ అక్టోబర్ నవంబర్ డిసెంబర్".split(" ");

function part(lang: string) {
  const t = document.createElement("span");
  t.dataset.t = lang;
  return t;
}

/** Arranges the days of another month. What is written on a day stays with its date. */
export function setMonth(sec: HTMLElement, year: number, month: number) {
  const table = sec.querySelector<HTMLTableElement>(".cal")!;
  const words = new Map(all(table, "td").flatMap((td) => (td.querySelector("b") ? [[Number(td.querySelector("b")!.textContent), [...td.querySelectorAll("[data-t]")]] as const] : [])));
  const last = new Date(year, month + 1, 0).getDate();
  const first = new Date(year, month, 1).getDay();
  [...table.rows].slice(1).forEach((r) => r.remove());
  for (let start = 1 - first; start <= last; start += 7) {
    const row = table.tBodies[0].insertRow();
    for (let n = start; n < start + 7; n++) {
      const td = row.insertCell();
      if (n < 1 || n > last) continue;
      const b = document.createElement("b");
      b.dataset.v = "";
      b.textContent = String(n);
      td.append(b, " ", ...(words.get(n) ?? ["te", "en"].map(part)));
    }
  }
  const en = `Programmes in ${new Date(year, month).toLocaleString("en", { month: "long" })} ${year}`;
  sec.querySelector("h2 [data-t=te]")!.textContent = `${monthsTe[month]} ${year} కార్యక్రమాలు`;
  sec.querySelectorAll("h2 [data-t=en],.en [data-t=en]").forEach((x) => (x.textContent = en));
}

/** Everything that has to follow after a text was typed in. Returns whether the slide still fits. */
export function typed(t: HTMLElement) {
  const sec = t.closest("section")!;
  t.dataset.e = "1";
  link(t);
  syncBars(sec);
  return settle(sec);
}

const fixed = new Set(["share-chart", "press-backdrop", "team-chart", "line-chart", "district-map", "mandal-map", "village-map", "month-plan"]);
const kind = (el: Element) => el.tagName + el.className;
/** The repeated box, row or line around a text: a card, a table row, a step. */
export function boxOf(t: Element): HTMLElement | null {
  const sec = t.closest("section")!;
  if (fixed.has(sec.id)) return null;
  const row = t.closest("tr");
  if (row) return row.className ? null : row;
  for (let el = t.closest("p,h1,h2,h3"); el && el !== sec; el = el.parentElement) {
    if (el.closest(".foot")) return null;
    if (el.parentElement !== sec && [...el.parentElement!.children].filter((x) => kind(x) === kind(el!)).length > 1) return el as HTMLElement;
  }
  return null;
}
export const boxCount = (box: Element) => [...box.parentElement!.children].filter((x) => kind(x) === kind(box)).length;

function renumber(sec: HTMLElement) {
  const n = all(sec, ".num [data-t]");
  if (n.every((x) => /^\d+$/.test(x.textContent!.trim()))) n.forEach((x, i) => (x.textContent = String(i + 1)));
}
const isRule = (el: Element | null) => (el?.classList.contains("rule") ? el : null);

export function copyBox(box: HTMLElement) {
  const sec = box.closest("section")!;
  const c = box.cloneNode(true) as HTMLElement;
  const rule = isRule(box.nextElementSibling) ?? isRule(box.previousElementSibling);
  box.after(...(rule ? [rule.cloneNode()] : []), c);
  renumber(sec);
  syncBars(sec);
  settle(sec);
}
export function removeBox(box: HTMLElement) {
  const sec = box.closest("section")!;
  (isRule(box.previousElementSibling) ?? isRule(box.nextElementSibling))?.remove();
  const parent = box.parentElement!;
  box.remove();
  if (!parent.children.length) parent.remove();
  renumber(sec);
  syncBars(sec);
  settle(sec);
}

/** Makes one text bigger or smaller by hand. */
export function resize(t: HTMLElement, by: number) {
  const sec = t.closest("section")!;
  unsettle(sec);
  const b = blockOf(t);
  b.style.fontSize = `${Math.min(400, Math.max(18, Math.round(parseFloat(getComputedStyle(b).fontSize) * by)))}px`;
  return settle(sec);
}
