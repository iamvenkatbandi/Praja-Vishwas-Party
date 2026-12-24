import teluguUrl from "@fontsource/ramabhadra/files/ramabhadra-telugu-400-normal.woff2?url";
import { factText, verdictColors, type Media, type ReleaseKind, type Verdict } from "@/content/factcheck";
import { colors as c, fit, roundRect, wrap } from "./canvas";
import type { Lang } from "./letter-lang";

/* The type, signs and labels that all pictures of the Fact Check Wing share. */

export interface FactCard {
  kind: ReleaseKind;
  media: Media;
  verdict: Verdict;
  refNo: string; // empty until the release is saved
  date: string; // YYYY-MM-DD
  title: string;
  claim: string;
  truth: string;
  points: string[];
  seenOn: string;
  sources: string[];
}

export const GOLD = "#fdbe16";
export const HEAD = `"PVP Ramabhadra", "Noto Sans Telugu Variable", "Inter Variable", sans-serif`;
export const BODY = `"Inter Variable", "Noto Sans Telugu Variable", sans-serif`;

let headFont: Promise<unknown> | null = null;
/** The heading font of the party's posts. Its అ looks odd, so that one letter is left to Noto Sans Telugu. */
export function ensureHeadFont() {
  return (headFont ??= new FontFace("PVP Ramabhadra", `url(${teluguUrl})`, { unicodeRange: "U+0C00-0C04, U+0C06-0C7F, U+200C-200D" })
    .load()
    .then((f) => document.fonts.add(f))
    .catch(() => {}));
}

/** A colour made lighter (above 1) or darker (below 1). */
const shade = (hex: string, k: number) => `rgb(${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).join(",")})`;

export type Ctx = CanvasRenderingContext2D;
interface Block { lines: string[]; font: string; size: number; lh: number; h: number; cut: boolean }

