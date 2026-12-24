import teluguUrl from "@fontsource/ramabhadra/files/ramabhadra-telugu-400-normal.woff2?url";
import { factText, verdictColors, type Media, type ReleaseKind, type Verdict } from "@/content/factcheck";
import { SERIF, colors as c, ensureFonts, fit, loadImage, roundRect, wrap } from "./canvas";
import type { Lang } from "./letter-lang";

/*
 * Ready-to-share pictures for the Fact Check Wing: a checked claim, an answer to false news, and plain information.
 * Each comes upright (Instagram, WhatsApp) and wide (X, Facebook, YouTube). Everything is drawn on a canvas,
 * so the preview and the download are the same picture.
 */

export type CardShape = "post" | "wide";
export const cardSizes: Record<CardShape, { w: number; h: number }> = { post: { w: 1080, h: 1350 }, wide: { w: 1600, h: 900 } };

export interface FactCard {
  kind: ReleaseKind;
  media: Media;
  verdict: Verdict;
  refNo: string;
  date: string; // YYYY-MM-DD
  title: string;
  claim: string;
  truth: string;
  points: string[];
  seenOn: string;
  sources: string[];
  /** A picture of the claim (screenshot), from the computer of the person making the card. Never sent anywhere. */
  picture?: HTMLImageElement | null;
}

const LINE = "#cfc7b2";
const GOLD = "#fdbe16";
const HEAD = `"PVP Ramabhadra", "Noto Sans Telugu Variable", "Inter Variable", sans-serif`;
const BODY = `"Inter Variable", "Noto Sans Telugu Variable", sans-serif`;

let headFont: Promise<unknown> | null = null;
/** The heading font of the party's posts. Its అ looks odd, so that one letter is left to Noto Sans Telugu. */
function ensureHeadFont() {
  return (headFont ??= new FontFace("PVP Ramabhadra", `url(${teluguUrl})`, { unicodeRange: "U+0C00-0C04, U+0C06-0C7F, U+200C-200D" })
    .load()
    .then((f) => document.fonts.add(f))
    .catch(() => {}));
}

/**
 * Where the writing goes on the object in each background picture (public/factcheck, made in Blender): size, distance from the
 * centre, turn in degrees, how far the name tab stands above it, and the edge left around the user's own picture.
 */
const objects: Record<Media, { w: number; h: number; dx: number; dy: number; turn: number; tab: number; edge: number; round: number; paper?: boolean }> = {
  news: { w: 940, h: 590, dx: 0, dy: 0, turn: 1.6, tab: 34, edge: 26, round: 0, paper: true },
  message: { w: 880, h: 550, dx: 0, dy: 0, turn: 1.5, tab: 50, edge: 0, round: 42 },
  video: { w: 900, h: 540, dx: 0, dy: 0, turn: -1.5, tab: 52, edge: 0, round: 20 },
  audio: { w: 840, h: 420, dx: -20, dy: 65, turn: 2, tab: 78, edge: 0, round: 36 },
  press: { w: 900, h: 450, dx: 0, dy: 75, turn: -1.5, tab: 0, edge: 22, round: 0, paper: true },
  photo: { w: 880, h: 580, dx: -10, dy: 5, turn: 2.2, tab: 30, edge: 34, round: 0 },
};

/** A colour made lighter (above 1) or darker (below 1). */
const shade = (hex: string, k: number) => `rgb(${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).join(",")})`;

type Ctx = CanvasRenderingContext2D;
interface Block { lines: string[]; font: string; size: number; lh: number; h: number; cut: boolean }

