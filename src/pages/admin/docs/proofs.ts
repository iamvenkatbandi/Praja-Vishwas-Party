import { factText, type Media } from "@/content/factcheck";
import { GOLD, brush, day, ensureHeadFont, paint, sign, text, type FactCard } from "./factBrush";
import { cardSizes, type CardShape } from "./factCard";
import { drawFrame, drawSound, frameOf, frames, rad, tape, type Box, type Showing } from "./evidence";
import { ensureFonts, loadImage, roundRect } from "./canvas";
import type { Lang } from "./letter-lang";

/*
 * Pictures that show the false item together with the proof against it: two halves for one proof, a pinned board for
 * several, and a page for each proof to follow in the same post.
 */

/** An original, ready to draw. */
export interface Item { media: Media; showing: Showing; source: CanvasImageSource | null }
/** A proof, with where it is from and what it shows. */
export interface Proof extends Item { from: string; shows: string }
export type ProofDesign = "halves" | "board" | "page";

const GREEN = "#17744a";
const words = {
  te: { proof: "ఆధారం", found: "ఆధారం ఏం చెబుతోంది" },
  en: { proof: "Proof", found: "What the proof shows" },
};

const ratio = (s: Showing) => (s.kind === "audio" ? 1.7 : s.w / s.h);

/** Draws an original in its frame, as large as fits the box and in its middle. Gives back where the frame is. */
function drawItem(ctx: CanvasRenderingContext2D, item: Item, box: Box, turn: number, caption = 0): Box {
  const kind = caption ? "print" : frameOf(item.media, item.showing.kind);
  const { round } = frames[kind];
  const edge = caption ? 14 : frames[kind].edge * 0.8;
  // On the board all prints have one size, and the original stands whole inside.
  const k = Math.min((box.w - edge * 2) / ratio(item.showing), box.h - edge * 2 - caption);
  const iw = k * ratio(item.showing);
  const w = caption ? box.w : iw + edge * 2;
  const h = caption ? box.h : k + edge * 2;
  const at = { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
  ctx.save();
  ctx.translate(at.x + w / 2, at.y + h / 2);
  ctx.rotate(rad(turn));
  ctx.translate(-w / 2, -h / 2);
  drawFrame(ctx, kind, w, h);
  ctx.save();
  if (caption) {
    roundRect(ctx, edge, edge, w - edge * 2, h - edge * 2 - caption, 0);
    ctx.fillStyle = "#0b2426";
    ctx.fill();
    ctx.clip();
  }
  const inside = { x: (w - iw) / 2, y: caption ? edge + (h - edge * 2 - caption - k) / 2 : edge, w: iw, h: k };
  roundRect(ctx, inside.x, inside.y, inside.w, inside.h, caption ? 0 : round);
  ctx.clip();
  if (item.showing.kind === "audio") drawSound(ctx, inside, item.showing, item.showing.seconds * 0.35);
  else if (item.source) ctx.drawImage(item.source, inside.x, inside.y, inside.w, inside.h);
  ctx.restore();
  if (kind === "paper") {
    tape(ctx, 24, 10, -38);
    tape(ctx, w - 24, 10, 38);
  }
  ctx.restore();
  return at;
}

/** Red thread from one pin to another, hanging a little. */
function thread(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(0,0,0,.55)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 8;
  const line = (color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 26, x1, y1);
    ctx.stroke();
  };
  line("#a3160f", 6);
  ctx.shadowColor = "transparent";
  line("#e2473c", 2.4);
  ctx.restore();
}

