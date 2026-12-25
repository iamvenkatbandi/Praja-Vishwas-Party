import type PptxGenJS from "pptxgenjs";
import { download, fileSafe, loadImage, toBlob } from "../docs/canvas";
import { imagesToPdf, pageImage, type PageImage } from "../docs/pdf";
import { mountSlide, slideFonts, slideLangs, type SlideLang } from "./dom";
import { readSlide, type Box, type Item, type Run, type Slide } from "./read";

/* Makes the PowerPoint and the PDF file of a presentation, in the browser. */

export interface Presentation { name: string; lang: SlideLang; slides: { key: string; id: string; html: string }[] }

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return { c, g: c.getContext("2d")! };
};

/** Draws each slide at full size where nobody sees it, and hands it over. */
async function offstage(p: Presentation, take: (sec: HTMLElement, at: number) => Promise<void>) {
  await slideFonts();
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "position:fixed;left:0;top:0;z-index:-1;visibility:visible;pointer-events:none;opacity:0";
  document.body.append(host);
  try {
    for (const [i, s] of p.slides.entries()) await take(mountSlide(host, s.html, p.lang, i + 1), i);
  } finally {
    host.remove();
  }
}
const fileName = (p: Presentation) => fileSafe([p.name, p.lang === "both" ? "" : slideLangs[p.lang]].filter(Boolean).join(" "));

function drawPicture(g: CanvasRenderingContext2D, img: HTMLImageElement, i: Box & { fit: string; r: number }) {
  g.save();
  g.beginPath();
  g.roundRect(i.x, i.y, i.w, i.h, i.r);
  g.clip();
  const scale = (i.fit === "contain" ? Math.min : Math.max)(i.w / img.naturalWidth, i.h / img.naturalHeight);
  const [w, h] = [img.naturalWidth * scale, img.naturalHeight * scale];
  g.drawImage(img, i.x + (i.w - w) / 2, i.y + (i.h - h) / 2, w, h);
  g.restore();
}
function drawBack(g: CanvasRenderingContext2D, [from, to]: string[]) {
  const fill = g.createLinearGradient(210, -210, 1710, 1290);
  fill.addColorStop(0, `#${from}`);
  fill.addColorStop(1, `#${to ?? from}`);
  g.fillStyle = fill;
  g.fillRect(0, 0, 1920, 1080);
}

/* ---------- PDF: each slide is one picture, so it looks the same on every computer ---------- */

const icons: Record<string, (g: CanvasRenderingContext2D) => void> = {
  Play: (g) => g.fill(new Path2D("M7 4L20 12L7 20Z")),
  CheckCircle: (g) => g.stroke(new Path2D("M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M7.5 12.5L10.5 15.5L16.5 9")),
  Warning: (g) => g.stroke(new Path2D("M12 3L22 20H2ZM12 10V14.5M12 16.4V17.6")),
};

async function paint(sec: HTMLElement, slide: Slide) {
  const k = 1.5;
  const { c, g } = canvas(1920 * k, 1080 * k);
  g.scale(k, k);
  drawBack(g, slide.bg);
  for (const i of slide.items) {
    if (i.t === "shape") {
      const lw = i.lw ?? 0;
      g.beginPath();
      if (i.r === "round") g.ellipse(i.x + i.w / 2, i.y + i.h / 2, (i.w - lw) / 2, (i.h - lw) / 2, 0, 0, 7);
      else g.roundRect(i.x + lw / 2, i.y + lw / 2, i.w - lw, i.h - lw, Math.min(i.r, i.w / 2, i.h / 2));
      if (i.fill) {
        g.fillStyle = `#${i.fill}`;
        g.fill();
      }
      if (i.line) {
        g.strokeStyle = `#${i.line}`;
        g.lineWidth = lw;
        g.stroke();
      }
    } else if (i.t === "shade") {
      const fill = g.createLinearGradient(0, i.y, 0, i.y + i.h);
      fill.addColorStop(0, "rgba(4,44,47,0)");
      fill.addColorStop(0.6, "rgba(4,44,47,.96)");
      g.fillStyle = fill;
      g.fillRect(i.x, i.y, i.w, i.h);
    } else if (i.t === "img") drawPicture(g, await loadImage(i.src), i);
    else if (i.t === "svg") g.drawImage(await loadImage(i.src), i.x, i.y, i.w, i.h);
    else if (i.t === "icon") {
      g.save();
      g.translate(i.x, i.y);
      g.scale(i.w / 24, i.h / 24);
      g.fillStyle = g.strokeStyle = `#${i.color}`;
      g.lineWidth = 2;
      icons[i.name]?.(g);
      g.restore();
    } else if (i.t === "table") {
      let y = i.y;
      for (const r of i.rows) {
        if (r.fill) {
          g.fillStyle = `#${r.fill}`;
          g.fillRect(i.x, y, i.w, r.h);
        } else if (i.grid) {
          g.strokeStyle = `#${i.grid}`;
          g.lineWidth = 1;
          i.cols.reduce((x, w) => (g.strokeRect(x, y, w, r.h), x + w), i.x);
        }
        y += r.h;
      }
    } else if (i.t === "line") {
      g.strokeStyle = `#${i.color}`;
      g.lineWidth = i.lw;
      g.beginPath();
      i.pts.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y)));
      if (i.arrow) {
        const [x, y] = i.pts[1];
        g.moveTo(x - 16, y - 12);
        g.lineTo(x - 2, y);
        g.lineTo(x - 16, y + 12);
      }
      g.stroke();
    }
  }
  g.textBaseline = "alphabetic";
  for (const t of slide.pieces) {
    g.font = t.font;
    g.letterSpacing = t.space;
    g.fillStyle = t.color;
    g.fillText(t.text.trimEnd(), t.x, t.y + g.measureText("x").fontBoundingBoxAscent);
  }
  if (slide.page) {
    g.font = '600 24px "Inter Variable"';
    g.letterSpacing = "0px";
    g.fillStyle = `#${slide.page.color}`;
    g.fillText(sec.querySelector<HTMLElement>(".pg")!.dataset.n!, slide.page.x, slide.page.y + g.measureText("x").fontBoundingBoxAscent);
  }
  return c;
}

