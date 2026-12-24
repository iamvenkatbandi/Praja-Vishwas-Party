import type { LetterHead, LetterheadDetails, LetterTable, LetterTe } from "@/lib/types";
import { labelsFor, type Lang } from "./letter-lang";
import { SANS, SERIF, TELUGU_SANS, TELUGU_SERIF, WORDMARK, colors as c, ensureFonts, fitFont, loadImage, markSilhouette, roundRect, wrap } from "./canvas";

/*
 * The party letterhead: A4 at 300 dots per inch (2480 × 3508). Long letters run on to more pages,
 * each with the same heading and foot. The preview and the PDF come from this one drawing.
 */

export const A4 = { w: 2480, h: 3508, mmW: 210, mmH: 297 };
export const LEFT = 210;
export const RIGHT = A4.w - 210;
export const WIDTH = RIGHT - LEFT;
const BASE_TOP = 620; // first line of text, under the heading
const HEAD_BAND = 70; // the bilingual heading of a wing, department, committee or person sits a little lower
/** First line of text on this drawing: lower when the letterhead has its own header lines. Set by renderLetter. */
let TOP = BASE_TOP;
const BOTTOM = A4.h - 360; // last line of text, above the foot

export interface LetterText {
  kind?: "letter" | "appointment";
  title?: string;
  table?: LetterTable;
  after?: string;
  refNo?: string;
  date?: string; // YYYY-MM-DD
  to?: string;
  subject?: string;
  body?: string;
  /** Lines of the body printed in bold, such as the part names of a press release. */
  headings?: string[];
  closing?: string;
  signName?: string;
  signTitle?: string;
  te?: LetterTe;
  head?: LetterHead;
}

/** Fixed words on the page, in the language being drawn. Set by renderLetter before each drawing. */
let T = labelsFor("en");

/** One line of the page. Text lines are drawn by renderLetter; table rows bring their own paint. A row of a table carries the table's heading row, to repeat it on a new page. */
export type Line = { text: string; font: string; color?: string; lh: number; right?: string; center?: boolean; paint?: (ctx: CanvasRenderingContext2D, y: number) => void; header?: Line };
export type Group = { lines: Line[]; gap: number; keep?: boolean };

const BODY = `400 46px ${SANS}`;
const BOLD = `600 46px ${SANS}`;
const LH = 76;

/** Turns the letter into blocks of lines that fit the page width. */
function flow(ctx: CanvasRenderingContext2D, l: LetterText): Group[] {
  const groups: Group[] = [];
  const lines = (text: string, font: string, lh = LH, color?: string): Line[] => {
    ctx.font = font;
    return wrap(ctx, text, WIDTH).map((t) => ({ text: t, font, lh, color }));
  };
  if (l.refNo || l.date) {
    groups.push({ gap: 0, lines: [{ text: l.refNo ? `${T.ref}: ${l.refNo}` : "", right: l.date ? `${T.date}: ${T.fmtDate(l.date)}` : "", font: `600 40px ${SANS}`, lh: LH, color: c.teal900 }] });
  }
  if (l.kind === "appointment") {
    const title = (l.title || "").trim();
    if (title) {
      ctx.font = `700 54px ${SERIF}`;
      groups.push({ gap: 40, lines: wrap(ctx, title, WIDTH).map((t) => ({ text: t, font: `700 54px ${SERIF}`, lh: 84, color: c.teal900, center: true })) });
    }
  }
  if (l.to?.trim()) groups.push({ gap: 50, keep: true, lines: [...lines(T.to, BODY), ...lines(l.to.trim(), BODY)] });
  if (l.subject?.trim()) groups.push({ gap: 50, lines: lines(`${T.subject}: ${l.subject.trim()}`, BOLD) });
  const paras = (l.body || "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  paras.forEach((p, i) => {
    // Each body line is its own group, so a paragraph can run on to the next page.
    const printed = p.split("\n").flatMap((x) => (l.headings?.includes(x) ? lines(x, BOLD, LH, c.teal900).map((y) => ({ ...y, heading: true })) : lines(x, BODY).map((y) => ({ ...y, heading: false }))));
    // A heading stays on the same page as the line under it.
    for (let j = 0; j < printed.length; j++) {
      const gap = j === 0 ? (i === 0 ? 50 : 34) : 0;
      const block = [printed[j]];
      while (printed[j].heading && j + 1 < printed.length) block.push(printed[++j]);
      groups.push({ gap, keep: block.length > 1, lines: block });
    }
  });
  if (l.kind === "appointment" && l.table) {
    const rows = tableLines(ctx, l.table);
    // The heading row never stands alone at the foot of a page.
    groups.push({ gap: 50, keep: true, lines: rows.slice(0, 2) });
    rows.slice(2).forEach((row) => groups.push({ gap: 0, lines: [row] }));
    const after = (l.after || "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    after.forEach((p) => lines(p, BODY).forEach((line, j) => groups.push({ gap: j === 0 ? 40 : 0, lines: [line] })));
  }
  if (l.closing?.trim() || l.signName?.trim() || l.signTitle?.trim()) {
    groups.push({
      gap: 70,
      keep: true,
      lines: [
        ...(l.closing?.trim() ? lines(l.closing.trim(), BODY) : []),
        { text: "", font: BODY, lh: 170 }, // room to sign
        ...(l.signName?.trim() ? lines(l.signName.trim(), BOLD) : []),
        ...(l.signTitle?.trim() ? lines(l.signTitle.trim(), BODY, LH, c.muted) : []),
        ...lines(T.party, BODY, LH, c.muted),
      ],
    });
  }
  return groups;
}

