import type { LetterheadDetails } from "@/lib/types";
import { SANS, SERIF, TELUGU_SERIF, colors as c, ensureFonts, fmtLongDate, loadImage, markSilhouette, roundRect, wrap } from "./canvas";

/*
 * The party letterhead: A4 at 300 dots per inch (2480 × 3508). Long letters run on to more pages,
 * each with the same heading and foot. The preview and the PDF come from this one drawing.
 */

export const A4 = { w: 2480, h: 3508, mmW: 210, mmH: 297 };
const LEFT = 210;
const RIGHT = A4.w - 210;
const WIDTH = RIGHT - LEFT;
const TOP = 620; // first line of text, under the heading
const BOTTOM = A4.h - 360; // last line of text, above the foot

export interface LetterText {
  refNo?: string;
  date?: string; // YYYY-MM-DD
  to?: string;
  subject?: string;
  body?: string;
  closing?: string;
  signName?: string;
  signTitle?: string;
}

type Line = { text: string; font: string; color?: string; lh: number; right?: string };
type Group = { lines: Line[]; gap: number; keep?: boolean };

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
    groups.push({ gap: 0, lines: [{ text: l.refNo ? `Ref: ${l.refNo}` : "", right: l.date ? `Date: ${fmtLongDate(l.date)}` : "", font: `600 40px ${SANS}`, lh: LH, color: c.teal900 }] });
  }
  if (l.to?.trim()) groups.push({ gap: 50, keep: true, lines: [...lines("To,", BODY), ...lines(l.to.trim(), BODY)] });
  if (l.subject?.trim()) groups.push({ gap: 50, lines: lines(`Subject: ${l.subject.trim()}`, BOLD) });
  const paras = (l.body || "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  paras.forEach((p, i) => {
    // Each body line is its own group, so a paragraph can run on to the next page.
    lines(p, BODY).forEach((line, j) => groups.push({ gap: j === 0 ? (i === 0 ? 50 : 34) : 0, lines: [line] }));
  });
  if (l.closing?.trim() || l.signName?.trim() || l.signTitle?.trim()) {
    groups.push({
      gap: 70,
      keep: true,
      lines: [
        ...(l.closing?.trim() ? lines(l.closing.trim(), BODY) : []),
        { text: "", font: BODY, lh: 170 }, // room to sign
        ...(l.signName?.trim() ? lines(l.signName.trim(), BOLD) : []),
        ...(l.signTitle?.trim() ? lines(l.signTitle.trim(), BODY, LH, c.muted) : []),
        ...lines("Praja Vishwas Party (proposed)", BODY, LH, c.muted),
      ],
    });
  }
  return groups;
}

type Placed = { line: Line; y: number };

/** Puts the lines on pages. A group marked keep is never split across pages. */
function paginate(groups: Group[]): Placed[][] {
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
      }
      pages[pages.length - 1].push({ line, y });
      y += line.lh;
    }
  }
  return pages;
}

function frame(ctx: CanvasRenderingContext2D, mark: HTMLImageElement, details: LetterheadDetails, page: number, pages: number, refNo?: string) {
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

  // Heading: mark, party name in English and Telugu, proposed-party line.
  ctx.save();
  roundRect(ctx, LEFT, 140, 250, 250, 30);
  ctx.clip();
  ctx.drawImage(mark, LEFT, 140, 250, 250);
  ctx.restore();
  const tx = LEFT + 300;
  ctx.fillStyle = c.teal900;
  ctx.font = `700 96px ${SERIF}`;
  ctx.letterSpacing = "3px";
  ctx.fillText("PRAJA VISHWAS PARTY", tx, 245);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = c.gold600;
  ctx.font = `600 66px ${TELUGU_SERIF}`;
  ctx.fillText("ప్రజా విశ్వాస్ పార్టీ", tx, 336);
  ctx.fillStyle = c.muted;
  ctx.font = `500 34px ${SANS}`;
  ctx.fillText("Proposed party · Registration pending with the Election Commission of India", tx, 392);

  // Rules under the heading.
  ctx.fillStyle = c.gold500;
  ctx.fillRect(LEFT, 452, WIDTH, 10);
  ctx.fillStyle = c.teal800;
  ctx.fillRect(LEFT, 470, WIDTH, 4);

  if (page > 1 && refNo) {
    ctx.fillStyle = c.muted;
    ctx.font = `500 34px ${SANS}`;
    ctx.fillText(`Ref: ${refNo} (continued)`, LEFT, 540);
  }

  // Foot: contact lines, page number, flag stripe.
  ctx.fillStyle = c.teal800;
  ctx.fillRect(LEFT, H - 270, WIDTH, 4);
  const contact = [details.phone && `Phone: ${details.phone}`, details.email && `Email: ${details.email}`, details.website || "praja-vishwas-party.vercel.app"].filter(Boolean).join("   ·   ");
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
  ctx.fillText(contact, W / 2, fy);
  ctx.textAlign = "left";
  if (pages > 1) {
    ctx.fillStyle = c.muted;
    ctx.font = `500 30px ${SANS}`;
    ctx.textAlign = "right";
    ctx.fillText(`Page ${page} of ${pages}`, RIGHT, H - 292);
    ctx.textAlign = "left";
  }
  ctx.fillStyle = c.gold500;
  ctx.fillRect(0, H - 48, W, 14);
  ctx.fillStyle = c.teal800;
  ctx.fillRect(0, H - 34, W, 34);
}

/** Draws the letter. Returns one canvas per page. scale 1 = 300 dots per inch. */
export async function renderLetter(letter: LetterText, details: LetterheadDetails, scale = 1, reuse: HTMLCanvasElement[] = []) {
  await ensureFonts();
  const mark = await loadImage("/brand/mark.png");
  const measure = document.createElement("canvas").getContext("2d")!;
  const pages = paginate(flow(measure, letter));
  return pages.map((placed, i) => {
    const canvas = reuse[i] ?? document.createElement("canvas");
    canvas.width = Math.round(A4.w * scale);
    canvas.height = Math.round(A4.h * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    frame(ctx, mark, details, i + 1, pages.length, letter.refNo);
    for (const { line, y } of placed) {
      ctx.font = line.font;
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
