import { birthdayText, respectful } from "@/content/birthday";
import { BODY, GOLD, HEAD, ensureHeadFont, type Ctx } from "./factBrush";
import { SERIF, colors as c, ensureFonts, fit, loadImage, roundRect, wrap } from "./canvas";
import { garland, marigold, petals, seeded } from "./marigold";
import type { Lang } from "./letter-lang";

/* Birthday greeting pictures for leaders. Everything is drawn in the browser; the photo never leaves it. */

export type Shape = "post" | "story" | "wide";
export type Design = "festive" | "clean" | "photo";
export const sizes: Record<Shape, [number, number]> = { post: [1080, 1350], story: [1080, 1920], wide: [1600, 900] };

/** The part of the photo shown: zoom, and the centre as a share of the photo's width and height. */
export interface View { zoom: number; x: number; y: number }
export interface Greeting { design: Design; shape: Shape; lang: Lang; name: string; post: string; wish: string; photo: HTMLCanvasElement | null; view: View }
interface Box { x: number; y: number; w: number; h: number }

/** Where the photo sits in each design. */
export const frames: Record<Design, Record<Shape, Box>> = {
  festive: { post: { x: 310, y: 186, w: 460, h: 460 }, story: { x: 250, y: 270, w: 580, h: 580 }, wide: { x: 150, y: 180, w: 500, h: 500 } },
  clean: { post: { x: 548, y: 440, w: 452, h: 690 }, story: { x: 500, y: 640, w: 500, h: 900 }, wide: { x: 1000, y: 96, w: 480, h: 708 } },
  photo: { post: { x: 0, y: 0, w: 1080, h: 830 }, story: { x: 0, y: 0, w: 1080, h: 1230 }, wide: { x: 700, y: 0, w: 900, h: 900 } },
};

/** Size of the photo in the picture, and how far its centre may move before an edge shows. */
function placed(photo: HTMLCanvasElement, f: Box, v: View) {
  const k = Math.max(f.w / photo.width, f.h / photo.height) * v.zoom;
  const [w, h] = [photo.width * k, photo.height * k];
  const inside = (at: number, frame: number, size: number) => Math.min(1 - frame / size / 2, Math.max(frame / size / 2, at));
  return { w, h, x: inside(v.x, f.w, w), y: inside(v.y, f.h, h) };
}

/** The view after the photo is pulled by dx, dy pixels of the picture. */
export function pulled(g: Pick<Greeting, "design" | "shape" | "photo" | "view">, dx: number, dy: number): View {
  if (!g.photo) return g.view;
  const f = frames[g.design][g.shape];
  const p = placed(g.photo, f, g.view);
  return { zoom: g.view.zoom, x: p.x - dx / p.w, y: p.y - dy / p.h };
}

function photoIn(ctx: Ctx, g: Greeting, f: Box) {
  if (g.photo) {
    const p = placed(g.photo, f, g.view);
    ctx.drawImage(g.photo, f.x + f.w / 2 - p.x * p.w, f.y + f.h / 2 - p.y * p.h, p.w, p.h);
    return;
  }
  // The outline of a person, until a photo is added.
  const r = Math.min(f.w, f.h);
  const [x, y] = [f.x + f.w / 2, f.y + f.h * 0.42];
  ctx.fillStyle = "rgba(255,255,255,.28)";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.55, r * 0.32, r * 0.32, 0, Math.PI, 0);
  ctx.fill();
}

/* ---- Type. Telugu letters reach far above and below their line, so lines are placed by their real height. ---- */

interface Line { text: string; font: string; up: number; down: number; width: number }
interface Piece { lines: Line[]; h: number; lead: number; gap: number; paint: string | "gold3d"; cut: boolean }
interface Style { size: number; min: number; weight?: number; family?: string; rows?: number; gap?: number; paint: string; lead?: number }

const isTe = (s: string) => /[\u0C00-\u0C7F]/.test(s);
const headFace = (s: string) => (isTe(s) ? { weight: 400, family: HEAD } : { weight: 700, family: SERIF });

