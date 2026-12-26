import { seriesOf, shown } from "./dom";

/* Reads a finished slide back as texts, shapes, pictures and tables, for the PowerPoint and the PDF file. */

export interface Box { x: number; y: number; w: number; h: number }
export interface Run { text: string; size: number; color: string; bold?: boolean; head?: boolean; space?: number; br?: boolean }
export type Item = Box & (
  | { t: "text"; lh: number; lines: number; align: "left" | "center" | "right"; runs: Run[] }
  | { t: "shape"; fill: string; r: number | "round"; line?: string; lw?: number }
  | { t: "shade" }
  | { t: "img"; src: string; fit: string; r: number; alt: string }
  | { t: "svg"; src: string }
  | { t: "icon"; name: string; color: string }
  | { t: "table"; grid: string; cols: number[]; rows: { h: number; fill: string; cells: { align: "left" | "right"; fill: string; runs: Run[] }[] }[] }
  | { t: "chart"; kind: "bar" | "line"; labels: string[]; series: { name: string; values: number[] }[] }
  | { t: "line"; pts: [number, number][]; color: string; lw: number; arrow: boolean }
);
/** One piece of a text line, exactly where the browser put it. */
export interface Piece { text: string; x: number; y: number; font: string; color: string; space: string }
export interface Slide { bg: string[]; page: (Box & { color: string }) | null; notes: string; items: Item[]; pieces: Piece[] }

const hex = (c: string) => {
  const m = c.match(/[\d.]+/g)?.map(Number) ?? [];
  if (!m.length || m[3] === 0) return "";
  return m.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, "0")).join("").toUpperCase();
};
const box = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
};

function runsOf(el: Element) {
  const out: Run[] = [];
  const walk = (n: Node) => {
    if (n.nodeType === 3) {
      const text = n.textContent!.replace(/\s+/g, " ");
      if (!text.trim() && !out.length) return;
      const s = getComputedStyle(n.parentElement!);
      out.push({ text, size: parseFloat(s.fontSize), color: hex(s.color), bold: +s.fontWeight >= 600, head: /Ramabhadra/.test(s.fontFamily.split(",")[0]), space: parseFloat(s.letterSpacing) || 0 });
    } else if (n.nodeName === "BR") {
      if (out.length) out[out.length - 1].br = true;
    } else if (shown(n as Element)) n.childNodes.forEach(walk);
  };
  el.childNodes.forEach(walk);
  if (out.length) out[out.length - 1].br = false;
  return out;
}

const hasText = (el: Element) => [...el.childNodes].some((n) => (n.nodeType === 3 && n.textContent!.trim()) || ["SPAN", "B", "BR"].includes(n.nodeName));

function chartOf(sec: HTMLElement): Omit<Extract<Item, { t: "chart" }>, keyof Box> | null {
  const text = (el: Element) => runsOf(el).map((r) => r.text).join("").trim();
  if (sec.id === "bar-chart") {
    const rows = [...sec.querySelectorAll(".body > .row")];
    return { t: "chart", kind: "bar", labels: rows.map((r) => text(r.children[0])), series: [{ name: " ", values: rows.map((r) => parseFloat(text(r.children[2]).replace(/[^\d.]/g, "")) || 0) }] };
  }
  const series = seriesOf(sec);
  if (!series) return null;
  const p = [...sec.querySelectorAll(".body p")];
  return { t: "chart", kind: "line", labels: p.slice(5, 10).map(text), series: series.map((values, i) => ({ name: text(p[10 + i]).replace(/^[\d.]+\s*/, ""), values })) };
}

/** The words of every text, line by line as the browser broke them. */
function piecesOf(sec: HTMLElement) {
  const out: Piece[] = [];
  const range = document.createRange();
  const walk = (n: Node) => {
    if (n.nodeType !== 3) {
      const el = n as Element;
      if (el.nodeName !== "ASIDE" && el.nodeName !== "svg" && (el === sec || shown(el))) n.childNodes.forEach(walk);
      return;
    }
    if (!n.textContent!.trim()) return;
    const s = getComputedStyle(n.parentElement!);
    const style = { font: `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`, color: s.color, space: s.letterSpacing === "normal" ? "0px" : s.letterSpacing };
    let last: Piece | null = null;
    for (const m of n.textContent!.matchAll(/\S+\s*/g)) {
      range.setStart(n, m.index);
      range.setEnd(n, m.index + m[0].trimEnd().length);
      const rects = range.getClientRects();
      if (!rects.length) continue;
      const word = m[0].replace(/\s+/g, " ");
      if (rects.length > 1 && Math.abs(rects[rects.length - 1].y - rects[0].y) > 2) {
        // One long word broken over lines: letter by letter.
        last = null;
        for (const { segment, index } of new Intl.Segmenter().segment(m[0].trimEnd())) {
          range.setStart(n, m.index + index);
          range.setEnd(n, m.index + index + segment.length);
          const r = range.getBoundingClientRect();
          if (last && Math.abs(last.y - r.y) < 2) last.text += segment;
          else out.push((last = { text: segment, x: r.x, y: r.y, ...style }));
        }
        last = null;
        continue;
      }
      if (last && Math.abs(last.y - rects[0].y) < 2) last.text += word;
      else out.push((last = { text: word, x: rects[0].x, y: rects[0].y, ...style }));
    }
  };
  walk(sec);
  return out;
}

