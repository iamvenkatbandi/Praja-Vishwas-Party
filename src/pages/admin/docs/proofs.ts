import { factText, type ProofKind } from "@/content/factcheck";
import { GOLD, brush, draftMark, ensureHeadFont, paint, sign, text, type FactCard } from "./factBrush";
import { cardSizes, type CardShape } from "./factCard";
import { drawFrame, drawSound, frameOf, frames, rad, tape, type Box, type Moment, type Showing } from "./evidence";
import { ensureFonts, loadImage, roundRect } from "./canvas";
import type { Lang } from "./letter-lang";

/*
 * Pictures that show the false item together with the proof against it: two halves for one proof, a pinned board for
 * several, and a page for each proof to follow in the same post.
 */

/** An original in a picture. */
export interface Item { media: ProofKind; showing: Showing }
/** A proof, with where it is from and what it shows. */
export interface Proof extends Item { from: string; shows: string }
/** halves = the false item and one proof; board = with up to four; page = one proof in large, for a set of pictures. */
export type ProofDesign = "halves" | "board" | "page";
/** The most proofs that the pictures can show. */
export const MOST = 4;

const GREEN = "#17744a";
const ratio = (s: Showing) => (s.kind === "audio" ? 1.7 : s.w / s.h);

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

/**
 * Gets the picture of the false item and its proofs ready. `paint` can then be called for every frame of a video with what
 * each original shows at that moment, the false item first. `total` is how many proofs there are, for the page of one.
 */
