import type PptxGenJS from "pptxgenjs";
import data from "@/content/slide-templates.json";
import { loadImage } from "./canvas";

/* Makes a PowerPoint file from the slide templates. Text, shapes, tables and charts stay editable. */

interface Box { x: number; y: number; w: number; h: number }
interface Run { text: string; size: number; color: string; bold?: boolean; head?: boolean; space?: number; br?: boolean }
type Item = Box & (
  | { t: "text"; lh: number; lines: number; align: "left" | "center" | "right"; runs: Run[] }
  | { t: "shape"; fill: string; r: number | "round"; line?: string; lw?: number; dash?: boolean }
  | { t: "shade" }
  | { t: "img"; src: string; fit: string; r: number; alt: string }
  | { t: "icon"; name: string; color: string }
  | { t: "table"; cols: number[]; rows: { h: number; fill: string; cells: { align: "left" | "right"; runs: Run[] }[] }[] }
  | { t: "chart"; kind: "bar" | "line"; labels: string[]; series: { name: string; values: number[] }[] }
  | { t: "line"; x1: number; y1: number; x2: number; y2: number; color: string; lw: number; arrow?: boolean }
);
interface Slide { id: string; bg: string[]; page: (Box & { color: string }) | null; notes: string; items: Item[] }

const all = data as unknown as Slide[];
export const notesOf = (id: string) => all.find((s) => s.id === id)?.notes ?? "";

// The slides are laid out on 1920 x 1080; a wide PowerPoint page is 13.333 inches, so one pixel is 1/144 inch or half a point.
const inch = (px: number) => px / 144;
const pt = (px: number) => px / 2;
const at = (b: Box) => ({ x: inch(b.x), y: inch(b.y), w: inch(b.w), h: inch(b.h) });
/** Nirmala UI comes with Windows and has Telugu and Latin letters. Ramabhadra is offered on the page for the headings. */
const BODY = "Nirmala UI";
const HEAD = "Ramabhadra";

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return { c, g: c.getContext("2d")! };
};

/** The picture cut to its frame, with round corners, so that "Change picture" keeps the place. */
async function picture(i: Extract<Item, { t: "img" }>) {
  const img = await loadImage(i.src);
  const { c, g } = canvas(i.w, i.h);
  if (i.r) {
    g.roundRect(0, 0, c.width, c.height, i.r);
    g.clip();
  }
  const scale = (i.fit === "contain" ? Math.min : Math.max)(i.w / img.naturalWidth, i.h / img.naturalHeight);
  const [w, h] = [img.naturalWidth * scale, img.naturalHeight * scale];
  g.drawImage(img, (i.w - w) / 2, (i.h - h) / 2, w, h);
  return c.toDataURL("image/png");
}

function gradient([from, to]: string[]) {
  const { c, g } = canvas(1920, 1080);
  const fill = g.createLinearGradient(210, -210, 1710, 1290);
  fill.addColorStop(0, `#${from}`);
  fill.addColorStop(1, `#${to}`);
  g.fillStyle = fill;
  g.fillRect(0, 0, 1920, 1080);
  return c.toDataURL("image/jpeg", 0.92);
}

const runs = (list: Run[]): PptxGenJS.TextProps[] =>
  list.map((r) => ({ text: r.text, options: { fontSize: pt(r.size), color: r.color, bold: !!r.bold, fontFace: r.head ? HEAD : BODY, charSpacing: r.space ? pt(r.space) : undefined, breakLine: !!r.br } }));

async function addItem(p: PptxGenJS, s: PptxGenJS.Slide, i: Item) {
  switch (i.t) {
    case "text": {
      // Another font may be a little wider, so one-line text never wraps, and longer text gets some room.
      const one = i.lines <= 1;
      s.addText(runs(i.runs), { ...at(i), margin: 0, align: i.align, valign: "top", wrap: !one, lineSpacing: pt(i.lh), fit: "none" });
      return;
    }
    case "shape": {
      const round = i.r === "round" || (typeof i.r === "number" && i.r >= Math.min(i.w, i.h) / 2 && Math.abs(i.w - i.h) < 2);
      const radius = !round && typeof i.r === "number" ? Math.min(i.r, i.w / 2, i.h / 2) : 0;
      s.addShape(round ? p.ShapeType.ellipse : radius ? p.ShapeType.roundRect : p.ShapeType.rect, {
        ...at(i),
        fill: i.fill ? { color: i.fill } : { type: "none" },
        line: i.line ? { color: i.line, width: pt(i.lw || 1), dashType: i.dash ? "dash" : "solid" } : { type: "none" },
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
        s.addChart(p.ChartType.bar, series, { ...at(i), ...text, barDir: "bar", chartColors: ["0A6A70", "0A6A70", "0A6A70", "0A6A70", "F5B300"], barGapWidthPct: 60, valAxisHidden: true, valGridLine: { style: "none" }, valAxisMinVal: 0, showValue: true, showLegend: false });
      else
        s.addChart(p.ChartType.line, series, { ...at(i), ...text, chartColors: ["0A6A70", "A8452A"], lineSize: 4, lineDataSymbolSize: 9, valAxisMinVal: 0, valAxisMaxVal: 100, valGridLine: { color: "CFDDDA", size: 0.75 }, showLegend: true, legendPos: "t", legendFontFace: BODY, legendFontSize: 16 });
      return;
    }
    case "line":
      s.addShape(p.ShapeType.line, {
        x: inch(Math.min(i.x1, i.x2)), y: inch(Math.min(i.y1, i.y2)), w: inch(Math.abs(i.x2 - i.x1)), h: inch(Math.abs(i.y2 - i.y1)),
        line: { color: i.color, width: pt(i.lw), endArrowType: i.arrow ? "triangle" : undefined },
      });
  }
}

/** Downloads the chosen slides, in the given order, as one PowerPoint file. */
export async function downloadSlides(ids: string[], name: string) {
  const { default: Pptx } = await import("pptxgenjs");
  const p = new Pptx();
  p.layout = "LAYOUT_WIDE";
  p.title = name;
  p.company = "Praja Vishwas Party";
  p.theme = { headFontFace: HEAD, bodyFontFace: BODY };
  for (const id of ids) {
    const slide = all.find((x) => x.id === id);
    if (!slide) continue;
    const s = p.addSlide();
    s.background = slide.bg.length > 1 ? { data: gradient(slide.bg) } : { color: slide.bg[0] };
    for (const i of slide.items) await addItem(p, s, i);
    if (slide.page) s.slideNumber = { ...at({ ...slide.page, x: slide.page.x + slide.page.w - 80, w: 80, h: 36 }), align: "right", fontFace: BODY, fontSize: 12, bold: true, color: slide.page.color, margin: 0 };
    s.addNotes(slide.notes);
  }
  await p.writeFile({ fileName: `${name}.pptx` });
}