/** The largest size at which the text fits the box. If it does not fit even at the smallest, the rest is cut and `cut` is set. */
function block(ctx: Ctx, text: string, w: number, maxH: number, o: { size: number; min: number; weight?: number; family?: string; lh?: number; even?: boolean }): Block {
  const { weight = 600, family = BODY, lh: ratio = 1.5 } = o;
  for (let size = o.size; ; size -= 2) {
    const font = `${weight} ${size}px ${family}`;
    ctx.font = font;
    let lines = wrap(ctx, text.trim(), w);
    const lh = Math.round(size * ratio);
    // A long word is made smaller, not broken in the middle.
    const wordsFit = text.split(/\s+/).every((x) => ctx.measureText(x).width <= w);
    if ((wordsFit && lines.length * lh <= maxH) || size - 2 < o.min) {
      const room = Math.max(1, Math.floor(maxH / lh));
      const cut = lines.length > room;
      if (o.even && !cut && lines.length > 1) {
        // Centred lines of about the same length, so that no word is left alone on the last line.
        for (let nw = w - 20; nw > w * 0.5; nw -= 20) {
          const next = wrap(ctx, text.trim(), nw);
          if (next.length > lines.length) break;
          lines = next;
        }
      }
      const shown = cut ? lines.slice(0, room) : lines;
      if (cut) shown[room - 1] = fit(ctx, `${shown[room - 1]}…`, w);
      return { lines: shown, font, size, lh, h: shown.length * lh, cut };
    }
  }
}

function paint(ctx: Ctx, b: Block, x: number, y: number, color: string, o: { center?: number } = {}) {
  ctx.font = b.font;
  b.lines.forEach((t, i) => {
    const w = ctx.measureText(t).width;
    const lx = o.center ? x + (o.center - w) / 2 : x;
    const base = y + i * b.lh + b.lh * 0.5 + b.size * 0.34;
    ctx.fillStyle = color;
    ctx.fillText(t, lx, base);
  });
  return y + b.h;
}

function text(ctx: Ctx, t: string, x: number, y: number, size: number, color: string, o: { weight?: number; family?: string; align?: CanvasTextAlign; spacing?: number; max?: number } = {}) {
  ctx.font = `${o.weight ?? 600} ${size}px ${o.family ?? BODY}`;
  // Telugu letters must never be spaced out.
  ctx.letterSpacing = o.spacing && !/[\u0C00-\u0C7F]/.test(t) ? `${o.spacing}px` : "0px";
  ctx.fillStyle = color;
  ctx.textAlign = o.align ?? "left";
  const shown = o.max ? fit(ctx, t, o.max) : t;
  ctx.fillText(shown, x, y);
  const w = ctx.measureText(shown).width;
  ctx.textAlign = "left";
  ctx.letterSpacing = "0px";
  return w;
}

function sign(ctx: Ctx, kind: "cross" | "tick" | "bang" | "half", x: number, y: number, r: number, disc: string, ink: string) {
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = r * 0.24;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (kind === "cross") {
    const d = r * 0.38;
    ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d);
    ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d);
    ctx.stroke();
  } else if (kind === "tick") {
    ctx.moveTo(x - r * 0.42, y + r * 0.04); ctx.lineTo(x - r * 0.1, y + r * 0.36); ctx.lineTo(x + r * 0.45, y - r * 0.32);
    ctx.stroke();
  } else if (kind === "bang") {
    ctx.moveTo(x, y - r * 0.48); ctx.lineTo(x, y + r * 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y + r * 0.46, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.arc(x, y, r * 0.52, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    ctx.beginPath();
    ctx.lineWidth = r * 0.12;
    ctx.arc(x, y, r * 0.52, 0, Math.PI * 2);
    ctx.stroke();
  }
}
const signOf: Record<Verdict, "cross" | "tick" | "bang" | "half"> = { false: "cross", altered: "cross", misleading: "bang", partly: "half", unproven: "bang", true: "tick" };

const months = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  te: ["జనవరి", "ఫిబ్రవరి", "మార్చి", "ఏప్రిల్", "మే", "జూన్", "జులై", "ఆగస్టు", "సెప్టెంబర్", "అక్టోబర్", "నవంబర్", "డిసెంబర్"],
};
function day(iso: string, lang: Lang) {
  const [y, m, d] = iso.split("-").map(Number);
  return y && m && d ? `${d} ${months[lang][m - 1]} ${y}` : "";
}

/** Draws one card. `cut` is true when some text was too long and had to be shortened. A draft gets a mark across it. */
export async function drawFactCard(f: FactCard, lang: Lang, shape: CardShape, draft = false) {
  const r = await draw(f, lang, shape);
  if (draft) {
    const { w, h } = cardSizes[shape];
    const ctx = r.canvas.getContext("2d")!;
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.5);
    ctx.font = `800 ${shape === "post" ? 250 : 270}px ${BODY}`;
    ctx.textAlign = "center";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(255,255,255,.5)";
    ctx.fillStyle = "rgba(15,35,36,.3)";
    ctx.strokeText("DRAFT", 0, 90);
    ctx.fillText("DRAFT", 0, 90);
    ctx.restore();
  }
  return r;
}