/** The largest size at which the text fits the box. If it does not fit even at the smallest, the rest is cut and `cut` is set. */
export function block(ctx: Ctx, text: string, w: number, maxH: number, o: { size: number; min: number; weight?: number; family?: string; lh?: number; even?: boolean }): Block {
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

export function paint(ctx: Ctx, b: Block, x: number, y: number, color: string, o: { center?: number } = {}) {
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

export function text(ctx: Ctx, t: string, x: number, y: number, size: number, color: string, o: { weight?: number; family?: string; align?: CanvasTextAlign; spacing?: number; max?: number } = {}) {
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

export function sign(ctx: Ctx, kind: "cross" | "tick" | "bang" | "half", x: number, y: number, r: number, disc: string, ink: string) {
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
export function day(iso: string, lang: Lang) {
  const [y, m, d] = iso.split("-").map(Number);
  return y && m && d ? `${d} ${months[lang][m - 1]} ${y}` : "";
}

/** The drawing tools for one release in one language. */
export function brush(ctx: Ctx, f: FactCard, lang: Lang, mark: HTMLImageElement) {
  const t = factText[lang];
  const te = lang === "te";
  /** `cut` is set once some text did not fit. */
  const state = { cut: false };
  const fitted = (...a: Parameters<typeof block>) => {
    const b = block(...a);
    state.cut ||= b.cut;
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
  /**
   * The emblem with the name of the picture beside it and the wing under that. Telugu letters reach well below their
   * line, so the two lines are placed by their real height.
   */
  const header = (x: number, y: number, right: number, max = 620) => {
    emblem(x, y, 46);
    const title = t.card[f.kind];
    const sub = `PRAJA VISHWAS  ·  ${t.card.wing}`;
    const left = x + 112;
    const room = Math.min(max, right - left - 190);
    const [weight, family] = te ? [400, HEAD] : [800, BODY];
    let size = te ? 58 : 52;
    ctx.font = `${weight} ${size}px ${family}`;
    while (size > 24 && ctx.measureText(title).width > room) ctx.font = `${weight} ${(size -= 2)}px ${family}`;
    const a = ctx.measureText(title);
    ctx.font = `600 22px ${BODY}`;
    const b = ctx.measureText(sub);
    const gap = te ? 13 : 18;
    const top = y - (a.actualBoundingBoxAscent + a.actualBoundingBoxDescent + gap + b.actualBoundingBoxAscent + b.actualBoundingBoxDescent) / 2;
    const base = top + a.actualBoundingBoxAscent;
    text(ctx, title, left, base, size, "#fff", { weight, family });
    text(ctx, sub, left, base + a.actualBoundingBoxDescent + gap + b.actualBoundingBoxAscent, 22, "rgba(255,255,255,.85)", { weight: 600, max: room });
    text(ctx, f.refNo, right, y - 5, 24, GOLD, { weight: 700, align: "right" });
    text(ctx, day(f.date, lang), right, y + (f.refNo ? 29 : 8), 21, "rgba(255,255,255,.85)", { weight: 500, align: "right" });
  };
  const topBar = (x: number, right: number, y: number, dark: boolean) => {
    emblem(x, y, 36);
    text(ctx, "PRAJA VISHWAS", x + 90, y - 2, 25, dark ? "#fff" : c.teal700, { weight: 700, spacing: 3 });
    text(ctx, t.card.wing, x + 90, y + 28, 21, dark ? "rgba(255,255,255,.75)" : c.muted, { weight: 500 });
    text(ctx, f.refNo, right, y - 2, 23, dark ? GOLD : c.teal700, { weight: 700, align: "right", spacing: 1 });
    text(ctx, day(f.date, lang), right, y + (f.refNo ? 28 : 8), 21, dark ? "rgba(255,255,255,.75)" : c.muted, { weight: 500, align: "right" });
  };
  /** The sources on one line; `stacked` puts the word "Sources" above them, for narrow columns. */
  const sourceLine = (x: number, y: number, w: number, label: string, color: string, stacked = false) => {
    const list = f.sources.filter(Boolean);
    if (!list.length) return;
    const lw = text(ctx, `${list.length > 1 ? t.card.sources : t.card.source}:`, x, stacked ? y - 33 : y, 23, label, { weight: 700 });
    const used = stacked ? 0 : lw + 12;
    text(ctx, list.join("  ·  "), x + used, y, 23, color, { weight: 500, max: w - used });
  };
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  /** A gold tab with the name of what was checked. */
  const tab = (s: string, x: number, y: number, fill = GOLD, ink: string = c.teal950) => {
    ctx.font = `700 27px ${BODY}`;
    const w = ctx.measureText(s).width + 48;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.45)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, w, 56, 10);
    ctx.fill();
    ctx.restore();
    text(ctx, s, x + 24, y + 38, 27, ink, { weight: 700 });
    return w;
  };
  const truthLabel = (x: number, y: number, max: number) => {
    sign(ctx, "tick", x + 28, y, 28, "#1f9d62", "#fff");
    big(t.truth, x + 74, y + 17, 50, GOLD, max - 74);
  };
  /** The result, or another short word, on a plate with its middle at x, y. */
  const plate = (x: number, y: number, maxW: number, o: { word?: string; color?: string; sign?: "tick"; scale?: number } = {}) => {
    const { word = t.verdicts[f.verdict], color = verdictColors[f.verdict], scale = 1 } = o;
    maxW /= scale;
    let z = te ? 116 : 104;
    const fontOf = () => (te ? `400 ${z}px ${HEAD}` : `800 ${z}px ${BODY}`);
    ctx.font = fontOf();
    while (ctx.measureText(word).width > maxW - 190 && z > 40) {
      z -= 2;
      ctx.font = fontOf();
    }
    const pw = ctx.measureText(word).width + 190;
    const ph = 148;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.045);
    ctx.scale(scale, scale);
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
    sign(ctx, o.sign ?? signOf[f.verdict], -pw / 2 + 78, 0, 46, "#fff", color);
    ctx.font = fontOf();
    ctx.fillStyle = "#fff";
    ctx.fillText(word, -pw / 2 + 146, z * (te ? 0.25 : 0.36));
    ctx.restore();
  };
  return { state, fitted, head, big, emblem, header, topBar, sourceLine, rect, tab, truthLabel, plate };
}

/** Marks a picture that is not published yet. */
export function draftMark(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(-0.5);
  ctx.font = `800 250px ${BODY}`;
  ctx.textAlign = "center";
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(255,255,255,.5)";
  ctx.fillStyle = "rgba(15,35,36,.3)";
  ctx.strokeText("DRAFT", 0, 90);
  ctx.fillText("DRAFT", 0, 90);
  ctx.restore();
}