export async function downloadPdf(p: Presentation) {
  const pages: PageImage[] = [];
  await offstage(p, async (sec) => {
    pages.push(await pageImage(await paint(sec, readSlide(sec, false))));
  });
  download(imagesToPdf(pages, 338.67, 190.5, p.name), `${fileName(p)}.pdf`);
}

/** Each slide as a picture, for Live Manager. */
export async function slidePictures(p: Presentation) {
  const out: Blob[] = [];
  await offstage(p, async (sec) => {
    const { c, g } = canvas(1920, 1080);
    g.drawImage(await paint(sec, readSlide(sec, false)), 0, 0, 1920, 1080);
    out.push(await toBlob(c, "image/jpeg", 0.92));
  });
  return out;
}

/* ---------- PowerPoint: text, shapes, tables and charts stay editable ---------- */

// The slides are laid out on 1920 x 1080; a wide PowerPoint page is 13.333 inches, so one pixel is 1/144 inch or half a point.
const inch = (px: number) => px / 144;
const pt = (px: number) => px / 2;
const at = (b: Box) => ({ x: inch(b.x), y: inch(b.y), w: inch(b.w), h: inch(b.h) });
/** Nirmala UI comes with Windows and has Telugu and Latin letters. Ramabhadra is offered on the page for the headings. */
const BODY = "Nirmala UI";
const HEAD = "Ramabhadra";

/** The picture cut to its frame, with round corners, so that "Change picture" keeps the place. */
async function picture(i: Extract<Item, { t: "img" }>) {
  const { c, g } = canvas(i.w, i.h);
  drawPicture(g, await loadImage(i.src), { ...i, x: 0, y: 0 });
  return c.toDataURL("image/png");
}
function gradient(colors: string[]) {
  const { c, g } = canvas(1920, 1080);
  drawBack(g, colors);
  return c.toDataURL("image/jpeg", 0.92);
}
const runs = (list: Run[]): PptxGenJS.TextProps[] =>
  list.map((r) => ({ text: r.text, options: { fontSize: +pt(r.size).toFixed(1), color: r.color, bold: !!r.bold, fontFace: r.head ? HEAD : BODY, charSpacing: r.space ? pt(r.space) : undefined, breakLine: !!r.br } }));

