/*
 * Turns the slide templates in ./source (HTML, 1920 x 1080) into what the Slide templates page needs:
 *   src/content/slide-templates.json   every text, shape, picture and table of each slide, for the PowerPoint file
 *   public/slides/preview/<id>.webp    how each slide looks
 * Run it after changing a slide:  node scripts/slides/build.mjs   (needs Playwright with Chromium)
 */
import { createRequire } from "node:module";
import { promises as fs } from "node:fs";
import path from "node:path";
import http from "node:http";

const { chromium } = createRequire(import.meta.url)("playwright");
const here = path.dirname(new URL(import.meta.url).pathname);
const root = path.resolve(here, "../..");
const deck = JSON.parse(await fs.readFile(path.join(here, "source/deck.json"), "utf8"));
const css = await fs.readFile(path.join(here, "source/deck.css"), "utf8");
const fonts = ["@fontsource/ramabhadra/index.css", "@fontsource-variable/inter/index.css", "@fontsource-variable/noto-sans-telugu/index.css"];
const extra = `*{animation:none}body{margin:0;font-family:'Inter Variable','Noto Sans Telugu Variable',sans-serif}
section{position:relative;width:1920px;height:1080px;overflow:hidden}aside{display:none}x-shape,x-icon,x-connector{display:block;box-sizing:border-box}
x-shape[kind=ellipse]{border-radius:50%}table{border-collapse:collapse}.pg::after{content:"1"!important}x-icon svg,.wire{width:100%;height:100%;display:block}.wire{position:absolute;overflow:visible}`;
const families = (s) => s.replaceAll("'Inter'", "'Inter Variable'").replaceAll("'Noto Sans Telugu'", "'Noto Sans Telugu Variable'");