/** The slide must be drawn at its full size at the top left corner of the window (see offstage). */
export function readSlide(sec: HTMLElement, charts: boolean): Slide {
  const items: Item[] = [];
  const chart = charts ? chartOf(sec) : null;
  const visit = (el: HTMLElement) => {
    if (el.tagName === "ASIDE" || el.classList.contains("pg") || (el !== sec && !shown(el))) return;
    const s = getComputedStyle(el);
    const b = box(el);
    if (el.tagName === "IMG") {
      items.push({ t: "img", src: el.getAttribute("src")!, fit: s.objectFit, r: parseFloat(s.borderRadius) || 0, alt: (el as HTMLImageElement).alt, ...b });
      return;
    }
    if (chart && el.classList.contains("body")) {
      items.push({ ...chart, ...b });
      return;
    }
    if (el.tagName === "X-CONNECTOR") {
      const at = box(el.parentElement!);
      const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((k) => Number(el.getAttribute(k)));
      const mid = (y1 + y2) / 2;
      const path: [number, number][] = !el.hasAttribute("x1") ? [[b.x, b.y + 1], [b.x + b.w, b.y + 1]] : (el.getAttribute("route") === "elbow" ? [[x1, y1], [x1, mid], [x2, mid], [x2, y2]] : [[x1, y1], [x2, y2]]).map(([x, y]) => [x + at.x, y + at.y]);
      items.push({ t: "line", pts: path, color: hex(s.color), lw: Number(el.dataset.lw), arrow: !el.hasAttribute("x1"), ...b });
      return;
    }
    if (el.tagName === "X-ICON") {
      items.push({ t: "icon", name: el.getAttribute("name")!, color: hex(s.color), ...b });
      return;
    }
    if (el instanceof HTMLTableElement) {
      const rows = [...el.rows];
      items.push({
        t: "table", ...b,
        grid: parseFloat(getComputedStyle(rows[rows.length - 1].cells[0]).borderTopWidth) ? hex(getComputedStyle(rows[rows.length - 1].cells[0]).borderTopColor) : "",
        cols: [...rows[0].cells].map((c) => box(c).w),
        rows: rows.map((r) => ({ h: box(r).h, fill: hex(getComputedStyle(r).backgroundColor), cells: [...r.cells].map((c) => ({ fill: hex(getComputedStyle(c).backgroundColor), align: getComputedStyle(c).textAlign === "right" ? "right" as const : "left" as const, runs: runsOf(c) })) })),
      });
      return;
    }
    if (el.nodeName === "svg") {
      // The map, and in the PDF the lines of the line chart. (In PowerPoint that is a real chart.)
      const copy = el.cloneNode(true) as HTMLElement;
      copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      copy.removeAttribute("style");
      items.push({ t: "svg", src: `data:image/svg+xml,${encodeURIComponent(copy.outerHTML)}`, ...b });
      return;
    }
    const fill = el === sec ? "" : hex(s.backgroundColor);
    const bw = parseFloat(s.borderTopWidth);
    if (el !== sec && (fill || bw)) {
      const r = s.borderRadius.includes("%") ? ("round" as const) : Math.max(...s.borderRadius.split(" ").map(parseFloat)) || 0;
      items.push({ t: "shape", fill, r, ...(bw ? { line: hex(s.borderTopColor), lw: bw } : {}), ...b });
    }
    if (el !== sec && s.backgroundImage.startsWith("linear-gradient")) items.push({ t: "shade", ...b });
    if (hasText(el)) {
      const runs = runsOf(el);
      if (!runs.length) return;
      const [l, r, t, u] = [s.paddingLeft, s.paddingRight, s.paddingTop, s.paddingBottom].map(parseFloat);
      const lh = parseFloat(s.lineHeight);
      const h = b.h - t - u - 2 * bw;
      items.push({ t: "text", x: b.x + l + bw, y: b.y + t + bw, w: b.w - l - r - 2 * bw, h, lh, lines: Math.round(h / lh), align: s.textAlign === "center" ? "center" : s.textAlign === "right" ? "right" : "left", runs });
      return;
    }
    [...el.children].forEach((c) => visit(c as HTMLElement));
  };
  visit(sec);
  const pg = sec.querySelector(".pg");
  const back = getComputedStyle(sec);
  const grad = back.backgroundImage.match(/rgb\([^)]+\)/g);
  return {
    bg: grad ? grad.map(hex) : [hex(back.backgroundColor)],
    page: pg ? { ...box(pg), color: hex(getComputedStyle(pg).color) } : null,
    notes: sec.querySelector("aside")?.textContent?.trim() ?? "",
    items,
    pieces: charts ? [] : piecesOf(sec),
  };
}
