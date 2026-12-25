import nameUrl from "@fontsource/gurajada/files/gurajada-telugu-400-normal.woff2?url";
import nibUrl from "@fontsource/ntr/files/ntr-telugu-400-normal.woff2?url";
import { birthdayText, respectful } from "@/content/birthday";
import { BODY, GOLD, HEAD, ensureHeadFont, type Ctx } from "./factBrush";
import { SERIF, colors as c, ensureFonts, fit, loadImage, wrap } from "./canvas";
import type { Cutout } from "./cutout";
import type { Lang } from "./letter-lang";

/*
 * Birthday greeting pictures for leaders. Everything is drawn in the browser; the photo never leaves it.
 * The backgrounds in public/birthday were made in Blender with scripts/birthday/backgrounds.py; the frame is open where
 * the photo shows through.
 */

export type Shape = "post" | "story" | "wide";
export type Design = "curve" | "lines" | "frame";
export const sizes: Record<Shape, [number, number]> = { post: [1080, 1350], story: [1080, 1920], wide: [1600, 900] };
/** Designs that show the leader cut out of the photo. */
export const needsCutout = (d: Design) => d !== "frame";

/** How the photo was moved: zoom, and the shift as a share of the photo's box. */
export interface View { zoom: number; x: number; y: number }
export interface Photo { full: HTMLCanvasElement; cutout: Cutout | null }
export interface Greeting { design: Design; shape: Shape; lang: Lang; name: string; post: string; wish: string; photo: Photo | null; view: View }
interface Box { x: number; y: number; w: number; h: number }

/** The leader's box: the head touches its top and stands in the middle, and nobody ends above its foot. */
const people: Record<Shape, Box> = {
  post: { x: 220, y: 436, w: 640, h: 476 },
  story: { x: 160, y: 596, w: 760, h: 650 },
  wide: { x: 160, y: 330, w: 470, h: 572 },
};
/** The opening of the gold frame, a little larger than what shows. */
const openings: Record<Shape, Box> = {
  post: { x: 240, y: 105, w: 600, h: 580 },
  story: { x: 220, y: 250, w: 640, h: 740 },
  wide: { x: 160, y: 165, w: 460, h: 570 },
};
const boxOf = (g: Pick<Greeting, "design" | "shape">) => (needsCutout(g.design) ? people : openings)[g.shape];

const between = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Where the picture goes for a view, with the view kept inside its limits. */
function placed(g: Pick<Greeting, "design" | "shape" | "photo" | "view">) {
  const f = boxOf(g);
  const { zoom } = g.view;
  if (needsCutout(g.design)) {
    const cut = g.photo?.cutout;
    if (!cut) return null;
    const { box: { x: bx, y: by, w: bw, h: bh }, head } = cut;
    // Heads come out equally large, from a close-up as well as from a photo of the whole person.
    const fits = head ? (f.h * 0.6) / head.h : Math.min(f.w / bw, (f.h * 1.1) / bh);
    const middle = head ? head.x : bx + bw / 2;
    const x = between(g.view.x, -0.6, 0.6);
    // The foot of the cut-out must stay hidden. The panel is higher in the middle, so a narrow cut-out may end sooner.
    const hidden = (k: number) => {
      if (g.shape === "wide") return f.h;
      const { edge, mid } = layouts[g.shape];
      const half = sizes[g.shape][0] / 2;
      const reach = Math.min(half, Math.max(middle - bx, bx + bw - middle) * k + Math.abs(x) * f.w);
      return Math.min(f.h, mid + (edge - mid) * (reach / half) ** 2 + 10 - f.y);
    };
    let k = fits * zoom;
    for (let i = 0; i < 12; i++) k = Math.max(k, hidden(k) / bh);
    const y = between(g.view.y, Math.min(0.6, (hidden(k) - bh * k) / f.h), 0.6);
    return { img: cut.canvas, k, left: f.x + f.w / 2 + x * f.w - middle * k, top: f.y + y * f.h - by * k, x, y };
  }
  const img = g.photo?.full;
  if (!img) return null;
  const k = Math.max(f.w / img.width, f.h / img.height) * zoom;
  const [spareX, spareY] = [(img.width * k) / f.w - 1, (img.height * k) / f.h - 1];
  // At first the head is in the middle, near the top. Without a known head: on an upright photo it is usually above the middle.
  const cut = g.photo?.cutout;
  const [faceX, faceY] = cut
    ? [(cut.head?.x ?? cut.box.x + cut.box.w / 2) / img.width, (cut.box.y + (0.38 * f.h) / k) / img.height]
    : [0.5, img.height > img.width ? 0.3 : 0.5];
  const restX = between((0.5 - faceX) * (1 + spareX), -spareX / 2, spareX / 2);
  const rest = between((0.5 - faceY) * (1 + spareY), -spareY / 2, spareY / 2);
  const x = between(g.view.x, -spareX / 2 - restX, spareX / 2 - restX);
  const y = between(g.view.y, -spareY / 2 - rest, spareY / 2 - rest);
  return { img, k, left: f.x + f.w * (x + restX - spareX / 2), top: f.y + f.h * (y + rest - spareY / 2), x, y };
}