const CELL = `400 34px ${SANS}`;
const HEAD = `600 32px ${SANS}`;
const CELL_LH = 48;
const PAD = 18;

/** The table as page lines: a heading row, then one line per person. Text wraps inside each cell. */
function tableLines(ctx: CanvasRenderingContext2D, t: LetterTable): Line[] {
  // The S.No. column has a fixed width; the others share the rest by their width setting.
  const SERIAL = 140;
  const cols = [...(t.serial ? [{ label: T.serial, width: 0 }] : []), ...t.columns];
  const total = t.columns.reduce((s, x) => s + x.width, 0) || 1;
  const rest = WIDTH - (t.serial ? SERIAL : 0);
  const widths = cols.map((x, i) => (t.serial && i === 0 ? SERIAL : (x.width / total) * rest));
  const xs = widths.map((_, i) => LEFT + widths.slice(0, i).reduce((s, w) => s + w, 0));
  const cellLines = (text: string, font: string, w: number) => {
    ctx.font = font;
    return wrap(ctx, text, w - PAD * 2);
  };
  const makeRow = (cells: string[], head: boolean, shade: boolean): Line => {
    const font = head ? HEAD : CELL;
    const wrapped = cells.map((txt, i) => cellLines(txt, font, widths[i]));
    const h = Math.max(1, ...wrapped.map((w) => w.length)) * CELL_LH + PAD * 2;
    return {
      text: "", font, lh: h,
      paint: (g, y) => {
        g.fillStyle = head ? c.teal800 : shade ? c.teal50 : "#fff";
        g.fillRect(LEFT, y, WIDTH, h);
        g.strokeStyle = head ? c.teal800 : c.line;
        g.lineWidth = 3;
        g.strokeRect(LEFT, y, WIDTH, h);
        g.font = font;
        g.fillStyle = head ? "#fff" : c.ink;
        wrapped.forEach((ls, i) => {
          if (i > 0) {
            g.strokeStyle = head ? "rgba(255,255,255,0.35)" : c.line;
            g.beginPath();
            g.moveTo(xs[i], y);
            g.lineTo(xs[i], y + h);
            g.stroke();
          }
          ls.forEach((t2, j) => g.fillText(t2, xs[i] + PAD, y + PAD + j * CELL_LH + CELL_LH * 0.74));
        });
      },
    };
  };
  const header = makeRow(cols.map((x) => x.label), true, false);
  const people = t.rows.filter((r) => r.some((x) => x.trim()));
  return [header, ...people.map((r, i) => ({ ...makeRow([...(t.serial ? [String(i + 1)] : []), ...r], false, i % 2 === 1), header }))];
}

export type Placed = { line: Line; y: number };

/** Puts the lines on pages. A group marked keep is never split across pages. */
export function paginate(groups: Group[]): Placed[][] {
  const pages: Placed[][] = [[]];
  let y = TOP;
  for (const g of groups) {
    const height = g.lines.reduce((s, l) => s + l.lh, 0);
    const startsPage = y === TOP;
    let gap = startsPage ? 0 : g.gap;
    if (g.keep && !startsPage && y + gap + height > BOTTOM) {
      pages.push([]);
      y = TOP;
      gap = 0;
    }
    y += gap;
    for (const line of g.lines) {
      if (y + line.lh > BOTTOM && pages[pages.length - 1].length) {
        pages.push([]);
        y = TOP;
        if (line.header) {
          // A table carries on: repeat its heading row at the top of the new page.
          pages[pages.length - 1].push({ line: line.header, y });
          y += line.header.lh;
        }
      }
      pages[pages.length - 1].push({ line, y });
      y += line.lh;
    }
  }
  return pages;
}

/**
 * The heading of a wing, department, committee or person's own letterhead, in both languages whatever the letter's
 * language: Telugu on the left, the party mark in the middle, English on the right (the Founder's choice, 24 Dec 2026).
 */
