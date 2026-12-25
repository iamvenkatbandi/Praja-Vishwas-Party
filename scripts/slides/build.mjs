/*
 * Turns the slide templates in ./source (HTML, 1920 x 1080) into src/content/slide-templates.json, which the
 * Presentation Maker shows, edits and downloads. Each text gets its Telugu and its English form:
 *   a Telugu line with an English line under it   the pair is linked, one language shows one of them
 *   "తెలుగు · English" in one line                 split into its two halves
 *   anything else                                 looked up in english.json; a missing one stops the build
 * Run it after changing a slide:  node scripts/slides/build.mjs   (needs Playwright with Chromium)
 */
import { createRequire } from "node:module";
import { promises as fs } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const here = path.dirname(new URL(import.meta.url).pathname);
const root = path.resolve(here, "../..");
const deck = JSON.parse(await fs.readFile(path.join(here, "source/deck.json"), "utf8"));
const words = JSON.parse(await fs.readFile(path.join(here, "english.json"), "utf8"));
const { districts } = JSON.parse(await fs.readFile(path.join(here, "source/districts.json"), "utf8"));
/** The mandals of one district, with their villages: public/slides/maps. */
const guntur = JSON.parse(await fs.readFile(path.join(root, "public/slides/maps/guntur.json"), "utf8"));
const areas = { mandals: guntur, villages: guntur.find((m) => m.en === "Duggirala").villages };
const families = (s) => s.replaceAll("'Inter'", "'Inter Variable'").replaceAll("'Noto Sans Telugu'", "'Noto Sans Telugu Variable'");
const css = families(await fs.readFile(path.join(here, "source/deck.css"), "utf8")).replace(/^:root\{.*\n/m, "").replace(/^body\{/m, "section{").replace(/^\.pg::after.*$/m, ".pg::after{content:attr(data-n)}");

/** Runs in the page: draws the deck's own elements (connectors, icons, the map of the districts), and the numbers of the line chart. */
function prepare({ id, districts, areas }) {
  const svg = (w, h, inner) => `<svg class="wire" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${inner}</svg>`;
  document.querySelectorAll("x-connector").forEach((c) => {
    c.dataset.lw = parseFloat(c.style.borderWidth);
    c.style.borderWidth = "0";
    const line = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${c.dataset.lw}"/>`;
    if (!c.hasAttribute("x1")) {
      const w = parseFloat(c.style.width);
      c.style.cssText += ";display:block;position:relative;height:2px";
      c.innerHTML = svg(w, 2, line(`M0 1H${w - 6}M${w - 18} -11L${w - 4} 1L${w - 18} 13`));
      return;
    }
    const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((k) => +c.getAttribute(k));
    const mid = (y1 + y2) / 2;
    c.style.cssText += ";position:absolute;left:0;top:0;width:1px;height:1px";
    c.innerHTML = svg(1, 1, line(c.getAttribute("route") === "elbow" ? `M${x1} ${y1}V${mid}H${x2}V${y2}` : `M${x1} ${y1}L${x2} ${y2}`));
  });
  const icons = {
    Play: '<path d="M7 4L20 12L7 20Z" fill="currentColor"/>',
    CheckCircle: '<circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7.5 12.5L10.5 15.5L16.5 9" fill="none" stroke="currentColor" stroke-width="2"/>',
    Warning: '<path d="M12 3L22 20H2Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10V14.5M12 16.4V17.6" stroke="currentColor" stroke-width="2"/>',
  };
  document.querySelectorAll("x-icon").forEach((i) => (i.innerHTML = `<svg viewBox="0 0 24 24">${icons[i.getAttribute("name")]}</svg>`));
  if (id === "district-map")
    document.querySelector(".map").innerHTML = districts.map((x) => `<path d="${x.d}" fill="${x.state === "AP" ? "#DCE9E6" : "#EFE6CC"}" data-s="${x.state}" data-te="${x.te}" data-en="${x.en}" data-at="${x.at.join(" ")}"/>`).join("");
  const area = document.querySelector(".map[data-area]");
  if (area) area.innerHTML = areas[area.dataset.area].map((x) => (x.en ? `<path d="${x.d}" fill="#DCE9E6" data-s="AP" data-te="${x.te}" data-en="${x.en}" data-at="${x.at.join(" ")}"/>` : `<path d="${x.d}" fill="#EDEBE2"/>`)).join("");
  if (id === "one-district") {
    const x = districts.find((d) => d.en === "Guntur");
    document.querySelector(".one").innerHTML = `<path d="${x.d}"/>`;
    const b = document.querySelector(".one path").getBBox();
    const pad = Math.max(b.width, b.height) / 50;
    document.querySelector(".one").setAttribute("viewBox", [b.x - pad, b.y - pad, b.width + 2 * pad, b.height + 2 * pad].map((v) => +v.toFixed(1)).join(" "));
    document.querySelector(".one").setAttribute("stroke-width", (pad / 2.5).toFixed(2));
  }
  if (id === "line-chart") {
    const [a, b] = [...document.querySelectorAll(".body p")].slice(-2);
    for (const [p, v, n] of [[a, 78, 1], [b, 45, 2]]) p.innerHTML = `<b data-v>${v}</b> <span>[అంశం ${n}]</span>`;
    document.querySelector(".body svg").dataset.series = "[[30,42,51,63,78],[34,38,40,41,45]]";
  }
}

/** Runs in the page: gives every text its Telugu and English form. Returns the texts that have no English yet. */
function languages({ id, words }) {
  const missing = [];
  const telugu = /[\u0C00-\u0C7F]/;
  const latin = /[A-Za-z]/;
  const has = (book, key) => book[`${id}|${key}`] ?? book[key];
  const isText = (el) => [...el.childNodes].some((n) => (n.nodeType === 3 && n.textContent.trim()) || ["SPAN", "B", "BR"].includes(n.nodeName));
  const part = (lang, html) => `<span data-t="${lang}">${html}</span>`;
  const both = (el, te, en) => (el.innerHTML = part("te", te) + part("en", en));
  let key = 0;
  const waiting = new Map(); // the Telugu texts of one parent that still need English
  const visit = (el) => {
    if (el.tagName === "ASIDE" || el.classList.contains("foot")) return;
    if (!isText(el)) return [...el.children].forEach(visit);
    if (el.querySelector("[data-t]")) return; // the calendar has its parts already
    const parent = el.parentElement;
    let inner = el;
    while (inner.childNodes.length === 1 && inner.firstChild.nodeType === 1 && inner.firstChild.nodeName !== "BR") inner = inner.firstChild;
    if (el.querySelector("[data-v]")) inner = el.querySelector("span");
    const html = inner.innerHTML.trim();
    const open = waiting.get(parent) ?? waiting.set(parent, []).get(parent);

    if (el.getAttribute("lang") === "en") {
      const te = has(words.te, html);
      if (te) {
        both(inner, te, html);
        el.dataset.both = "en";
        return;
      }
      el.classList.add("sub");
      const two = open.length > 1 && html.match(/^(.+?)(: |\? )(.+)$/);
      const [a, b] = open.slice(-2);
      if (two) {
        a.en(two[1] + (two[2] === "? " ? "?" : ""));
        b.en(two[3]);
        el.dataset.of = `${a.key} ${b.key}`;
      } else if (open.length) {
        const p = open[open.length - 1];
        p.en(html);
        el.dataset.of = p.key;
        open.pop();
      }
      if (two) open.splice(-2);
      inner.innerHTML = part("en", html);
      return;
    }
    if (!telugu.test(html)) return void (inner.innerHTML = part("x", html));
    const cut = html.indexOf(" · ", Math.max(0, html.search(/[\u0C00-\u0C7F][^\u0C00-\u0C7F]*$/)));
    if (cut > 0 && latin.test(html.slice(cut)) && !telugu.test(html.slice(cut))) {
      const en = has(words.mix, html) ?? html.slice(cut + 3);
      inner.innerHTML = part("te", html.slice(0, cut)) + '<span class="dot"> · </span>' + part("en", en);
      el.classList.add("mix");
      return;
    }
    const en = has(words.en, html);
    both(inner, html, en ?? "");
    if (en !== undefined) return;
    const k = `k${++key}`;
    const it = { key: k, html, en: (x) => { inner.lastChild.innerHTML = x.replace(/ in (plain )?English\]/, "]"); it.done = true; } };
    inner.dataset.k = k;
    open.push(it);
    missing.push(it);
  };
  visit(document.querySelector("section"));
  return missing.filter((m) => !m.done).map((m) => m.html);
}

const browser = await chromium.launch();
const page = await browser.newPage();
const slides = [];
let missing = 0;
for (const id of deck.order) {
  const html = await fs.readFile(path.join(here, `source/${id}.html`), "utf8").catch(() => null);
  if (!html) continue; // the cover and the guide of the pack itself
  await page.setContent(families(html));
  await page.evaluate(prepare, { id, districts, areas });
  for (const te of await page.evaluate(languages, { id, words })) {
    console.error(`${id}: no English for ${te}`);
    missing++;
  }
  slides.push({ id, html: await page.evaluate(() => document.querySelector("section").outerHTML.replace(/\n/g, "")) });
}
await browser.close();
if (missing) process.exit(1);
await fs.writeFile(path.join(root, "src/content/slide-templates.json"), JSON.stringify({ css, slides }));
console.log(`${slides.length} slides`);