const types = { ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff" };
const server = http.createServer(async (q, r) => {
  if (q.url === "/") return r.setHeader("content-type", "text/html").end("<!doctype html>");
  const file = q.url.startsWith("/slides/") ? path.join(root, "public", q.url) : path.join(root, "node_modules", q.url);
  try {
    const data = await fs.readFile(file);
    r.setHeader("content-type", types[path.extname(file)] || "application/octet-stream").end(data);
  } catch {
    r.writeHead(404).end();
  }
}).listen(0);
const base = `http://localhost:${server.address().port}/`;

/** Runs in the page: reads the finished layout. Positions are in slide pixels. */
function readSlide() {
  const sec = document.querySelector("section");
  const items = [];
  const hex = (c) => {
    const m = c.match(/[\d.]+/g)?.map(Number) ?? [];
    if (!m.length || m[3] === 0) return "";
    return m.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, "0")).join("").toUpperCase();
  };
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
  };
  const runsOf = (el) => {
    const out = [];
    const walk = (n) => {
      if (n.nodeType === 3) {
        const text = n.textContent.replace(/\s+/g, " ");
        if (!text.trim() && !out.length) return;
        const s = getComputedStyle(n.parentElement);
        const run = { text, size: parseFloat(s.fontSize), color: hex(s.color) };
        if (+s.fontWeight >= 600) run.bold = true;
        if (/Ramabhadra/.test(s.fontFamily.split(",")[0])) run.head = true;
        if (parseFloat(s.letterSpacing)) run.space = parseFloat(s.letterSpacing);
        out.push(run);
      } else if (n.nodeName === "BR") out[out.length - 1].br = true;
      else n.childNodes.forEach(walk);
    };
    el.childNodes.forEach(walk);
    return out;
  };
  const hasText = (el) => [...el.childNodes].some((n) => (n.nodeType === 3 && n.textContent.trim()) || ["SPAN", "B", "BR"].includes(n.nodeName));
  const lineHeight = (el) => parseFloat(getComputedStyle(el).lineHeight);

  const visit = (el) => {
    if (el.tagName === "ASIDE" || el.classList.contains("pg")) return;
    const s = getComputedStyle(el);
    if (el.tagName === "IMG") {
      items.push({ t: "img", src: el.getAttribute("src"), fit: s.objectFit, r: parseFloat(s.borderRadius) || 0, alt: el.alt, ...box(el) });
      return;
    }
    if (el.dataset.chart) {
      items.push({ t: "chart", ...JSON.parse(el.dataset.chart), ...box(el) });
      return;
    }
    if (el.dataset.lines) {
      const o = box(el.parentElement);
      for (const l of JSON.parse(el.dataset.lines)) items.push({ t: "line", ...l, x1: l.x1 + o.x, x2: l.x2 + o.x, y1: l.y1 + o.y, y2: l.y2 + o.y });
      return;
    }
    if (el.tagName === "X-ICON") {
      items.push({ t: "icon", name: el.getAttribute("name"), color: hex(s.color), ...box(el) });
      return;
    }
    if (el.tagName === "TABLE") {
      const rows = [...el.rows];
      items.push({
        t: "table", ...box(el),
        cols: [...rows[0].cells].map((c) => box(c).w),
        rows: rows.map((r) => ({ h: box(r).h, fill: hex(getComputedStyle(r).backgroundColor), cells: [...r.cells].map((c) => ({ align: getComputedStyle(c).textAlign === "right" ? "right" : "left", runs: runsOf(c) })) })),
      });
      return;
    }
    const fill = el === sec ? "" : hex(s.backgroundColor);
    const bw = parseFloat(s.borderTopWidth);
    if (fill || (bw && el !== sec)) {
      const b = box(el);
      const r = s.borderRadius.includes("%") ? "round" : Math.max(...s.borderRadius.split(" ").map(parseFloat)) || 0;
      items.push({ t: "shape", fill, r, ...(bw ? { line: hex(s.borderTopColor), lw: bw, dash: s.borderTopStyle === "dashed" } : {}), ...b });
    }
    if (el !== sec && s.backgroundImage.startsWith("linear-gradient")) items.push({ t: "shade", ...box(el) });
    if (hasText(el)) {
      const b = box(el);
      const pad = [s.paddingLeft, s.paddingRight, s.paddingTop, s.paddingBottom].map((p) => parseFloat(p));
      const lh = lineHeight(el);
      const h = b.h - pad[2] - pad[3];
      items.push({ t: "text", x: b.x + pad[0], y: b.y + pad[2], w: +(b.w - pad[0] - pad[1]).toFixed(1), h, lh, lines: Math.round(h / lh), align: s.textAlign === "center" ? "center" : s.textAlign === "right" ? "right" : "left", runs: runsOf(el) });
      return;
    }
    [...el.children].forEach(visit);
  };
  visit(sec);
  const pg = sec.querySelector(".pg");
  const grad = getComputedStyle(sec).backgroundImage.match(/rgb\([^)]+\)/g);
  return {
    bg: grad ? grad.map(hex) : [hex(getComputedStyle(sec).backgroundColor)],
    page: pg ? { ...box(pg), color: hex(getComputedStyle(pg).color) } : null,
    title: sec.querySelector("h1,h2")?.textContent.trim() ?? "",
    notes: sec.querySelector("aside").textContent.trim(),
    items,
  };
}