function bilingualHeading(ctx: CanvasRenderingContext2D, mark: HTMLImageElement, head: LetterHead) {
  const W = A4.w;
  const es = 300;
  const ex = W / 2 - es / 2;
  ctx.save();
  roundRect(ctx, ex, 110, es, es, 40);
  ctx.clip();
  ctx.drawImage(mark, ex, 110, es, es);
  ctx.restore();
  const col = ex - 90 - LEFT;
  const person = head.kind === "person";
  const [teName = "", teSub = ""] = head.te;
  const [enName = "", enSub = ""] = head.en;
  // Telugu, left.
  ctx.textAlign = "left";
  ctx.fillStyle = c.gold600;
  ctx.font = `600 44px ${TELUGU_SANS}`;
  ctx.fillText("ప్రజా విశ్వాస్ పార్టీ", LEFT, 190);
  ctx.fillStyle = c.teal900;
  fitFont(ctx, teName, col, 700, person ? 84 : 74, 40, TELUGU_SERIF);
  ctx.fillText(teName, LEFT, 300);
  if (teSub) {
    ctx.fillStyle = c.muted;
    fitFont(ctx, teSub, col, 500, 38, 26, TELUGU_SANS);
    ctx.fillText(teSub, LEFT, 372);
  }
  // English, right.
  ctx.textAlign = "right";
  ctx.fillStyle = c.gold600;
  ctx.font = `700 34px ${SANS}`;
  ctx.letterSpacing = "6px";
  ctx.fillText("PRAJA VISHWAS PARTY", RIGHT, 186);
  ctx.fillStyle = c.teal900;
  ctx.letterSpacing = "2px";
  const upper = enName.toUpperCase();
  fitFont(ctx, upper, col, 700, person ? 76 : 64, 34, WORDMARK);
  ctx.fillText(upper, RIGHT, 296);
  ctx.letterSpacing = "0px";
  if (enSub) {
    ctx.fillStyle = c.muted;
    fitFont(ctx, enSub, col, 500, 36, 24, SANS);
    ctx.fillText(enSub, RIGHT, 370);
  }
  ctx.textAlign = "left";
  // Rules, then the registration line in the letter's language.
  ctx.fillStyle = c.gold500;
  ctx.fillRect(LEFT, 468, WIDTH, 10);
  ctx.fillStyle = c.teal800;
  ctx.fillRect(LEFT, 488, WIDTH, 3);
  ctx.fillStyle = c.muted;
  ctx.font = `500 32px ${SANS}`;
  ctx.textAlign = "center";
  ctx.fillText(T.registration, W / 2, 548);
  ctx.textAlign = "left";
}

export function frame(ctx: CanvasRenderingContext2D, mark: HTMLImageElement, details: LetterheadDetails, page: number, pages: number, refNo?: string, opts: { statusLine?: boolean; head?: LetterHead } = {}) {
  const statusLine = opts.statusLine ?? true;
  const W = A4.w;
  const H = A4.h;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);

  // Faint mark in the middle of the page.
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.drawImage(markSilhouette(mark, c.teal700), W / 2 - 750, H / 2 - 700, 1500, 1500);
  ctx.restore();

  // Top stripe in the flag colours.
  ctx.fillStyle = c.teal800;
  ctx.fillRect(0, 0, W, 34);
  ctx.fillStyle = c.gold500;
  ctx.fillRect(0, 34, W, 14);

  const head = opts.head && (opts.head.en.some((x) => x.trim()) || opts.head.te.some((x) => x.trim())) ? opts.head : undefined;
  if (head) bilingualHeading(ctx, mark, head);
  else {
    // Heading: mark, party name in English and Telugu, registration line.
    ctx.save();
    roundRect(ctx, LEFT, 140, 250, 250, 30);
    ctx.clip();
    ctx.drawImage(mark, LEFT, 140, 250, 250);
    ctx.restore();
    const tx = LEFT + 300;
    ctx.fillStyle = c.teal900;
    ctx.font = `700 96px ${WORDMARK}`;
    ctx.letterSpacing = "3px";
    // Without the registration line, the two names sit centred beside the mark.
    const nudge = statusLine ? 0 : 25;
    ctx.fillText("PRAJA VISHWAS PARTY", tx, 245 + nudge);
    ctx.letterSpacing = "0px";
    ctx.fillStyle = c.gold600;
    ctx.font = `600 66px ${TELUGU_SERIF}`;
    ctx.fillText("ప్రజా విశ్వాస్ పార్టీ", tx, 336 + nudge);
    if (statusLine) {
      ctx.fillStyle = c.muted;
      ctx.font = `500 34px ${SANS}`;
      ctx.fillText(T.registration, tx, 392);
    }

    // Rules under the heading.
    ctx.fillStyle = c.gold500;
    ctx.fillRect(LEFT, 452, WIDTH, 10);
    ctx.fillStyle = c.teal800;
    ctx.fillRect(LEFT, 470, WIDTH, 4);
  }
  const shift = head ? HEAD_BAND : 0;

  if (page > 1 && refNo) {
    ctx.fillStyle = c.muted;
    ctx.font = `500 34px ${SANS}`;
    ctx.fillText(`${T.ref}: ${refNo} ${T.continued}`, LEFT, 540 + shift);
  }

  // Foot: contact lines, page number, flag stripe.
  ctx.fillStyle = c.teal800;
  ctx.fillRect(LEFT, H - 270, WIDTH, 4);
  const contact = [details.phone && `${T.phone}: ${details.phone}`, details.email && `${T.email}: ${details.email}`].filter(Boolean).join("   ·   ");
  ctx.textAlign = "center";
  ctx.fillStyle = c.ink;
  ctx.font = `500 34px ${SANS}`;
  let fy = H - 205;
  if (details.address) {
    for (const line of wrap(ctx, details.address, WIDTH - 300).slice(0, 2)) {
      ctx.fillText(line, W / 2, fy);
      fy += 48;
    }
  }
  ctx.fillStyle = c.teal800;
  ctx.font = `600 34px ${SANS}`;
  if (contact) ctx.fillText(contact, W / 2, fy);
  ctx.textAlign = "left";
  if (pages > 1) {
    ctx.fillStyle = c.muted;
    ctx.font = `500 30px ${SANS}`;
    ctx.textAlign = "right";
    ctx.fillText(T.page(page, pages), RIGHT, H - 292);
    ctx.textAlign = "left";
  }
  ctx.fillStyle = c.gold500;
  ctx.fillRect(0, H - 48, W, 14);
  ctx.fillStyle = c.teal800;
  ctx.fillRect(0, H - 34, W, 34);
}