/** Draws the false item with its proofs. `page` is which proof a proof page shows. */
export async function proofPicture(f: FactCard, lang: Lang, shape: Exclude<CardShape, "story">, design: ProofDesign, fake: Item, proofs: Proof[], page = 0) {
  await Promise.all([ensureFonts(), ensureHeadFont()]);
  const desk = { halves: "split", board: "cork", page: "teal" }[design];
  const [mark, back, red, green] = await Promise.all(["/brand/mark.png", `/factcheck/desk-${desk}-${shape}.webp`, "/factcheck/pinred.webp", "/factcheck/pingreen.webp"].map(loadImage));
  const { w: W, h: H } = cardSizes[shape];
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d")!;
  const b = brush(ctx, f, lang, mark);
  const t = factText[lang];
  const x = words[lang];
  const te = lang === "te";
  const post = shape === "post";
  const M = post ? 56 : 64;
  ctx.drawImage(back, 0, 0, W, H);
  const fade = (x0: number, y0: number, x1: number, y1: number, stops: [number, number][]) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [at, alpha] of stops) g.addColorStop(at, `rgba(3,32,34,${alpha})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  const header = () => {
    fade(0, 0, 0, H, [[0, 0.94], [post ? 0.095 : 0.15, 0.82], [post ? 0.17 : 0.27, 0]]);
    b.emblem(M, 84, 46);
    b.big(t.card.result, M + 112, 92, 62, "#fff", 500);
    text(ctx, `PRAJA VISHWAS  ·  ${t.card.wing}`, M + 112, 132, 22, "rgba(255,255,255,.85)", { weight: 600, max: 520 });
    text(ctx, f.refNo, W - M, 80, 24, GOLD, { weight: 700, align: "right" });
    text(ctx, day(f.date, lang), W - M, 114, 21, "rgba(255,255,255,.85)", { weight: 500, align: "right" });
  };
  const pin = (img: HTMLImageElement, px: number, py: number) => ctx.drawImage(img, px - 60, py - 60, 120, 120);
  const claim = (bx: number, by: number, w: number, h: number, size: number, ink = "#fff", label = GOLD) => {
    text(ctx, t.claim, bx, by + 24, 27, label, { weight: 700, max: w });
    return paint(ctx, b.fitted(ctx, `“${f.claim}”`, w, h - 40, { size, min: 22, weight: 600, lh: te ? 1.46 : 1.3 }), bx, by + 40, ink);
  };
  const truth = (bx: number, by: number, w: number, h: number, size: number) => {
    b.truthLabel(bx, by + 28, w);
    paint(ctx, b.fitted(ctx, f.truth, w, h - 72, { size, min: 24, weight: 700, lh: te ? 1.44 : 1.26 }), bx, by + 70, "#fff");
  };
  /** What a proof shows, and under it where it is from. */
  const found = (p: Proof, bx: number, by: number, w: number, h: number, size: number) => {
    text(ctx, x.found, bx, by + 24, 27, GOLD, { weight: 700, max: w });
    const end = paint(ctx, b.fitted(ctx, p.shows, w, h - 100, { size, min: 23, weight: 600, lh: te ? 1.46 : 1.3 }), bx, by + 40, "#fff");
    paint(ctx, b.fitted(ctx, `${t.card.source}: ${p.from}`, w, 66, { size: 23, min: 20, weight: 500, lh: 1.4 }), bx, end + 10, "rgba(255,255,255,.82)");
  };
  const greenTab = (s: string, bx: number, by: number) => b.tab(s, bx, by, GREEN, "#fff");

  if (design === "halves") {
    const p = proofs[0];
    header();
    if (post) {
      const a = drawItem(ctx, fake, { x: M, y: 192, w: 570, h: 372 }, -1.6);
      b.tab(t.media[fake.media], a.x + 14, a.y - 26);
      b.plate(a.x + a.w / 2, a.y + a.h + 6, 520, { scale: 0.74 });
      const cx = Math.max(a.x + a.w, M + 300) + 40;
      claim(cx, 208, W - M - cx, 350, 42, "#fff", "#ffd873");
      fade(0, 0, 0, H, [[0, 0], [0.76, 0], [0.88, 0.8], [1, 0.95]]);
      const d = drawItem(ctx, p, { x: W - M - 570, y: 690, w: 570, h: 380 }, 1.4);
      greenTab(`${x.proof}  ·  ${t.media[p.media]}`, d.x + 14, d.y - 28);
      found(p, M, 696, d.x - M - 36, 390, 36);
      truth(M, 1108, W - M * 2, 200, 48);
    } else {
      const a = drawItem(ctx, fake, { x: M, y: 206, w: 660, h: 400 }, -1.4);
      b.tab(t.media[fake.media], a.x + 14, a.y - 28);
      b.plate(a.x + a.w / 2, a.y + a.h + 18, 600, { scale: 0.8 });
      claim(M, 700, 670, 160, 38, "#fff", "#ffd873");
      const d = drawItem(ctx, p, { x: 846, y: 206, w: 690, h: 400 }, 1.2);
      greenTab(`${x.proof}  ·  ${t.media[p.media]}`, d.x + 14, d.y - 28);
      text(ctx, `${t.card.source}: ${p.from}`, 846, 652, 23, "rgba(255,255,255,.88)", { weight: 500, max: 690 });
      truth(846, 684, 690, 180, 42);
    }
    // An arrow on the tear, from the false item to the proof.
    const [ax, ay] = post ? [W - 150, 622] : [788, 410];
    sign(ctx, "tick", ax, ay, 44, "#1f9d62", "#fff");
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(ax, ay, 47, 0, Math.PI * 2);
    ctx.stroke();
  } else if (design === "board") {
    const list = proofs.slice(0, 4);
    fade(0, 0, 0, H, [[0, 0.15], [1, 0.25]]);
    header();
    const a = drawItem(ctx, fake, post ? { x: M, y: 196, w: 610, h: 380 } : { x: M, y: 200, w: 600, h: 370 }, -1.8);
    b.tab(t.media[fake.media], a.x + 14, a.y - 26);
    const from = { x: a.x + a.w - 26, y: a.y + a.h - 16 };
    // The claim on a yellow note.
    if (post) {
      const nx = a.x + a.w + 42;
      const nw = W - M - nx + 12;
      ctx.save();
      ctx.translate(nx + nw / 2, 366);
      ctx.rotate(rad(2.2));
      ctx.shadowColor = "rgba(0,0,0,.45)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 12;
      const g = ctx.createLinearGradient(0, -160, 0, 160);
      g.addColorStop(0, "#ffe38a");
      g.addColorStop(1, "#f7cb52");
      ctx.fillStyle = g;
      ctx.fillRect(-nw / 2, -160, nw, 320);
      ctx.shadowColor = "transparent";
      ctx.translate(-nw / 2, -160);
      claim(22, 30, nw - 40, 280, 36, "#1c2a2a", "#7a1d14");
      ctx.restore();
      pin(red, nx + nw / 2, 214);
    }
    // The proofs, all prints of one size.
    const n = list.length;
    const gap = 26;
    const cells: Box[] = post
      ? list.map((_, i) => {
          const w = (W - M * 2 - gap * (n - 1)) / n;
          return { x: M + i * (w + gap), y: 684, w, h: n > 3 ? 280 : 310 };
        })
      : list.map((_, i) => {
          const cw = 398;
          const row = n < 3 ? 0 : Math.floor(i / 2);
          const alone = n === 3 && i === 2;
          return { x: 726 + (alone ? (cw + gap) / 2 : (i % 2) * (cw + gap)), y: n < 3 ? 260 : 196 + row * 338, w: cw, h: n < 3 ? 420 : 306 };
        });
    const turns = [-1.6, 1.2, -0.8, 1.7];
    cells.forEach((cell, i) => {
      const p = list[i];
      drawItem(ctx, p, cell, turns[i], 78);
      ctx.save();
      ctx.translate(cell.x + cell.w / 2, cell.y + cell.h / 2);
      ctx.rotate(rad(turns[i]));
      ctx.translate(-cell.w / 2, -cell.h / 2);
      const cap = b.fitted(ctx, p.from, cell.w - 82, 72, { size: 25, min: 17, weight: 600, lh: te ? 1.36 : 1.25 });
      paint(ctx, cap, 68, cell.h - 84 + (76 - cap.h) / 2, "#16302f");
      ctx.fillStyle = GREEN;
      ctx.beginPath();
      ctx.arc(38, cell.h - 46, 22, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, String(i + 1), 38, cell.h - 36, 27, "#fff", { weight: 800, align: "center" });
      ctx.restore();
    });
    const pins = cells.map((cell) => ({ x: cell.x + cell.w / 2, y: cell.y + 6 }));
    // On the wide board each row hangs on its own thread, so that no thread runs across a proof.
    const starts = post ? [from] : [{ x: from.x, y: a.y + 16 }, ...(n > 2 ? [from] : [])];
    pins.forEach((to, i) => {
      const start = post ? from : i % 2 ? pins[i - 1] : starts[i / 2];
      thread(ctx, start.x, start.y, to.x, to.y);
    });
    pins.forEach((to) => pin(green, to.x, to.y));
    starts.forEach((at) => pin(red, at.x, at.y));
    b.plate(a.x + a.w / 2 - 50, a.y + a.h + 8, 470, { scale: 0.72 });
    // The truth on a dark strip along the board.
    const box = post ? { x: 0, y: 1030, w: W, h: H - 1030 } : { x: 0, y: 650, w: 700, h: H - 650 };
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.6)";
    ctx.shadowBlur = 40;
    ctx.fillStyle = "rgba(3,38,40,.96)";
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.restore();
    ctx.fillStyle = GOLD;
    ctx.fillRect(box.x, box.y, box.w, 6);
    truth(M, box.y + 36, box.w - M * (post ? 2 : 1.6), box.h - 66, post ? 54 : 38);
  } else {
    const p = proofs[page];
    const box = post ? { x: M, y: 206, w: W - M * 2, h: 560 } : { x: M, y: 206, w: 860, h: 560 };
    const d = drawItem(ctx, p, box, ratio(p.showing) < 0.8 ? 0 : -0.8);
    fade(0, 0, post ? 0 : W, post ? H : 0, post ? [[0, 0], [0.58, 0], [0.7, 0.9], [1, 0.97]] : [[0, 0], [0.56, 0], [0.64, 0.92], [1, 0.97]]);
    header();
    // The frame again over the shade, so that only the desk is darkened.
    drawItem(ctx, p, box, ratio(p.showing) < 0.8 ? 0 : -0.8);
    b.tab(t.media[p.media], d.x + 18, d.y - 28);
    b.plate(d.x + d.w / 2, d.y + d.h + 22, 640, { word: proofs.length > 1 ? `${x.proof} ${page + 1}/${proofs.length}` : x.proof, color: GREEN, sign: "tick", scale: 0.84 });
    const side = post ? { x: M, w: W - M * 2 } : { x: M + 860 + 60, w: W - M * 2 - 920 };
    found(p, side.x, post ? 902 : 196, side.w, post ? 226 : 370, post ? 46 : 40);
    // A small reminder of what the proof answers.
    const y = post ? 1140 : 610;
    ctx.fillStyle = "rgba(255,255,255,.1)";
    roundRect(ctx, side.x, y, side.w, post ? 166 : 230, 18);
    ctx.fill();
    const s = drawItem(ctx, fake, { x: side.x + 14, y: y + 14, w: post ? 230 : 190, h: post ? 138 : 150 }, 0);
    const cx = side.x + (post ? 230 : 190) + 40;
    claim(cx, y + 14, side.x + side.w - cx - 18, post ? 140 : 200, 32);
    b.plate(s.x + s.w / 2, s.y + s.h - 6, 240, { scale: 0.34 });
  }
  return { canvas, cut: b.state.cut };
}