/** The view after the photo is pulled by dx, dy pixels of the picture. */
export function pulled(g: Pick<Greeting, "design" | "shape" | "photo" | "view">, dx: number, dy: number): View {
  const p = placed(g);
  if (!p) return g.view;
  const f = boxOf(g);
  return { zoom: g.view.zoom, x: p.x + dx / f.w, y: p.y + dy / f.h };
}

function drawPhoto(ctx: Ctx, g: Greeting) {
  const f = boxOf(g);
  const p = placed(g);
  if (!needsCutout(g.design)) {
    ctx.fillStyle = "#e9dcc0";
    ctx.fillRect(f.x, f.y, f.w, f.h);
  }
  if (p) {
    ctx.save();
    if (needsCutout(g.design)) {
      ctx.shadowColor = "rgba(5,43,45,.32)";
      ctx.shadowBlur = 30;
      ctx.shadowOffsetY = 10;
    } else {
      ctx.beginPath();
      ctx.rect(f.x, f.y, f.w, f.h);
      ctx.clip();
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(p.img, p.left, p.top, p.img.width * p.k, p.img.height * p.k);
    ctx.restore();
    return;
  }
  // The outline of a person, until there is a photo.
  const r = Math.min(f.w, f.h);
  const [x, y] = [f.x + f.w / 2, f.y + r * 0.27];
  ctx.fillStyle = "rgba(12,103,107,.28)";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.5, f.y + f.h);
  ctx.bezierCurveTo(x - r * 0.5, y + r * 0.3, x - r * 0.25, y + r * 0.3, x, y + r * 0.3);
  ctx.bezierCurveTo(x + r * 0.25, y + r * 0.3, x + r * 0.5, y + r * 0.3, x + r * 0.5, f.y + f.h);
  ctx.fill();
}

/* ---- Type. Telugu letters reach far above and below their line, so lines are placed by their real height. ---- */

interface Line { text: string; font: string; up: number; down: number; width: number }
interface Piece { lines: Line[]; h: number; lead: number; gap: number; paint: string; cut: boolean; rule?: true }
interface Style { size: number; min: number; weight?: number; family?: string; rows?: number; gap?: number; paint: string; lead?: number }

/** Handwritten Telugu letters for the wishes. */
const NIB = `"PVP NTR", "Noto Sans Telugu Variable", "Inter Variable", sans-serif`;
/** Telugu letters for the name and the post. */
const NAME = `"PVP Name", ${HEAD}`;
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
  if (paint === "gold") {
    const g = ctx.createLinearGradient(0, base - l.up, 0, base + l.down);
    g.addColorStop(0, "#fff3c0");
    g.addColorStop(0.45, "#fdc935");
    g.addColorStop(1, "#f0a01c");
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.45)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = g;
    ctx.fillText(l.text, x, base);
    ctx.restore();
    return;
  }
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

const RULE = 22;
const rule = (gap: number): Piece => ({ lines: [], h: RULE, lead: 0, gap, paint: GOLD, cut: false, rule: true });

function fade(ctx: Ctx, from: number, to: number, y: number) {
  const g = ctx.createLinearGradient(from, 0, to, 0);
  g.addColorStop(0, "rgba(253,190,22,0)");
  g.addColorStop(1, GOLD);
  ctx.fillStyle = g;
  ctx.fillRect(Math.min(from, to), y - 1.5, Math.abs(to - from), 3);
}