export async function proofPicture(f: FactCard, lang: Lang, shape: CardShape, design: ProofDesign, fake: Item, proofs: Proof[], o: { page?: number; total?: number; draft?: boolean } = {}) {
  await Promise.all([ensureFonts(), ensureHeadFont()]);
  const desk = { halves: "split", board: "cork", page: "teal" }[design];
  const [mark, back, red, green] = await Promise.all(["/brand/mark.png", `/factcheck/desk-${desk}-${shape}.webp`, "/factcheck/pinred.webp", "/factcheck/pingreen.webp"].map(loadImage));
  const { w: W, h: H } = cardSizes[shape];
  const layer = () => {
    const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
    return { canvas, ctx: canvas.getContext("2d")! };
  };
  // Desk, shades and empty frames lie under the originals; tabs, plates, pins and words lie over them.
  const under = layer();
  const over = layer();
  const { ctx } = over;
  const b = brush(ctx, f, lang, mark);
  const t = factText[lang];
  const te = lang === "te";
  const wide = shape === "wide";
  const M = wide ? 64 : 56;
  // A status is the upright post drawn out in height, clear of the buttons that WhatsApp and Instagram put on it.
  const k = shape === "story" ? 1.178 : 1;
  const Y = (y: number) => (shape === "story" ? 206 + (y - 84) * k : y);
  // Brings the tear of the taller desk to the middle between the two halves.
  if (design === "halves" && shape === "story") under.ctx.drawImage(back, -27, -94, W * 1.05, H * 1.05);
  else under.ctx.drawImage(back, 0, 0, W, H);

  const fade = (x0: number, y0: number, x1: number, y1: number, stops: [number, number][]) => {
    const g = under.ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [at, alpha] of stops) g.addColorStop(at, `rgba(3,32,34,${alpha})`);
    under.ctx.fillStyle = g;
    under.ctx.fillRect(0, 0, W, H);
  };
  /** A shade by height, given as heights on the upright post. */
  const shade = (stops: [number, number][]) => fade(0, 0, 0, H, stops.map(([y, alpha]) => [Math.min(1, Y(y) / H), alpha]));
  if (wide) fade(0, 0, 0, H, [[0, 0.94], [0.15, 0.82], [0.27, 0]]);
  else fade(0, 0, 0, H, [[0, 0.94], [Y(128) / H, 0.82], [Y(230) / H, 0]]);
  b.header(M, Y(84), W - M);

  interface Slot { showing: Showing; middle: { x: number; y: number }; turn: number; box: Box; round: number }
  const slots: Slot[] = [];
  /** Puts an original in its frame, as large as fits the box and in its middle. Gives back where the frame is. */
  const place = (item: Item, box: Box, turn: number, caption = 0): Box => {
    const kind = caption ? "print" : frameOf(item.media, item.showing.kind);
    const edge = caption ? 14 : frames[kind].edge * 0.8;
    // On the board all prints have one size, and the original stands whole inside.
    const ih = Math.min((box.w - edge * 2) / ratio(item.showing), box.h - edge * 2 - caption);
    const iw = ih * ratio(item.showing);
    const w = caption ? box.w : iw + edge * 2;
    const h = caption ? box.h : ih + edge * 2;
    const at = { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
    const middle = { x: at.x + w / 2, y: at.y + h / 2 };
    const g = under.ctx;
    g.save();
    g.translate(middle.x, middle.y);
    g.rotate(rad(turn));
    g.translate(-w / 2, -h / 2);
    drawFrame(g, kind, w, h);
    if (caption) {
      g.fillStyle = "#0b2426";
      g.fillRect(edge, edge, w - edge * 2, h - edge * 2 - caption);
    }
    g.restore();
    const top = caption ? edge + (h - edge * 2 - caption - ih) / 2 : edge;
    slots.push({ showing: item.showing, middle, turn, box: { x: -iw / 2, y: top - h / 2, w: iw, h: ih }, round: caption ? 0 : frames[kind].round });
    if (kind === "paper") {
      ctx.save();
      ctx.translate(middle.x, middle.y);
      ctx.rotate(rad(turn));
      tape(ctx, 24 - w / 2, 10 - h / 2, -38);
      tape(ctx, w / 2 - 24, 10 - h / 2, 38);
      ctx.restore();
    }
    return at;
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
    // Until it is written, the name of the source takes the place.
    text(ctx, p.shows ? t.card.found : t.card.source, bx, by + 24, 27, GOLD, { weight: 700, max: w });
    const end = paint(ctx, b.fitted(ctx, p.shows || p.from, w, h - 100, { size, min: 23, weight: 600, lh: te ? 1.46 : 1.3 }), bx, by + 40, "#fff");
    if (p.shows && p.from) paint(ctx, b.fitted(ctx, `${t.card.source}: ${p.from}`, w, 66, { size: 23, min: 20, weight: 500, lh: 1.4 }), bx, end + 10, "rgba(255,255,255,.82)");
  };
  const greenTab = (s: string, bx: number, by: number) => b.tab(s, bx, by, GREEN, "#fff");

  if (design === "halves") {
    const p = proofs[0];
    if (wide) {
      const a = place(fake, { x: M, y: 206, w: 660, h: 400 }, -1.4);
      b.tab(t.media[fake.media], a.x + 14, a.y - 28);
      b.plate(a.x + a.w / 2, a.y + a.h + 18, 600, { scale: 0.8 });
      claim(M, 700, 670, 160, 38, "#fff", "#ffd873");
      const d = place(p, { x: 846, y: 206, w: 690, h: 400 }, 1.2);
      greenTab(`${t.card.proof}  ·  ${t.media[p.media]}`, d.x + 14, d.y - 28);
      if (p.from) text(ctx, `${t.card.source}: ${p.from}`, 846, 652, 23, "rgba(255,255,255,.88)", { weight: 500, max: 690 });
      truth(846, 684, 690, 180, 42);
    } else {
      const a = place(fake, { x: M, y: Y(192), w: 570, h: 372 * k }, -1.6);
      b.tab(t.media[fake.media], a.x + 14, a.y - 26);
      b.plate(a.x + a.w / 2, a.y + a.h + 6, 520, { scale: 0.74 });
      const cx = Math.max(a.x + a.w, M + 300) + 40;
      claim(cx, Y(208), W - M - cx, 350 * k, 42, "#fff", "#ffd873");
      shade([[1026, 0], [1188, 0.8], [1350, 0.95]]);
      const d = place(p, { x: W - M - 570, y: Y(690), w: 570, h: 380 * k }, 1.4);
      greenTab(`${t.card.proof}  ·  ${t.media[p.media]}`, d.x + 14, d.y - 28);
      found(p, M, Y(696), d.x - M - 36, 390 * k, 36);
      truth(M, Y(1104), W - M * 2, 224 * k, 48);
    }
    // A tick on the tear, between the false item and the proof, clear of the tab on a narrow proof.
    const narrow = slots[1].box.w < 400;
    const [ax, ay] = wide ? [788, 410] : [narrow ? W - 70 : W - 150, Y(622)];
    sign(ctx, "tick", ax, ay, 44, "#1f9d62", "#fff");
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(ax, ay, 47, 0, Math.PI * 2);
    ctx.stroke();
  } else if (design === "board") {
    const list = proofs.slice(0, MOST);
    under.ctx.fillStyle = "rgba(3,32,34,.2)";
    under.ctx.fillRect(0, 0, W, H);
    const a = place(fake, wide ? { x: M, y: 200, w: 600, h: 370 } : { x: M, y: Y(196), w: 610, h: 380 * k }, -1.8);
    b.tab(t.media[fake.media], a.x + 14, a.y - 26);
    const from = { x: a.x + a.w - 26, y: a.y + a.h - 16 };
    // The claim on a yellow note.
    if (!wide) {
      const nx = a.x + a.w + 42;
      const nw = W - M - nx + 12;
      ctx.save();
      ctx.translate(nx + nw / 2, Y(366));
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
      pin(red, nx + nw / 2, Y(366) - 152);
    }
    // The proofs, all prints of one size.
    const n = list.length;
    const gap = 26;
    const cells: Box[] = list.map((_, i) => {
      if (!wide) {
        const w = (W - M * 2 - gap * (n - 1)) / n;
        return { x: M + i * (w + gap), y: Y(684), w, h: (n > 3 ? 280 : 310) * k };
      }
      const w = 398;
      const alone = n === 3 && i === 2;
      return { x: 726 + (alone ? (w + gap) / 2 : (i % 2) * (w + gap)), y: n < 3 ? 260 : 196 + Math.floor(i / 2) * 338, w, h: n < 3 ? 420 : 306 };
    });
    const turns = [-1.6, 1.2, -0.8, 1.7];
    cells.forEach((cell, i) => {
      const p = list[i];
      place(p, cell, turns[i], 78);
      ctx.save();
      ctx.translate(cell.x + cell.w / 2, cell.y + cell.h / 2);
      ctx.rotate(rad(turns[i]));
      ctx.translate(-cell.w / 2, -cell.h / 2);
      const cap = b.fitted(ctx, p.from || t.media[p.media], cell.w - 82, 72, { size: 25, min: 17, weight: 600, lh: te ? 1.36 : 1.25 });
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
    const starts = wide ? [{ x: from.x, y: a.y + 16 }, ...(n > 2 ? [from] : [])] : [from];
    pins.forEach((to, i) => {
      const start = !wide ? from : i % 2 ? pins[i - 1] : starts[i / 2];
      thread(ctx, start.x, start.y, to.x, to.y);
    });
    pins.forEach((to) => pin(green, to.x, to.y));
    starts.forEach((at) => pin(red, at.x, at.y));
    b.plate(a.x + a.w / 2 - 50, a.y + a.h + 8, 470, { scale: 0.72 });
    // The truth on a dark strip along the board.
    const box = wide ? { x: 0, y: 650, w: 700, h: H - 650 } : { x: 0, y: Y(1030), w: W, h: H - Y(1030) };
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.6)";
    ctx.shadowBlur = 40;
    ctx.fillStyle = "rgba(3,38,40,.96)";
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.restore();
    ctx.fillStyle = GOLD;
    ctx.fillRect(box.x, box.y, box.w, 6);
    truth(M, box.y + 36, box.w - M * (wide ? 1.6 : 2), wide ? box.h - 66 : 254 * k, wide ? 38 : 54);
  } else {
    const p = proofs[0];
    const total = o.total ?? 1;
    if (wide) fade(W, 0, 0, 0, [[0, 0.97], [0.36, 0.92], [0.44, 0]]);
    else shade([[783, 0], [945, 0.9], [1350, 0.97]]);
    const side = wide ? { x: M + 920, w: W - M * 2 - 920 } : { x: M, w: W - M * 2 };
    // A small reminder of what the proof answers.
    const y = wide ? 610 : Y(1140);
    const small = wide ? { w: 190, h: 150 } : { w: 230, h: 138 };
    under.ctx.fillStyle = "rgba(255,255,255,.1)";
    roundRect(under.ctx, side.x, y, side.w, wide ? 230 : 166, 18);
    under.ctx.fill();
    const s = place(fake, { x: side.x + 14, y: y + 14, ...small }, 0);
    const cx = side.x + small.w + 40;
    claim(cx, y + 14, side.x + side.w - cx - 18, wide ? 200 : 140, 32);
    b.plate(s.x + s.w / 2, s.y + s.h - 6, small.w - 6, { scale: 0.34 });

    const d = place(p, wide ? { x: M, y: 206, w: 860, h: 560 } : { x: M, y: Y(206), w: W - M * 2, h: 560 * k }, ratio(p.showing) < 0.8 ? 0 : -0.8);
    b.tab(t.media[p.media], d.x + 18, d.y - 28);
    b.plate(d.x + d.w / 2, d.y + d.h + 22, 640, { word: total > 1 ? `${t.card.proof} ${(o.page ?? 0) + 1}/${total}` : t.card.proof, color: GREEN, sign: "tick", scale: 0.84 });
    found(p, side.x, wide ? 196 : Y(902), side.w, wide ? 370 : 226 * k, wide ? 40 : 46);
  }
  if (o.draft) draftMark(over.canvas);

  const out = layer();
  return {
    canvas: out.canvas,
    cut: b.state.cut,
    /** `playing` is which original has the sound now; it gets a gold rim. */
    paint(moments: Moment[], playing = -1) {
      const g = out.ctx;
      g.drawImage(under.canvas, 0, 0);
      slots.forEach((s, i) => {
        const { source, time } = moments[i];
        g.save();
        g.translate(s.middle.x, s.middle.y);
        g.rotate(rad(s.turn));
        g.save();
        roundRect(g, s.box.x, s.box.y, s.box.w, s.box.h, s.round);
        g.clip();
        if (s.showing.kind === "audio") drawSound(g, s.box, s.showing, time);
        else if (source) g.drawImage(source, s.box.x, s.box.y, s.box.w, s.box.h);
        g.restore();
        if (i === playing) {
          g.strokeStyle = GOLD;
          g.lineWidth = 8;
          roundRect(g, s.box.x - 4, s.box.y - 4, s.box.w + 8, s.box.h + 8, s.round + 4);
          g.stroke();
        }
        g.restore();
      });
      g.drawImage(over.canvas, 0, 0);
      return out.canvas;
    },
  };
}