async function draw(f: FactCard, lang: Lang, shape: CardShape, canvas = document.createElement("canvas")) {
  await Promise.all([ensureFonts(), ensureHeadFont()]);
  const mark = await loadImage("/brand/mark.png");
  const { w: W, h: H } = cardSizes[shape];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const t = factText[lang];
  const te = lang === "te";
  let cut = false;
  const fitted = (...a: Parameters<typeof block>) => {
    const b = block(...a);
    cut ||= b.cut;
    return b;
  };
  /** Headline type: Ramabhadra for Telugu, heavy Inter for English, which needs less room between lines. */
  const head = (size: number, min: number) => (te ? { size, min, weight: 400, family: HEAD, lh: 1.42 } : { size: size * 0.92, min: min * 0.92, weight: 800, family: BODY, lh: 1.2 });
  const big = (s: string, x: number, y: number, size: number, color: string, max: number, align: CanvasTextAlign = "left") => {
    const telugu = /[\u0C00-\u0C7F]/.test(s);
    const [weight, family] = telugu ? [400, HEAD] : [800, BODY];
    let z = telugu ? size : size * 0.9;
    ctx.font = `${weight} ${z}px ${family}`;
    while (z > 24 && ctx.measureText(s).width > max) ctx.font = `${weight} ${(z -= 2)}px ${family}`;
    return text(ctx, s, x, y, z, color, { weight, family, align });
  };
  const emblem = (x: number, y: number, r: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + r, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(mark, x, y - r, r * 2, r * 2);
    ctx.restore();
  };
  const topBar = (x: number, right: number, y: number, dark: boolean) => {
    emblem(x, y, 36);
    text(ctx, "PRAJA VISHWAS", x + 90, y - 2, 25, dark ? "#fff" : c.teal700, { weight: 700, spacing: 3 });
    text(ctx, t.card.wing, x + 90, y + 28, 21, dark ? "rgba(255,255,255,.75)" : c.muted, { weight: 500 });
    text(ctx, f.refNo, right, y - 2, 23, dark ? GOLD : c.teal700, { weight: 700, align: "right", spacing: 1 });
    text(ctx, day(f.date, lang), right, y + 28, 21, dark ? "rgba(255,255,255,.75)" : c.muted, { weight: 500, align: "right" });
  };
  const sourceLine = (x: number, y: number, w: number, label: string, color: string) => {
    const list = f.sources.filter(Boolean);
    if (!list.length) return;
    const lw = text(ctx, `${list.length > 1 ? t.card.sources : t.card.source}:`, x, y, 23, label, { weight: 700 });
    text(ctx, list.join("  ·  "), x + lw + 12, y, 23, color, { weight: 500, max: w - lw - 12 });
  };
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const color = verdictColors[f.verdict];
  const word = t.verdicts[f.verdict];
  const post = shape === "post";
  const M = post ? 84 : 76;
  const scene = f.kind === "result" ? f.media : f.kind;
  ctx.drawImage(await loadImage(`/factcheck/${scene}-${shape}.webp`), 0, 0, W, H);

  const fade = (x0: number, y0: number, x1: number, y1: number, stops: [number, number][]) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [at, alpha] of stops) g.addColorStop(at, `rgba(4,36,38,${alpha})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  /** A gold tab with the name of what was checked. */
  const tab = (s: string, x: number, y: number) => {
    ctx.font = `700 27px ${BODY}`;
    const w = ctx.measureText(s).width + 48;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.45)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = GOLD;
    roundRect(ctx, x, y, w, 56, 10);
    ctx.fill();
    ctx.restore();
    text(ctx, s, x + 24, y + 38, 27, c.teal950, { weight: 700 });
  };
  const truthLabel = (x: number, y: number, max: number) => {
    sign(ctx, "tick", x + 28, y, 28, "#1f9d62", "#fff");
    big(t.truth, x + 74, y + 17, 50, GOLD, max - 74);
  };

  if (f.kind === "result") {
    if (post) {
      fade(0, 0, 0, H, [[0, 0.88], [0.1, 0.55], [0.2, 0], [0.57, 0], [0.68, 0.93], [1, 1]]);
    } else {
      fade(0, 0, W, 0, [[0, 0], [0.54, 0], [0.63, 0.94], [1, 1]]);
      fade(0, 0, 0, H, [[0, 0.75], [0.2, 0]]);
    }
    topBar(M, W - M, post ? 64 : 74, true);

    /* What was checked, written on the surface of the object in the picture. */
    const k = post ? 1 : 0.93;
    const o = objects[f.media];
    const [cx, cy] = post ? [540, 560] : [470, 460];
    const w = o.w * k;
    const h = o.h * k;
    ctx.save();
    ctx.translate(cx + o.dx * k, cy + o.dy * k);
    ctx.rotate((-o.turn * Math.PI) / 180);
    ctx.translate(-w / 2, -h / 2);
    const quote = `“${f.claim}”`;
    // The plate with the result covers the lower edge of the object, so text ends above it.
    const floor = h - 96;
    if (f.picture) {
      const p = f.picture;
      ctx.save();
      const e = o.edge;
      roundRect(ctx, e, e, w - e * 2, h - e * 2, o.round);
      ctx.clip();
      const b = f.claim ? fitted(ctx, quote, w - e * 2 - 60, h * 0.34, { even: true, size: 36, min: 24, weight: 600, lh: te ? 1.46 : 1.32 }) : null;
      const end = b ? floor - b.h - 34 : floor;
      const put = (z: number, midY: number) =>
        ctx.drawImage(p, (w - p.naturalWidth * z) / 2, midY - (p.naturalHeight * z) / 2, p.naturalWidth * z, p.naturalHeight * z);
      if (!o.paper) {
        // The space beside it is filled with the same picture, darkened.
        put(Math.max((w - e * 2) / p.naturalWidth, (h - e * 2) / p.naturalHeight), h / 2);
        rect(0, 0, w, h, "rgba(4,20,22,.78)");
      }
      // The whole picture is shown: cutting a clipping could change what it says.
      ctx.shadowColor = "rgba(0,0,0,.45)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 5;
      put(Math.min((w - e * 2 - 16) / p.naturalWidth, (end - e - 16) / p.naturalHeight), (e + end) / 2);
      ctx.shadowColor = "transparent";
      if (b) {
        rect(e, end, w, b.h + 200, "rgba(4,20,22,.82)");
        paint(ctx, b, e + 30, end + 16, "#fff", { center: w - e * 2 - 60 });
      }
      ctx.restore();
    } else if (f.media === "news") {
      rect(48, 44, w - 96, 5, "#2a2723");
      if (f.seenOn) text(ctx, f.seenOn, 48, 84, 24, "#4b463d", { weight: 600, max: w * 0.6 });
      rect(48, 100, w - 96, 2, "#2a2723");
      const b = fitted(ctx, f.claim, w - 100, h * 0.57 - 118, { size: 78, min: 28, weight: 800, family: SERIF, lh: te ? 1.36 : 1.16 });
      paint(ctx, b, 50, 108 + (h * 0.57 - 118 - b.h) / 2, "#1b1916");
    } else if (f.media === "video") {
      ctx.save();
      roundRect(ctx, 0, 0, w, h, o.round);
      ctx.clip();
      const g = ctx.createRadialGradient(w * 0.5, h * 0.25, 20, w * 0.5, h * 0.4, w * 0.62);
      g.addColorStop(0, "#3f6f86");
      g.addColorStop(0.55, "#17323f");
      g.addColorStop(1, "#070d12");
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
      ctx.restore();
      const py = h * 0.235;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.5)";
      ctx.shadowBlur = 24;
      ctx.fillStyle = "rgba(255,255,255,.95)";
      ctx.beginPath();
      ctx.arc(w / 2, py, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 19, py - 31); ctx.lineTo(w / 2 + 35, py); ctx.lineTo(w / 2 - 19, py + 31);
      ctx.fill();
      const bh = floor - h * 0.42 - 26;
      const b = fitted(ctx, quote, w - 110, bh, { even: true, size: 58, min: 26, weight: 600, lh: te ? 1.5 : 1.32 });
      paint(ctx, b, 55, h * 0.42 + (bh - b.h) / 2, "#fff", { center: w - 110 });
      rect(40, h - 54, w - 80, 7, "rgba(255,255,255,.35)");
      rect(40, h - 54, (w - 80) * 0.22, 7, color);
    } else if (f.media === "audio") {
      // A sound wave, the same on every card.
      const n = 46;
      const ww = w * 0.62;
      for (let i = 0; i < n; i++) {
        const v = Math.abs(Math.sin(i * 0.9) * 0.55 + Math.sin(i * 0.37 + 1) * 0.45) * (0.45 + 0.55 * Math.sin((Math.PI * (i + 0.5)) / n));
        const bh = 12 + v * h * 0.25;
        ctx.fillStyle = i < n * 0.4 ? GOLD : "rgba(255,255,255,.55)";
        roundRect(ctx, 44 + (i * ww) / n, h * 0.2 - bh / 2, (ww / n) * 0.55, bh, 4);
        ctx.fill();
      }
      const top = h * 0.38;
      const b = fitted(ctx, quote, w - 100, floor - top, { size: 48, min: 25, weight: 600, lh: te ? 1.48 : 1.3 });
      paint(ctx, b, 48, top + (floor - top - b.h) / 2, "#fff");
    } else if (f.media === "press") {
      const top = 84;
      const b = fitted(ctx, quote, w - 110, floor - top, { even: true, ...head(76, 27) });
      paint(ctx, b, 55, top + (floor - top - b.h) / 2, "#1b2b2c", { center: w - 110 });
    } else if (f.media === "photo") {
      const e = 34;
      const ih = h * 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.rect(e, e, w - e * 2, ih);
      ctx.clip();
      const g = ctx.createLinearGradient(0, e, 0, e + ih);
      g.addColorStop(0, "#5d8a99");
      g.addColorStop(0.62, "#e9b56b");
      g.addColorStop(1, "#d98a45");
      ctx.fillStyle = g;
      ctx.fillRect(e, e, w, ih);
      ctx.fillStyle = "rgba(255,240,205,.95)";
      ctx.beginPath();
      ctx.arc(w * 0.62, e + ih * 0.55, 36, 0, Math.PI * 2);
      ctx.fill();
      const hills = (base: number, high: number, step: number, col: string) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 6) ctx.lineTo(x, e + ih * base - high * (Math.sin(x / step) * 0.6 + Math.sin(x / (step * 0.43) + 2) * 0.4));
        ctx.lineTo(w, h);
        ctx.fill();
      };
      hills(0.72, 34, 120, "#4d6b66");
      hills(0.88, 20, 84, "#23423f");
      ctx.restore();
      const top = e + ih + 14;
      const b = fitted(ctx, quote, w - 90, floor - top, { even: true, size: 46, min: 24, weight: 600, lh: te ? 1.42 : 1.28 });
      paint(ctx, b, 45, top + (floor - top - b.h) / 2, "#1b2b2c", { center: w - 90 });
    } else {
      // A forwarded message, in no app's own design.
      const bw = w - 150;
      const b = fitted(ctx, f.claim, bw - 76, floor - 40 - 116, { size: 48, min: 25, weight: 500, lh: te ? 1.5 : 1.34 });
      const bh = b.h + 116;
      const y = 40 + (floor - 40 - bh) / 2;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.28)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.roundRect(46, y, bw, bh, [6, 26, 26, 26]);
      ctx.moveTo(48, y); ctx.lineTo(22, y); ctx.lineTo(48, y + 30);
      ctx.fill();
      ctx.restore();
      ctx.font = `500 25px ${BODY}`;
      ctx.fillStyle = "#6b7778";
      ctx.fillText(`»  ${t.card.forwarded}`, 84, y + 54);
      paint(ctx, b, 84, y + 76, "#16211f");
    }
    ctx.restore();

    const objTop = cy + o.dy * k - h / 2;
    const px = cx;
    const py = cy + o.dy * k + h / 2 + (post ? 2 : 10);
    tab(t.media[f.media], post ? M : 60, Math.max(post ? 212 : 132, objTop - o.tab));

    /* The result, on a plate across the lower edge. */
    const telugu = te;
    let z = telugu ? 116 : 104;
    const maxW = post ? 860 : 760;
    const fontOf = () => (telugu ? `400 ${z}px ${HEAD}` : `800 ${z}px ${BODY}`);
    ctx.font = fontOf();
    while (ctx.measureText(word).width > maxW - 190 && z > 40) {
      z -= 2;
      ctx.font = fontOf();
    }
    const tw = ctx.measureText(word).width;
    const pw = tw + 190;
    const ph = 148;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.045);
    ctx.shadowColor = "rgba(0,0,0,.55)";
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 16;
    ctx.fillStyle = "#fff";
    roundRect(ctx, -pw / 2 - 8, -ph / 2 - 8, pw + 16, ph + 16, 26);
    ctx.fill();
    ctx.shadowColor = "transparent";
    const g = ctx.createLinearGradient(0, -ph / 2, 0, ph / 2);
    g.addColorStop(0, shade(color, 1.22));
    g.addColorStop(1, shade(color, 0.82));
    ctx.fillStyle = g;
    roundRect(ctx, -pw / 2, -ph / 2, pw, ph, 19);
    ctx.fill();
    sign(ctx, signOf[f.verdict], -pw / 2 + 78, 0, 46, "#fff", color);
    ctx.font = fontOf();
    ctx.fillStyle = "#fff";
    ctx.fillText(word, -pw / 2 + 146, z * (telugu ? 0.25 : 0.36));
    ctx.restore();

    if (post) {
      big(t.card.result, M, 190, 90, "#fff", 700);
      truthLabel(M, 1016, W - M * 2);
      paint(ctx, fitted(ctx, f.truth, W - M * 2, 196, { size: 54, min: 27, weight: 600, lh: te ? 1.46 : 1.3 }), M, 1054, "#fff");
      sourceLine(M, 1302, W - M * 2, GOLD, "rgba(255,255,255,.85)");
    } else {
      const x = 1000;
      const tw2 = W - M - x;
      big(t.card.result, x, 216, 80, "#fff", tw2);
      rect(x, 246, 96, 6, GOLD);
      truthLabel(x, 322, tw2);
      paint(ctx, fitted(ctx, f.truth, tw2, 390, { size: 48, min: 26, weight: 600, lh: te ? 1.5 : 1.34 }), x, 366, "#fff");
      rect(x, 798, tw2, 2, "rgba(255,255,255,.2)");
      sourceLine(x, 842, tw2, GOLD, "rgba(255,255,255,.85)");
    }
    return { canvas, cut };
  }

  if (f.kind === "counter") {
    // Torn away: the false news on red paper, and the truth, larger, on what lies under it.
    const fake = t.card.fakeOther[f.verdict] ?? t.card.fake;
    const falseSide = (x: number, y: number, w: number, h: number) => {
      const pw = f.picture ? Math.min(290, w * 0.36) : 0;
      if (f.picture && pw) {
        const p = f.picture;
        const z = Math.max(pw / p.naturalWidth, (h - 10) / p.naturalHeight);
        ctx.save();
        ctx.translate(x + w - pw / 2, y + h / 2);
        ctx.rotate(0.04);
        ctx.shadowColor = "rgba(0,0,0,.4)";
        ctx.shadowBlur = 24;
        rect(-pw / 2 - 10, -h / 2, pw + 20, h, "#fff");
        ctx.shadowColor = "transparent";
        ctx.beginPath();
        ctx.rect(-pw / 2, -h / 2 + 10, pw, h - 20);
        ctx.clip();
        ctx.drawImage(p, (-p.naturalWidth * z) / 2, (-p.naturalHeight * z) / 2, p.naturalWidth * z, p.naturalHeight * z);
        ctx.restore();
      }
      const iw = w - (pw ? pw + 46 : 0);
      sign(ctx, "cross", x + 32, y + 32, 32, "#fff", "#b3261e");
      big(fake, x + 84, y + 50, 52, "#fff", iw - 84);
      const b = fitted(ctx, f.claim, iw, h - 96, { size: 52, min: 26, weight: 500, lh: te ? 1.48 : 1.34 });
      paint(ctx, b, x, y + 90 + Math.min(34, (h - 96 - b.h) / 2), "#fff");
    };
    const trueSide = (x: number, y: number, w: number, h: number) => {
      truthLabel(x, y + 30, w);
      const b = fitted(ctx, f.truth, w, h - 92, { ...head(76, 34) });
      paint(ctx, b, x, y + 84 + Math.min(40, (h - 92 - b.h) / 2), "#fff");
    };
    if (post) {
      topBar(M, W - M, 84, true);
      falseSide(M, 222, W - M * 2, 384);
      trueSide(M, 706, W - M * 2, 408);
      sourceLine(M, 1158, W - M * 2, GOLD, "rgba(255,255,255,.9)");
      big(t.card.dont, W / 2, 1292, 46, c.teal950, W - 130, "center");
    } else {
      const x = 724;
      topBar(x, W - M, 80, true);
      falseSide(60, 130, 530, 610);
      trueSide(x, 172, W - x - M, 510);
      sourceLine(x, 744, W - x - M, GOLD, "rgba(255,255,255,.9)");
      big(t.card.dont, W / 2, 864, 44, c.teal950, W - 160, "center");
    }
    return { canvas, cut };
  }

  // Information: a headline and up to four facts on a clipboard.
  const points = f.points.filter((p) => p.trim()).slice(0, 4);
  const facts = (x: number, y: number, w: number, h: number) => {
    const list = points.length ? points : f.truth ? [f.truth] : [];
    if (!list.length) return;
    // All facts share one letter size: the largest at which the longest set fits.
    const gap = 30;
    const each = (size: number) => list.map((p) => block(ctx, p, w - 100, 9999, { size, min: size, weight: 600, lh: te ? 1.48 : 1.34 }));
    let size = 42;
    let rows = each(size);
    const total = () => rows.reduce((s, r) => s + Math.max(r.h, 66), 0) + gap * 2 * (rows.length - 1);
    while (size > 24 && total() > h) rows = each((size -= 2));
    if (total() > h) {
      cut = true;
      rows = list.map((p) => block(ctx, p, w - 100, (h - gap * 2 * (list.length - 1)) / list.length, { size, min: size, weight: 600, lh: te ? 1.48 : 1.34 }));
    }
    const spare = Math.min(26, Math.max(0, h - total()) / (rows.length * 2));
    rows.forEach((r, i) => {
      const rh = Math.max(r.h, 66);
      ctx.strokeStyle = c.teal700;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x + 33, y + 33, 31, 0, Math.PI * 2);
      ctx.stroke();
      text(ctx, String(i + 1), x + 33, y + 44, 31, c.teal700, { weight: 700, align: "center" });
      paint(ctx, r, x + 100, y + Math.max(0, (66 - r.h) / 2), c.ink);
      y += rh + gap + spare;
      if (i < rows.length - 1) rect(x + 100, y, w - 100, 2, LINE);
      y += gap + spare;
    });
  };
  if (post) {
    topBar(M, W - M, 80, true);
    const b = fitted(ctx, f.title, W - M * 2, 202, { ...head(80, 38) });
    paint(ctx, b, M, 134 + (202 - b.h) / 2, "#fff");
    facts(134, 476, 800, 636);
    rect(134, 1156, 812, 2, LINE);
    sourceLine(134, 1200, 800, c.teal700, c.muted);
    text(ctx, t.card.foot, W / 2, 1316, 27, GOLD, { weight: 700, align: "center" });
  } else {
    emblem(M, 90, 40);
    text(ctx, "PRAJA VISHWAS", M + 98, 88, 26, "#fff", { weight: 700, spacing: 3 });
    text(ctx, t.card.wing, M + 98, 119, 22, "rgba(255,255,255,.8)", { weight: 500 });
    text(ctx, t.card.info, M, 246, 32, GOLD, { weight: 700 });
    paint(ctx, fitted(ctx, f.title, 520, 480, { ...head(80, 36) }), M, 272, "#fff");
    text(ctx, `${f.refNo}   ${day(f.date, lang)}`, M, 834, 24, "rgba(255,255,255,.8)", { weight: 500 });
    facts(720, 212, 730, 500);
    rect(720, 752, 750, 2, LINE);
    sourceLine(720, 796, 750, c.teal700, c.muted);
  }
  return { canvas, cut };
}