async function addItem(p: PptxGenJS, s: PptxGenJS.Slide, i: Item) {
  switch (i.t) {
    case "text": {
      // Another font may be a little wider, so one-line text never wraps, and longer text gets some room.
      const one = i.lines <= 1;
      s.addText(runs(i.runs), { ...at(i), margin: 0, align: i.align, valign: "top", wrap: !one, lineSpacing: +pt(i.lh).toFixed(1), fit: "none" });
      return;
    }
    case "shape": {
      const round = i.r === "round" || (i.r >= Math.min(i.w, i.h) / 2 && Math.abs(i.w - i.h) < 2);
      const radius = !round && typeof i.r === "number" ? Math.min(i.r, i.w / 2, i.h / 2) : 0;
      s.addShape(round ? p.ShapeType.ellipse : radius ? p.ShapeType.roundRect : p.ShapeType.rect, {
        ...at(i),
        fill: i.fill ? { color: i.fill } : { type: "none" },
        line: i.line ? { color: i.line, width: pt(i.lw || 1) } : { type: "none" },
        rectRadius: radius ? inch(radius) : undefined,
      });
      return;
    }
    case "shade":
      s.addShape(p.ShapeType.rect, { ...at({ ...i, y: i.y + i.h * 0.12, h: i.h * 0.88 }), fill: { color: "042C2F", transparency: 25 }, line: { type: "none" } });
      return;
    case "img":
      s.addImage({ data: await picture(i), ...at(i), altText: i.alt });
      return;
    case "svg": {
      const { c, g } = canvas(i.w * 2, i.h * 2);
      g.drawImage(await loadImage(i.src), 0, 0, c.width, c.height);
      s.addImage({ data: c.toDataURL("image/png"), ...at(i) });
      return;
    }
    case "icon":
      if (i.name === "Play") s.addShape(p.ShapeType.triangle, { ...at(i), rotate: 90, fill: { color: i.color }, line: { type: "none" } });
      else s.addText(i.name === "Warning" ? "✕" : "✓", { ...at(i), shape: p.ShapeType.ellipse, fill: { color: i.color }, color: "FFFFFF", bold: true, fontFace: "Segoe UI Symbol", fontSize: 14, align: "center", valign: "middle", margin: 0 });
      return;
    case "table":
      s.addTable(
        i.rows.map((r) => r.cells.map((c) => ({ text: runs(c.runs) as unknown as PptxGenJS.TableCell[], options: { align: c.align, valign: "middle" as const, fill: r.fill ? { color: r.fill } : undefined, margin: [0, 0.14, 0, 0.14] as [number, number, number, number] } }))),
        { x: inch(i.x), y: inch(i.y), w: inch(i.w), colW: i.cols.map(inch), rowH: i.rows.map((r) => inch(r.h)), border: { type: "solid", pt: 0.75, color: "CFDDDA" } },
      );
      return;
    case "chart": {
      const text = { catAxisLabelFontFace: BODY, valAxisLabelFontFace: BODY, dataLabelFontFace: BODY, catAxisLabelFontSize: 16, valAxisLabelFontSize: 12, dataLabelFontSize: 16, catAxisLabelColor: "1E2B2C", valAxisLabelColor: "51605F", dataLabelColor: "1E2B2C" };
      // PowerPoint draws bars from the bottom up, so they go in last first.
      const list = <T,>(x: T[]) => (i.kind === "bar" ? [...x].reverse() : x);
      const series = i.series.map((x) => ({ name: x.name, labels: list(i.labels), values: list(x.values) }));
      if (i.kind === "bar")
        s.addChart(p.ChartType.bar, series, { ...at(i), ...text, barDir: "bar", chartColors: i.labels.map((_, n) => (n === i.labels.length - 1 ? "F5B300" : "0A6A70")), barGapWidthPct: 60, valAxisHidden: true, valGridLine: { style: "none" }, valAxisMinVal: 0, showValue: true, showLegend: false });
      else
        s.addChart(p.ChartType.line, series, { ...at(i), ...text, chartColors: ["0A6A70", "A8452A"], lineSize: 4, lineDataSymbolSize: 9, valAxisMinVal: 0, valGridLine: { color: "CFDDDA", size: 0.75 }, showLegend: true, legendPos: "t", legendFontFace: BODY, legendFontSize: 16 });
      return;
    }
    case "line":
      i.pts.slice(1).forEach(([x2, y2], n) => {
        const [x1, y1] = i.pts[n];
        s.addShape(p.ShapeType.line, { ...at({ x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) }), line: { color: i.color, width: pt(i.lw), endArrowType: i.arrow ? "triangle" : undefined } });
      });
  }
}

export async function downloadPptx(p: Presentation) {
  const { default: Pptx } = await import("pptxgenjs");
  const x = new Pptx();
  x.layout = "LAYOUT_WIDE";
  x.title = p.name;
  x.company = "Praja Vishwas Party";
  x.theme = { headFontFace: HEAD, bodyFontFace: BODY };
  await offstage(p, async (sec) => {
    const slide = readSlide(sec, true);
    const s = x.addSlide();
    s.background = slide.bg.length > 1 ? { data: gradient(slide.bg) } : { color: slide.bg[0] };
    for (const i of slide.items) await addItem(x, s, i);
    if (slide.page) s.slideNumber = { ...at({ ...slide.page, x: slide.page.x + slide.page.w - 80, w: 80, h: 36 }), align: "right", fontFace: BODY, fontSize: 12, bold: true, color: slide.page.color, margin: 0 };
    s.addNotes(slide.notes);
  });
  download((await x.write({ outputType: "blob" })) as Blob, `${fileName(p)}.pptx`);
}