/** The letter's text in one language: Telugu fields where written, otherwise the English, with standard phrases put into Telugu. */
export function inLanguage(l: LetterText, lang: Lang): LetterText {
  if (lang === "en") return l;
  const te = l.te || {};
  const L = labelsFor("te");
  const pick = (k: Exclude<keyof LetterTe, "columns">) => (te[k]?.trim() ? te[k] : L.known(l[k]));
  return {
    ...l,
    title: pick("title"), to: pick("to"), subject: pick("subject"), body: pick("body"), after: pick("after"),
    closing: pick("closing"), signName: pick("signName"), signTitle: pick("signTitle"),
    table: l.table && {
      ...l.table,
      columns: l.table.columns.map((col, i) => ({ ...col, label: te.columns?.[i]?.trim() || L.known(col.label) || col.label })),
      rows: l.table.rows.map((r) => r.map((cell) => L.known(cell) ?? cell)),
    },
  };
}

/** Draws the letter. Returns one canvas per page. scale 1 = 300 dots per inch. */
export async function renderLetter(source: LetterText, details: LetterheadDetails, scale = 1, reuse: HTMLCanvasElement[] = [], lang: Lang = "en") {
  await ensureFonts();
  const mark = await loadImage("/brand/mark.png");
  // From here on everything is drawn without waiting, so the labels stay those of this language.
  T = labelsFor(lang);
  const letter = inLanguage(source, lang);
  const head = source.head;
  TOP = BASE_TOP + (head && [...head.en, ...head.te].some((x) => x.trim()) ? HEAD_BAND : 0);
  const measure = document.createElement("canvas").getContext("2d")!;
  const pages = paginate(flow(measure, letter));
  return pages.map((placed, i) => {
    const canvas = reuse[i] ?? document.createElement("canvas");
    canvas.width = Math.round(A4.w * scale);
    canvas.height = Math.round(A4.h * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    frame(ctx, mark, details, i + 1, pages.length, letter.refNo, { head });
    for (const { line, y } of placed) {
      if (line.paint) {
        line.paint(ctx, y);
        continue;
      }
      ctx.font = line.font;
      if (line.center) {
        ctx.fillStyle = line.color || c.ink;
        ctx.textAlign = "center";
        ctx.fillText(line.text, A4.w / 2, y + line.lh * 0.72);
        ctx.textAlign = "left";
        continue;
      }
      ctx.fillStyle = line.color || c.ink;
      ctx.fillText(line.text, LEFT, y + line.lh * 0.72);
      if (line.right) {
        ctx.textAlign = "right";
        ctx.fillText(line.right, RIGHT, y + line.lh * 0.72);
        ctx.textAlign = "left";
      }
    }
    return canvas;
  });
}