/** Runs in the page: draws the deck's own elements (connectors, icons) and marks the charts, which PowerPoint draws itself. */
function prepare(id) {
  const svg = (w, h, inner) => `<svg class="wire" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${inner}</svg>`;
  document.querySelectorAll("x-connector").forEach((c) => {
    const color = getComputedStyle(c).color;
    const lw = parseFloat(c.style.borderWidth);
    const hexed = "#" + color.match(/\d+/g).slice(0, 3).map((x) => (+x).toString(16).padStart(2, "0")).join("");
    c.style.borderWidth = "0";
    if (!c.hasAttribute("x1")) {
      const w = parseFloat(c.style.width);
      c.style.cssText += ";position:relative;height:2px";
      c.dataset.lines = "[]";
      c.innerHTML = svg(w, 2, `<path d="M0 1H${w - 6}M${w - 18} -11L${w - 4} 1L${w - 18} 13" fill="none" stroke="${hexed}" stroke-width="${lw}"/>`);
      const r = c.getBoundingClientRect();
      const o = c.parentElement.getBoundingClientRect();
      c.dataset.lines = JSON.stringify([{ x1: r.x - o.x, y1: r.y + 1 - o.y, x2: r.right - o.x, y2: r.y + 1 - o.y, color: hexed.slice(1), lw, arrow: true }]);
      return;
    }
    const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((k) => +c.getAttribute(k));
    const mid = (y1 + y2) / 2;
    const pts = c.getAttribute("route") === "elbow" ? [[x1, y1], [x1, mid], [x2, mid], [x2, y2]] : [[x1, y1], [x2, y2]];
    c.style.cssText += ";position:absolute;left:0;top:0;width:1px;height:1px";
    c.innerHTML = svg(1, 1, `<polyline points="${pts.join(" ")}" fill="none" stroke="${hexed}" stroke-width="${lw}"/>`);
    c.dataset.lines = JSON.stringify(pts.slice(1).map((p, i) => ({ x1: pts[i][0], y1: pts[i][1], x2: p[0], y2: p[1], color: hexed.slice(1), lw })));
  });
  const icons = {
    Play: '<path d="M7 4L20 12L7 20Z" fill="currentColor"/>',
    CheckCircle: '<circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7.5 12.5L10.5 15.5L16.5 9" fill="none" stroke="currentColor" stroke-width="2"/>',
    Warning: '<path d="M12 3L22 20H2Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10V14.5M12 16.4V17.6" stroke="currentColor" stroke-width="2"/>',
  };
  document.querySelectorAll("x-icon").forEach((i) => (i.innerHTML = `<svg viewBox="0 0 24 24">${icons[i.getAttribute("name")]}</svg>`));
  const body = document.querySelector(".body");
  if (id === "bar-chart") {
    const rows = [...body.children];
    body.dataset.chart = JSON.stringify({ kind: "bar", labels: rows.map((r) => r.children[0].textContent), series: [{ name: "[అంశం]", values: rows.map((r) => +r.children[2].textContent) }] });
  }
  if (id === "line-chart") {
    const years = [1, 2, 3, 4, 5].map((n) => `[ఏడాది ${n}]`);
    body.dataset.chart = JSON.stringify({ kind: "line", labels: years, series: [{ name: "[అంశం 1]", values: [30, 42, 51, 63, 78] }, { name: "[అంశం 2]", values: [34, 38, 40, 41, 45] }] });
  }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(base);
const out = [];
const starts = Object.entries(deck.sections).map(([k, v]) => [k, deck.order.indexOf(v.start)]);
for (const [i, id] of deck.order.entries()) {
  const html = await fs.readFile(path.join(here, `source/${id}.html`), "utf8").catch(() => null);
  if (!html) continue; // the cover and the guide of the pack itself
  await page.setContent(`<!doctype html><html><head><base href="${base}">${fonts.map((f) => `<link rel="stylesheet" href="${f}">`).join("")}<style>${families(css)}${extra}</style></head><body>${families(html)}</body></html>`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(prepare, id);
  const png = (await page.screenshot()).toString("base64");
  const webp = await page.evaluate(async (b) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 1280; c.height = 720;
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, 1280, 720);
    return c.toDataURL("image/webp", 0.86).split(",")[1];
  }, png);
  await fs.writeFile(path.join(root, `public/slides/preview/${id}.webp`), Buffer.from(webp, "base64"));
  out.push({ id, group: starts.filter(([, at]) => at <= i).pop()[0], ...(await page.evaluate(readSlide)) });
}
await browser.close();
server.close();
await fs.writeFile(path.join(root, "src/content/slide-templates.json"), JSON.stringify(out));
console.log(`${out.length} slides`);