function drawRule(ctx: Ctx, x: number, y: number) {
  fade(ctx, x - 210, x - 32, y);
  fade(ctx, x + 210, x + 32, y);
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(x, y - 11);
  ctx.lineTo(x + 11, y);
  ctx.lineTo(x, y + 11);
  ctx.lineTo(x - 11, y);
  ctx.fill();
  for (const d of [-22, 22]) {
    ctx.beginPath();
    ctx.arc(x + d, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * The pieces under each other, centred in the box. They are made smaller together until they fit. Returns true if a text was cut.
 * `ceiling` gives how high a line of that width may reach, where the space above is not straight.
 */
function stack(ctx: Ctx, make: (k: number) => Piece[], box: Box, ceiling?: (width: number) => number) {
  const { x, w } = box;
  let pieces: Piece[];
  let top: number;
  let room: number;
  let words: number;
  let gaps: number;
  for (let k = 1; ; k -= 0.04) {
    pieces = make(k);
    top = box.y;
    let above = 0;
    if (ceiling) for (const l of pieces[0].lines) {
      top = Math.max(top, ceiling(l.width) - above);
      above += l.up + l.down + pieces[0].lead;
    }
    room = box.y + box.h - top;
    words = pieces.reduce((n, p) => n + p.h, 0);
    gaps = pieces.slice(1).reduce((n, p) => n + p.gap, 0) || 1;
    if (words + gaps * 0.75 <= room || k < 0.6) break;
  }
  const spread = between((room - words) / gaps, 0.5, 1.35);
  let y = top + Math.max(0, (room - words - gaps * spread) / 2);
  pieces.forEach((p, i) => {
    if (i) y += p.gap * spread;
    if (p.rule) {
      drawRule(ctx, x + w / 2, y + RULE / 2);
      y += RULE;
    }
    p.lines.forEach((l, at) => {
      if (at) y += p.lead;
      drawLine(ctx, l, x + (w - l.width) / 2, y + l.up, p.paint);
      y += l.up + l.down;
    });
  });
  return pieces.some((p) => p.cut);
}

/** The emblem and the party name with their middle at x, y. With `lines`, a gold line runs out on both sides. */
function party(ctx: Ctx, mark: HTMLImageElement, lang: Lang, x: number, y: number, ink: string, lines = 0) {
  const r = 38;
  const name = birthdayText[lang].party;
  const face = headFace(name);
  ctx.font = `${face.weight} ${lang === "te" ? 44 : 38}px ${face.family}`;
  const m = ctx.measureText(name);
  const half = (r * 2 + 18 + m.width) / 2;
  const left = x - half;
  if (lines) {
    fade(ctx, x - lines, left - 24, y);
    fade(ctx, x + lines, x + half + 24, y);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(left + r, y, r + 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(left + r, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(mark, left, y - r, r * 2, r * 2);
  ctx.restore();
  ctx.fillStyle = ink;
  ctx.fillText(name, left + r * 2 + 18, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}

interface Words { name: string; post: string; wish: string }

/** Name, post, a gold rule and the wishes. In wishes of three lines the middle one is the main line, large and in gold. */
function person(ctx: Ctx, words: Words, w: number, k: number, ink: { name: string; post: string }, nameWidth = w): Piece[] {
  const te = isTe(words.name);
  const lines = words.wish.split("\n").map((s) => s.trim()).filter(Boolean);
  const soft = (s: string, rows: number, gap: number) =>
    piece(ctx, s, w, { size: (isTe(s) ? 42 : 36) * k, min: 22, rows, weight: isTe(s) ? 400 : 500, family: isTe(s) ? NIB : SERIF, paint: "#fdf3d8", gap: gap * k, lead: 0.3 });
  const wishes = lines.length === 3
    ? [soft(lines[0], 2, 20), piece(ctx, lines[1], w, { ...headFace(lines[1]), size: (isTe(lines[1]) ? 66 : 56) * k, min: 28, paint: "gold", gap: 20 * k }), soft(lines[2], 2, 18)]
    : lines.length ? [soft(lines.join("\n"), 6, 24)] : [];
  // On one line if it can stay large, or else on two.
  const nameSize = (te ? 84 : 64) * k;
  const nameIn = (rows: number, min: number) => piece(ctx, words.name, nameWidth, { ...headFace(words.name), ...(te ? { family: NAME } : {}), size: nameSize, min, rows, paint: ink.name, gap: 34 * k, lead: 0.16 });
  const one = nameIn(1, Math.min(46, nameSize));
  return [
    one.cut ? nameIn(2, 28) : one,
    ...(words.post ? [piece(ctx, words.post, w, { size: (isTe(words.post) ? 40 : 34) * k, min: 22, rows: 2, ...(isTe(words.post) ? { weight: 400, family: NAME } : { weight: 600 }), paint: ink.post, gap: 24 * k })] : []),
    ...(wishes.length ? [rule(26 * k), ...wishes] : []),
  ];
}

const layouts = {
  // `edge` and `mid` are the height of the teal panel at the sides and in the middle; `foot` the same for the cream one.
  post: { heading: { x: 150, y: 48, w: 780, h: 356 }, size: 128, edge: 908, mid: 806, text: { x: 80, y: 852, w: 920, h: 366 }, foot: [1296, 1238], party: { curve: 1301, lines: 1284 } },
  story: { heading: { x: 130, y: 130, w: 820, h: 420 }, size: 150, edge: 1240, mid: 1125, text: { x: 80, y: 1180, w: 920, h: 460 }, foot: [1745, 1680], party: { curve: 1762, lines: 1722 } },
} as const;

/** The balloons, with the party name on a cream curve or between two gold lines. */
function balloons(ctx: Ctx, g: Greeting, { back, mark }: Assets, words: Words) {
  const [W, H] = sizes[g.shape];
  const wide = g.shape === "wide";
  const t = birthdayText[g.lang];
  const te = g.lang === "te";
  ctx.drawImage(back, 0, 0, W, H);
  const at = g.shape === "wide" ? { heading: { x: 180, y: 36, w: 420, h: 268 }, size: 84 } : layouts[g.shape];
  // Calm behind the heading, so that no confetti runs through the letters.
  const { x, y, w, h } = at.heading;
  ctx.save();
  ctx.filter = "blur(24px)";
  ctx.fillStyle = "#fdf0d6";
  ctx.fillRect(x + w * 0.12, y - 6, w * 0.76, h);
  ctx.restore();
  const cutHeading = stack(ctx, (k) => [
    piece(ctx, t.warm, w, { size: (te ? 0.35 : 0.29) * at.size * k, min: 20, weight: te ? 400 : 600, family: te ? HEAD : SERIF, paint: "#b3750a" }),
    ...t.heading.map((s) => piece(ctx, s, w, { ...headFace(s), size: at.size * (te ? 1 : 1.04) * k, min: 40, paint: c.teal800, gap: at.size * 0.24 * k })),
  ], at.heading);
  drawPhoto(ctx, g);

  const panel = (from: number, colour: string | CanvasGradient, edge: number, mid: number) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(from, edge);
    ctx.quadraticCurveTo((from + W) / 2, mid * 2 - edge, W, edge);
    ctx.lineTo(W, H);
    ctx.lineTo(from, H);
    ctx.fill();
  };
  const ink = { name: "#ffd45e", post: "#fff" };
  if (wide) {
    // The panel stands on the right, with its curve towards the leader.
    const side = (d: number) => {
      ctx.beginPath();
      ctx.moveTo(810 + d, 0);
      ctx.quadraticCurveTo(650 + d, H / 2, 810 + d, H);
      ctx.lineTo(W, H);
      ctx.lineTo(W, 0);
      ctx.closePath();
    };
    side(0);
    ctx.fillStyle = GOLD;
    ctx.fill();
    ctx.save();
    side(20);
    ctx.clip();
    const teal = ctx.createLinearGradient(0, 0, 0, H);
    teal.addColorStop(0, "#0c6e73");
    teal.addColorStop(1, "#042c30");
    ctx.fillStyle = teal;
    ctx.fillRect(0, 0, W, H);
    if (g.design === "curve") {
      panel(760, GOLD, 806, 752);
      panel(760, "#fffaf0", 814, 760);
    }
    ctx.restore();
    const cut = stack(ctx, (k) => person(ctx, words, 720, 1.12 * k, ink), { x: 820, y: 70, w: 720, h: 640 });
    if (g.design === "curve") party(ctx, mark, g.lang, 1190, 826, c.teal900);
    else party(ctx, mark, g.lang, 1180, 806, "#fff", 360);
    return cut || cutHeading;
  }
  const l = layouts[g.shape as "post" | "story"];
  const teal = ctx.createLinearGradient(0, l.mid, 0, H);
  teal.addColorStop(0, "#0c6e73");
  teal.addColorStop(1, "#042c30");
  panel(0, GOLD, l.edge, l.mid);
  panel(0, teal, l.edge + 22, l.mid + 22);
  if (g.design === "curve") {
    panel(0, GOLD, l.foot[0], l.foot[1]);
    panel(0, "#fffaf0", l.foot[0] + 9, l.foot[1] + 9);
  }
  // The panel is narrow at the top, where the name is: a longer name stands lower, clear of the gold edge.
  const ceiling = (width: number) => l.mid + 22 + (l.edge - l.mid) * (width / W) ** 2 + 34;
  const cut = stack(ctx, (k) => person(ctx, words, l.text.w, (g.shape === "story" ? 1.12 : 1) * k, ink, 580), l.text, ceiling);
  if (g.design === "curve") party(ctx, mark, g.lang, W / 2, l.party.curve, c.teal900);
  else party(ctx, mark, g.lang, W / 2, l.party.lines, "#fff", 480);
  return cut || cutHeading;
}

const frameText: Record<Shape, Box & { party: number }> = {
  post: { x: 70, y: 790, w: 940, h: 436, party: 1284 },
  story: { x: 70, y: 1120, w: 940, h: 530, party: 1730 },
  wide: { x: 860, y: 70, w: 690, h: 650, party: 806 },
};

/** The photo in a gold frame on a teal curtain. */
function goldFrame(ctx: Ctx, g: Greeting, { back, mark }: Assets, words: Words) {
  const [W, H] = sizes[g.shape];
  const at = frameText[g.shape];
  drawPhoto(ctx, g);
  ctx.drawImage(back, 0, 0, W, H);
  const dark = g.shape === "wide" ? ctx.createLinearGradient(660, 0, 900, 0) : ctx.createLinearGradient(0, at.y - 90, 0, at.y + 150);
  dark.addColorStop(0, "rgba(1,24,27,0)");
  dark.addColorStop(1, "rgba(1,24,27,.74)");
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, W, H);
  const heading = birthdayText[g.lang].heading.join(" ");
  const cut = stack(ctx, (k) => {
    const [first, ...rest] = person(ctx, words, at.w, (g.shape === "post" ? 0.96 : 1.08) * k, { name: "#fff", post: GOLD });
    return [piece(ctx, heading, at.w, { ...headFace(heading), size: 118 * Math.max(k, 0.8), min: 50, paint: "gold3d" }), { ...first, gap: 72 * k }, ...rest];
  }, at);
  party(ctx, mark, g.lang, at.x + at.w / 2, at.party, "#fff", at.w / 2);
  return cut;
}

export interface Assets { back: HTMLImageElement; mark: HTMLImageElement }

const telugu = (name: string, url: string) =>
  new FontFace(name, `url(${url})`, { unicodeRange: "U+0C00-0C7F, U+200C-200D" }).load().then((f) => document.fonts.add(f)).catch(() => {});
let letters: Promise<unknown> | null = null;
/** Loads what a design needs. Drawing itself is then instant, so the photo can be moved smoothly. */
export async function birthdayAssets(design: Design, shape: Shape): Promise<Assets> {
  letters ??= Promise.all([telugu("PVP NTR", nibUrl), telugu("PVP Name", nameUrl)]);
  const [back, mark] = await Promise.all([loadImage(`/birthday/${needsCutout(design) ? "balloons" : "frame"}-${shape}.webp`), loadImage("/brand/mark.png"), ensureFonts(), ensureHeadFont(), letters]);
  return { back, mark };
}

/** Draws the greeting. Returns true if some text was too long and ends in "…". */
export function drawBirthday(canvas: HTMLCanvasElement, g: Greeting, assets: Assets) {
  [canvas.width, canvas.height] = sizes[g.shape];
  const t = birthdayText[g.lang];
  const name = g.name.trim();
  return (g.design === "frame" ? goldFrame : balloons)(canvas.getContext("2d")!, g, assets, {
    name: name ? (g.lang === "te" ? respectful(name) : name) : t.name,
    post: g.post.trim() || (name ? "" : t.post),
    wish: g.wish,
  });
}