/** Text in at most `rows` lines, as large as the width allows. */
function piece(ctx: Ctx, text: string, w: number, s: Style): Piece {
  const { rows = 1, weight = 500, family = BODY, lead = 0.34 } = s;
  let size = s.size;
  let lines: string[];
  for (; ; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}`;
    lines = wrap(ctx, text.trim(), w);
    const whole = text.split(/\s+/).every((x) => ctx.measureText(x).width <= w);
    if ((whole && lines.length <= rows) || size - 2 < s.min) break;
  }
  const cut = lines.length > rows;
  if (cut) lines = [...lines.slice(0, rows - 1), fit(ctx, `${lines[rows - 1]}…`, w)];
  // Lines of about the same length, so that no word is left alone on the last one.
  else if (lines.length > 1 && !text.includes("\n")) {
    for (let nw = w - 20; nw > w * 0.5; nw -= 20) {
      const next = wrap(ctx, text.trim(), nw);
      if (next.length > lines.length || next.some((x) => ctx.measureText(x).width > nw)) break;
      lines = next;
    }
  }
  const font = ctx.font;
  const made = lines.map((t) => {
    const m = ctx.measureText(t);
    return { text: t, font, up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent, width: m.width };
  });
  // The same distance between all lines of one text.
  const [up, down] = [Math.max(...made.map((l) => l.up)), Math.max(...made.map((l) => l.down))];
  for (const l of made) [l.up, l.down] = [up, down];
  const leading = size * lead;
  return { lines: made, h: made.reduce((n, l) => n + l.up + l.down, 0) + leading * (made.length - 1), lead: leading, gap: s.gap ?? 24, paint: s.paint, cut };
}

function drawLine(ctx: Ctx, l: Line, x: number, base: number, paint: string) {
  ctx.font = l.font;
  if (paint !== "gold3d") {
    ctx.fillStyle = paint;
    ctx.fillText(l.text, x, base);
    return;
  }
  const depth = Math.max(4, Math.round((l.up + l.down) * 0.07));
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.5)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#7a4a06";
  ctx.fillText(l.text, x, base + depth);
  ctx.restore();
  for (let d = depth; d > 0; d--) {
    ctx.fillStyle = d > depth / 2 ? "#7a4a06" : "#a86c0c";
    ctx.fillText(l.text, x, base + d);
  }
  const g = ctx.createLinearGradient(0, base - l.up, 0, base + l.down);
  g.addColorStop(0, "#fff6cf");
  g.addColorStop(0.45, "#fdc935");
  g.addColorStop(1, "#ee9f12");
  ctx.fillStyle = g;
  ctx.fillText(l.text, x, base);
}

/** The pieces under each other, in the middle of the room from top to bottom. Centred, or from the left. */
function stack(ctx: Ctx, pieces: Piece[], x: number, w: number, top: number, bottom: number, centre: boolean) {
  const total = pieces.reduce((n, p, i) => n + p.h + (i ? p.gap : 0), 0);
  // With room to spare the pieces move a little apart; with too little they move closer.
  const gaps = pieces.slice(1).reduce((n, p) => n + p.gap, 0) || 1;
  const spread = Math.min(1.5, Math.max(0.45, (bottom - top - (total - gaps)) / gaps));
  let y = top + Math.max(0, (bottom - top - (total - gaps) - gaps * spread) / 2);
  pieces.forEach((p, i) => {
    if (i) y += p.gap * spread;
    p.lines.forEach((l, at) => {
      if (at) y += p.lead;
      drawLine(ctx, l, centre ? x + (w - l.width) / 2 : x, y + l.up, p.paint);
      y += l.up + l.down;
    });
  });
}

/** The emblem and the party name on one line, from the left or with its middle at x. */
function party(ctx: Ctx, mark: HTMLImageElement, lang: Lang, x: number, y: number, ink: string, centre: boolean) {
  const r = 32;
  const name = birthdayText[lang].party;
  const face = headFace(name);
  ctx.font = `${face.weight} ${lang === "te" ? 36 : 32}px ${face.family}`;
  const m = ctx.measureText(name);
  const left = centre ? x - (r * 2 + 18 + m.width) / 2 : x;
  ctx.save();
  ctx.beginPath();
  ctx.arc(left + r, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(mark, left, y - r, r * 2, r * 2);
  ctx.restore();
  ctx.fillStyle = ink;
  ctx.fillText(name, left + r * 2 + 18, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}

function fill(ctx: Ctx, w: number, h: number, paint: string | CanvasGradient) {
  ctx.fillStyle = paint;
  ctx.fillRect(0, 0, w, h);
}

/* ---- The three designs. `back` is under the photo and `front` over it; both stay the same while the text changes. ---- */

const layers = new Map<string, HTMLCanvasElement>();
function layer(key: string, [w, h]: [number, number], draw: (ctx: Ctx) => void) {
  let cv = layers.get(key);
  if (!cv) {
    cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    draw(cv.getContext("2d")!);
    layers.set(key, cv);
  }
  return cv;
}

type Draw = (ctx: Ctx, g: Greeting, mark: HTMLImageElement, words: { name: string; post: string; wish: string }) => boolean;

const festive: Draw = (ctx, g, mark, words) => {
  const size = sizes[g.shape];
  const [W, H] = size;
  const f = frames.festive[g.shape];
  const r = f.w / 2;
  const [x, y] = [f.x + r, f.y + r];
  const wide = g.shape === "wide";
  ctx.drawImage(layer(`festive:${g.shape}`, size, (b) => {
    const bg = b.createRadialGradient(x, y, r * 0.4, x, y, Math.hypot(W, H) * 0.72);
    bg.addColorStop(0, "#1a9195");
    bg.addColorStop(0.4, c.teal800);
    bg.addColorStop(1, "#031f21");
    fill(b, W, H, bg);
    // Rays from behind the photo.
    b.save();
    b.translate(x, y);
    const ray = b.createRadialGradient(0, 0, r, 0, 0, r * 3.4);
    ray.addColorStop(0, "rgba(253,201,80,.20)");
    ray.addColorStop(1, "rgba(253,201,80,0)");
    b.fillStyle = ray;
    for (let i = 0; i < 24; i++) {
      b.rotate(Math.PI / 12);
      b.beginPath();
      b.moveTo(0, 0);
      b.lineTo(W * 2, -W * 0.13);
      b.lineTo(W * 2, W * 0.13);
      b.fill();
    }
    b.restore();
    // Soft lights.
    const rnd = seeded(7);
    for (let i = 0; i < 34; i++) {
      const [lx, ly, lr] = [rnd() * W, rnd() * H, 5 + rnd() * 26];
      const lamp = b.createRadialGradient(lx, ly, 0, lx, ly, lr);
      lamp.addColorStop(0, `rgba(255,214,110,${0.1 + rnd() * 0.22})`);
      lamp.addColorStop(1, "rgba(255,214,110,0)");
      b.fillStyle = lamp;
      b.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
    }
    garland(b, W, wide ? 5 : 3, wide ? 58 : 62, wide ? 66 : 74);
    // The gold ring, with its shadow.
    b.save();
    b.shadowColor = "rgba(0,0,0,.55)";
    b.shadowBlur = 50;
    b.shadowOffsetY = 20;
    const ring = b.createLinearGradient(x - r, y - r, x + r, y + r);
    ["#fff0b8", "#f3b62a", "#b87a0c", "#fbd566", "#c98d12"].forEach((s, i) => ring.addColorStop(i / 4, s));
    b.fillStyle = ring;
    b.beginPath();
    b.arc(x, y, r + 22, 0, Math.PI * 2);
    b.fill();
    b.restore();
    b.fillStyle = "#6d4505";
    b.beginPath();
    b.arc(x, y, r + 5, 0, Math.PI * 2);
    b.fill();
    b.fillStyle = "#fff7da";
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      b.beginPath();
      b.arc(x + Math.cos(a) * (r + 13.5), y + Math.sin(a) * (r + 13.5), 3.2, 0, Math.PI * 2);
      b.fill();
    }
    const inside = b.createLinearGradient(0, f.y, 0, f.y + f.h);
    inside.addColorStop(0, "#f7ead0");
    inside.addColorStop(1, "#d9a94a");
    b.fillStyle = inside;
    b.beginPath();
    b.arc(x, y, r, 0, Math.PI * 2);
    b.fill();
  }), 0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  photoIn(ctx, g, f);
  ctx.restore();

  // The name on a gold plate over the foot of the ring.
  const te = g.lang === "te";
  const name = piece(ctx, words.name, wide ? 600 : 800, { ...headFace(words.name), size: te ? 58 : 52, min: 30, paint: c.teal950 });
  const [pw, ph] = [Math.max(name.lines[0].width + 110, r * 1.5), Math.max(92, name.h + 40)];
  const py = y + r - 26;
  for (const side of [-1, 1]) {
    marigold(ctx, x + side * (pw / 2 + 4), py + ph / 2 - 20, 74, "orange", 1);
    marigold(ctx, x + side * (pw / 2 + 12), py + ph / 2 + 28, 62, "yellow", 2);
  }
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.45)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 12;
  const gold = ctx.createLinearGradient(0, py, 0, py + ph);
  gold.addColorStop(0, "#ffe189");
  gold.addColorStop(0.5, GOLD);
  gold.addColorStop(1, "#e59a10");
  ctx.fillStyle = gold;
  roundRect(ctx, x - pw / 2, py, pw, ph, 18);
  ctx.fill();
  ctx.restore();
  stack(ctx, [name], x - pw / 2, pw, py, py + ph, true);
  const post = piece(ctx, words.post, wide ? 640 : 860, { size: 33, min: 24, rows: 2, weight: 600, paint: "#fff" });
  const under = py + ph + 22;
  stack(ctx, [post], x - 440, 880, under, under + post.h, true);

  const t = birthdayText[g.lang];
  const [cx, cw] = wide ? [770, 750] : [90, W - 180];
  const heading = t.heading.join(" ");
  const pieces = [
    piece(ctx, t.warm, cw, { size: te ? 46 : 38, min: 28, weight: te ? 400 : 600, family: te ? HEAD : SERIF, paint: "#ffe9b0" }),
    ...(wide || g.shape === "story"
      ? t.heading.map((s) => piece(ctx, s, cw, { ...headFace(s), size: wide ? 124 : 150, min: 60, paint: "gold3d", gap: te ? 22 : 26 }))
      : [piece(ctx, heading, cw, { ...headFace(heading), size: 118, min: 60, paint: "gold3d", gap: 22 })]),
    piece(ctx, words.wish, wide ? cw : cw - 40, { size: g.shape === "story" ? 40 : 34, min: 24, rows: 4, paint: "#fff", gap: 46 }),
  ];
  const foot = wide ? H - 74 : g.shape === "story" ? H - 200 : H - 70;
  stack(ctx, pieces, cx, cw, wide ? 210 : under + post.h + 26, foot - 54, true);
  party(ctx, mark, g.lang, cx + cw / 2, foot, "#fff", true);
  return [name, post, ...pieces].some((p) => p.cut);
};

function arch(ctx: Ctx, { x, y, w, h }: Box, out = 0) {
  const r = w / 2 + out;
  ctx.beginPath();
  ctx.moveTo(x - out, y + h + out);
  ctx.lineTo(x - out, y + w / 2);
  ctx.arc(x + w / 2, y + w / 2, r, Math.PI, 0);
  ctx.lineTo(x + w + out, y + h + out);
  ctx.closePath();
}

const clean: Draw = (ctx, g, mark, words) => {
  const size = sizes[g.shape];
  const [W, H] = size;
  const f = frames.clean[g.shape];
  const wide = g.shape === "wide";
  const story = g.shape === "story";
  const te = g.lang === "te";
  ctx.drawImage(layer(`clean:${g.shape}`, size, (b) => {
    fill(b, W, H, "#fbf7ee");
    // A pale gold sun behind the arch.
    const sun = b.createRadialGradient(f.x + f.w / 2, f.y + f.h * 0.45, 60, f.x + f.w / 2, f.y + f.h * 0.45, f.h * 0.95);
    sun.addColorStop(0, "rgba(245,179,0,.26)");
    sun.addColorStop(1, "rgba(245,179,0,0)");
    fill(b, W, H, sun);
    b.strokeStyle = "#e0a21a";
    b.lineWidth = 3;
    arch(b, f, 20);
    b.stroke();
    b.save();
    b.shadowColor = "rgba(5,43,45,.28)";
    b.shadowBlur = 44;
    b.shadowOffsetY = 18;
    const teal = b.createLinearGradient(0, f.y, 0, f.y + f.h);
    teal.addColorStop(0, "#17868a");
    teal.addColorStop(1, c.teal900);
    b.fillStyle = teal;
    arch(b, f);
    b.fill();
    b.restore();
  }), 0, 0);
  ctx.save();
  arch(ctx, f);
  ctx.clip();
  photoIn(ctx, g, f);
  ctx.restore();
  // Flowers at the foot of the arch.
  const base = f.y + f.h + 6;
  ([[-6, -4, 104, "orange"], [66, 22, 82, "yellow"], [-44, 44, 70, "yellow"], [20, 52, 66, "orange"]] as const).forEach(([dx, dy, s, kind], i) => marigold(ctx, f.x + dx, base + dy, s, kind, i));

  const t = birthdayText[g.lang];
  const left = wide ? 100 : 80;
  const headW = wide ? 780 : W - left * 2;
  const headTop = wide ? 76 : story ? 200 : 70;
  const heading = [
    piece(ctx, t.warm, headW, { size: te ? 48 : 38, min: 28, weight: te ? 400 : 600, family: te ? HEAD : SERIF, paint: "#b87a0c" }),
    ...t.heading.map((s) => piece(ctx, s, headW, { ...headFace(s), size: (wide ? 122 : story ? 156 : 128) * (te ? 1 : 1.06), min: 60, paint: c.teal900, gap: te ? 24 : 30 })),
  ];
  const headEnd = wide ? 420 : story ? 596 : 418;
  stack(ctx, heading, left, headW, headTop, headEnd, false);
  const colW = wide ? 760 : f.x - left - 50;
  const foot = wide ? H - 72 : story ? H - 210 : H - 84;
  const name = piece(ctx, words.name, colW, { ...headFace(words.name), size: te ? 60 : 56, min: 30, rows: wide ? 1 : 3, paint: c.teal700, lead: 0.24 });
  const post = piece(ctx, words.post, colW, { size: 31, min: 23, rows: 3, weight: 600, paint: c.ink, gap: 24 });
  const wish = piece(ctx, words.wish, colW, { size: story ? 36 : 32, min: 23, rows: wide ? 3 : 9, paint: c.muted, gap: 44, lead: 0.3 });
  const top = wide ? 452 : f.y + (story ? 60 : 30);
  ctx.fillStyle = GOLD;
  ctx.fillRect(left, top, 84, 7);
  const body = [name, post, wish];
  const need = body.reduce((n, p, i) => n + p.h + (i ? p.gap : 0), 0);
  stack(ctx, body, left, colW, top + 36, wide ? foot - 56 : Math.min(f.y + f.h, top + 36 + need * 1.12), false);
  party(ctx, mark, g.lang, left, foot, c.teal900, false);
  return [...heading, ...body].some((p) => p.cut);
};

const bigPhoto: Draw = (ctx, g, mark, words) => {
  const size = sizes[g.shape];
  const [W, H] = size;
  const f = frames.photo[g.shape];
  const wide = g.shape === "wide";
  const story = g.shape === "story";
  const te = g.lang === "te";
  const back = ctx.createLinearGradient(0, 0, wide ? W : 0, H);
  back.addColorStop(0, "#1a8c90");
  back.addColorStop(1, c.teal950);
  fill(ctx, W, H, back);
  ctx.save();
  ctx.beginPath();
  ctx.rect(f.x, f.y, f.w, f.h);
  ctx.clip();
  photoIn(ctx, g, f);
  ctx.restore();
  ctx.drawImage(layer(`photo:${g.shape}`, size, (b) => {
    const deep = "5,43,45";
    const g1 = wide ? b.createLinearGradient(f.x, 0, f.x + f.w * 0.52, 0) : b.createLinearGradient(0, f.y + f.h, 0, f.y + f.h * 0.5);
    [[0, 1], [0.12, 0.97], [0.45, 0.62], [0.75, 0.2], [1, 0]].forEach(([at, a]) => g1.addColorStop(at, `rgba(${deep},${a})`));
    fill(b, W, H, g1);
    const glow = wide ? b.createRadialGradient(300, H, 40, 300, H, 900) : b.createRadialGradient(W / 2, H + 80, 40, W / 2, H + 80, 760);
    glow.addColorStop(0, "rgba(26,145,149,.55)");
    glow.addColorStop(1, "rgba(26,145,149,0)");
    fill(b, W, H, glow);
    petals(b, W, H, wide ? 26 : 30, 21, (x, y) => (wide ? (x < 720 && (y < 90 || y > H - 18 || x < 60)) || (x > W - 110 && y > 420) : y > f.h * 0.72 && (x < 74 || x > W - 74 || y > H - 18)));
  }), 0, 0);

  const t = birthdayText[g.lang];
  const heading = t.heading.join(" ");
  const [x, w] = wide ? [90, 780] : [80, W - 160];
  const pieces = [
    piece(ctx, t.warm, w, { size: te ? 44 : 36, min: 26, weight: te ? 400 : 600, family: te ? HEAD : SERIF, paint: "#ffe9b0" }),
    ...(wide || story ? t.heading.map((s) => piece(ctx, s, w, { ...headFace(s), size: wide ? 124 : 148, min: 60, paint: "gold3d", gap: 24 })) : [piece(ctx, heading, w, { ...headFace(heading), size: 118, min: 60, paint: "gold3d", gap: 20 })]),
    piece(ctx, words.name, w, { ...headFace(words.name), size: te ? 60 : 54, min: 32, paint: "#fff", gap: 46 }),
    piece(ctx, words.post, w, { size: 32, min: 24, rows: 2, weight: 600, paint: GOLD, gap: 20 }),
    piece(ctx, words.wish, w, { size: story ? 36 : 31, min: 23, rows: 4, paint: "rgba(255,255,255,.92)", gap: 32 }),
  ];
  const foot = story ? H - 200 : H - 74;
  stack(ctx, pieces, x, w, wide ? 80 : story ? 1010 : 690, foot - 58, !wide);
  party(ctx, mark, g.lang, wide ? x : W / 2, foot, "#fff", !wide);
  return pieces.some((p) => p.cut);
};

const designs: Record<Design, Draw> = { festive, clean, photo: bigPhoto };

/** Loads what the drawing needs. Drawing itself is then instant, so the photo can be moved smoothly. */
export async function birthdayTools() {
  const [mark] = await Promise.all([loadImage("/brand/mark.png"), ensureFonts(), ensureHeadFont()]);
  return mark;
}

/** Draws the greeting. Returns true if some text was too long and ends in "…". */
export function drawBirthday(canvas: HTMLCanvasElement, g: Greeting, mark: HTMLImageElement) {
  [canvas.width, canvas.height] = sizes[g.shape];
  const t = birthdayText[g.lang];
  const name = g.name.trim();
  return designs[g.design](canvas.getContext("2d")!, g, mark, {
    name: name ? (g.lang === "te" ? respectful(name) : name) : t.name,
    post: g.post.trim() || (name ? "" : t.post),
    wish: g.wish,
  });
}
