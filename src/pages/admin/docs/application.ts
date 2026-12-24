import type { AppForm, AppSubmission, FormField, LetterheadDetails } from "@/lib/types";
import { SANS, SERIF, colors as c, ensureFonts, loadImage, wrap } from "./canvas";
import { A4, LEFT, WIDTH, frame, paginate, type Group, type Line } from "./letterhead";

/*
 * Application forms on the party letterhead (A4, 300 dpi), drawn on canvas like the letters so Telugu is
 * shaped correctly. Two documents share one look:
 *  - renderApplication: a received application, with its answers filled in.
 *  - renderBlankForm: the empty paper form of a published form, to print and fill in by hand.
 * Both have a title band, boxes for the application number and date, a bordered two-column table,
 * the declaration and a box for office use.
 */

const LABEL_W = 760; // the question column
const PAD = 26;
const LBL = `600 36px ${SANS}`;
const ANS = `400 40px ${SANS}`;
const LH = 56;
const BORDER = 3;

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function fmtAnswer(a: AppSubmission["answers"][number]) {
  if (Array.isArray(a.value)) return a.value.join(", ");
  if (a.type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(a.value))
    return new Date(`${a.value}T00:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  return a.value;
}

/** The printed words of a blank form around its questions. */
export interface BlankWords {
  kicker: string;
  meta: string[];
  intro: string;
  details: string;
  tickAll: string;
  tickOne: string;
  declarationTitle: string;
  declaration: string;
  placeDate: string;
  signature: string;
  officeUse: boolean;
}

const applicationWords: BlankWords = {
  kicker: "APPLICATION FORM",
  meta: ["Application No.", "Date received", "Received by"],
  intro: "Please write clearly in capital letters or in Telugu. Questions marked * must be answered. Tick one box where it says pick one.",
  details: "Applicant's details",
  tickAll: "tick all that apply",
  tickOne: "tick one",
  declarationTitle: "Declaration",
  declaration: "I confirm that the details given in this application are true and complete, and I agree that Praja Vishwas Party may use them to review my application and to contact me.",
  placeDate: "Place and date",
  signature: "Signature of applicant",
  officeUse: true,
};

/** Letters are spread out in headings, but never Telugu ones, where that would break the words up. */
const spread = (t: string, px: number) => (/[\u0c00-\u0c7f]/.test(t) ? "0px" : `${px}px`);

const box = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, stroke = c.line) => {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  g.strokeStyle = stroke;
  g.lineWidth = BORDER;
  g.strokeRect(x, y, w, h);
};
const text = (g: CanvasRenderingContext2D, lines: string[], font: string, color: string, x: number, y: number, lh = LH) => {
  g.font = font;
  g.fillStyle = color;
  g.textAlign = "left";
  lines.forEach((l, i) => g.fillText(l, x, y + PAD + i * lh + lh * 0.72));
};
const tick = (g: CanvasRenderingContext2D, x: number, y: number, s: number, checked: boolean) => {
  g.strokeStyle = c.teal800;
  g.lineWidth = 5;
  g.strokeRect(x, y, s, s);
  if (!checked) return;
  g.beginPath();
  g.moveTo(x + s * 0.2, y + s * 0.52);
  g.lineTo(x + s * 0.42, y + s * 0.74);
  g.lineTo(x + s * 0.82, y + s * 0.26);
  g.lineWidth = 7;
  g.stroke();
};
const rule = (g: CanvasRenderingContext2D, x1: number, x2: number, y: number) => {
  g.strokeStyle = c.muted;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x1, y);
  g.lineTo(x2, y);
  g.stroke();
};
const row = (h: number, paint: Line["paint"]): Line => ({ text: "", font: ANS, lh: h, paint });

/** Builds the page parts with a canvas for measuring text. */
function parts(ctx: CanvasRenderingContext2D) {
  const measure = (t: string, font: string, w: number) => {
    ctx.font = font;
    return wrap(ctx, t, w);
  };

  const titleBand = (title: string, kicker = "APPLICATION FORM"): Group => {
    const titleLines = measure(title, `700 58px ${SERIF}`, WIDTH - 120);
    const h = 90 + titleLines.length * 76 + 50;
    return {
      gap: 0,
      lines: [row(h, (g, y) => {
        g.fillStyle = c.teal800;
        g.fillRect(LEFT, y, WIDTH, h);
        g.fillStyle = c.gold500;
        g.fillRect(LEFT, y + h - 10, WIDTH, 10);
        g.textAlign = "center";
        g.font = `600 34px ${SANS}`;
        g.fillStyle = c.gold400;
        g.letterSpacing = spread(kicker, 8);
        g.fillText(kicker, A4.w / 2, y + 70);
        g.letterSpacing = "0px";
        g.font = `700 58px ${SERIF}`;
        g.fillStyle = "#fff";
        titleLines.forEach((l, i) => g.fillText(l, A4.w / 2, y + 140 + i * 76));
        g.textAlign = "left";
      })],
    };
  };

  /** Three boxes side by side. An empty value leaves room to write by hand. */
  const metaBoxes = (meta: string[][], gap = 40): Group => ({
    gap,
    lines: [row(150, (g, y) => {
      const w = WIDTH / meta.length;
      meta.forEach(([k, v], i) => {
        const x = LEFT + i * w;
        box(g, x, y, w, 150, i === 0 ? c.gold100 : "#fff");
        g.font = `600 28px ${SANS}`;
        g.fillStyle = c.muted;
        g.letterSpacing = spread(k, 2);
        g.fillText(k.toUpperCase(), x + PAD, y + 52);
        g.letterSpacing = "0px";
        if (!v) return;
        g.font = i === 0 ? `700 46px ${SANS}` : `600 38px ${SANS}`;
        g.fillStyle = c.ink;
        g.fillText(v, x + PAD, y + 112);
      });
    })],
  });

  const section = (title: string, gap = 60): Group => ({
    gap,
    keep: true,
    lines: [row(84, (g, y) => {
      g.font = `700 40px ${SERIF}`;
      g.fillStyle = c.teal900;
      g.fillText(title, LEFT, y + 50);
      g.fillStyle = c.gold500;
      g.fillRect(LEFT, y + 70, 160, 6);
    })],
  });

  /** A heading and the box under it, always on the same page. */
  const withHeading = (title: string, content: Line): Group => {
    const s = section(title);
    return { ...s, lines: [...s.lines, content] };
  };

  /** A short question and its answer side by side. */
  const pairRow = (label: string, answer: string[], answerColor: string, minH = 0): Group => {
    const ls = measure(label, LBL, LABEL_W - PAD * 2);
    const h = Math.max(minH, Math.max(ls.length, answer.length) * LH + PAD * 2);
    return {
      gap: 0,
      lines: [row(h, (g, y) => {
        box(g, LEFT, y, LABEL_W, h, c.teal50);
        box(g, LEFT + LABEL_W, y, WIDTH - LABEL_W, h, "#fff");
        text(g, ls, LBL, c.teal900, LEFT + PAD, y);
        text(g, answer, ANS, answerColor, LEFT + LABEL_W + PAD, y);
      })],
    };
  };

  /** A question across the full width, with what goes under it painted by body. */
  const fullRow = (label: string, bodyH: number, body: (g: CanvasRenderingContext2D, y: number) => void): Group => {
    const ls = measure(label, LBL, WIDTH - PAD * 2);
    const qh = ls.length * LH + PAD * 2;
    return {
      gap: 0,
      keep: true,
      lines: [
        row(qh, (g, y) => { box(g, LEFT, y, WIDTH, qh, c.teal50); text(g, ls, LBL, c.teal900, LEFT + PAD, y); }),
        row(bodyH, (g, y) => { box(g, LEFT, y, WIDTH, bodyH, "#fff"); body(g, y); }),
      ],
    };
  };

  /** The declaration box. Filled: ticked, with when it was agreed. Blank: an empty box and lines to sign. */
  const declaration = (filled: { note: string; name: string; text?: string; who?: string } | null, w: BlankWords = applicationWords): Group[] => {
    const decl = measure(filled?.text || w.declaration, `400 38px ${SANS}`, WIDTH - PAD * 2 - 110);
    const dh = decl.length * 54 + PAD * 2 + (filled ? 110 : 190);
    return [withHeading(filled ? "Declaration" : w.declarationTitle, row(dh, (g, y) => {
        box(g, LEFT, y, WIDTH, dh, "#fff");
        tick(g, LEFT + PAD + 10, y + PAD + 14, 56, !!filled);
        text(g, decl, `400 38px ${SANS}`, c.ink, LEFT + PAD + 110, y, 54);
        const by = y + dh - 50;
        g.font = `600 32px ${SANS}`;
        if (filled) {
          g.fillStyle = c.muted;
          g.fillText(filled.note, LEFT + PAD + 110, by);
          if (filled.name) {
            g.textAlign = "right";
            g.fillStyle = c.ink;
            g.fillText(`${filled.who || "Applicant"}: ${filled.name}`, LEFT + WIDTH - PAD, by);
            g.textAlign = "left";
          }
          return;
        }
        const mid = LEFT + WIDTH / 2;
        g.fillStyle = c.teal900;
        g.fillText(w.placeDate, LEFT + PAD + 110, by);
        rule(g, LEFT + PAD + 380, mid - 60, by + 6);
        g.fillText(w.signature, mid, by);
        rule(g, mid + 380, LEFT + WIDTH - PAD, by + 6);
      }))];
  };

  const officeUse = (): Group[] => {
    const office = ["Received by", "Decision", "Remarks", "", "Signature and date"];
    const rowH = 96;
    const oh = office.length * rowH + PAD;
    return [withHeading("For office use only", row(oh, (g, y) => {
        box(g, LEFT, y, WIDTH, oh, c.teal50);
        office.forEach((k, i) => {
          const ly = y + PAD + (i + 1) * rowH - 24;
          g.font = `600 34px ${SANS}`;
          g.fillStyle = c.teal900;
          if (k) g.fillText(k, LEFT + PAD, ly - 6);
          if (k === "Decision") {
            ["Selected", "Shortlisted", "Not selected", "On hold"].forEach((d, j) => {
              const x = LEFT + 420 + j * 400;
              tick(g, x, ly - 44, 44, false);
              g.font = `400 34px ${SANS}`;
              g.fillStyle = c.ink;
              g.fillText(d, x + 64, ly - 8);
            });
            return;
          }
          rule(g, LEFT + 420, LEFT + WIDTH - PAD, ly);
        });
      }))];
  };

  return { measure, titleBand, metaBoxes, section, pairRow, fullRow, declaration, officeUse };
}

function applicationFlow(ctx: CanvasRenderingContext2D, s: AppSubmission): Group[] {
  const p = parts(ctx);
  const paper = s.source === "paper";
  const groups: Group[] = [
    p.titleBand(s.formTitle, s.skillsForm ? "INFORMATION FORM" : undefined),
    p.metaBoxes([[s.skillsForm ? "Form No." : "Application No.", s.refNo], ["Date received", when(s.createdAt)], ["Received through", paper ? "Paper form" : "Party website"]]),
    p.section(s.skillsForm ? "Details" : "Applicant's details"),
  ];
  const ansW = WIDTH - LABEL_W - PAD * 2;
  s.answers.forEach((a, i) => {
    const label = `${i + 1}. ${a.label}`;
    const raw = fmtAnswer(a);
    const long = a.type === "textarea" || p.measure(raw, ANS, ansW).length > 3;
    if (!long) {
      groups.push(p.pairRow(label, raw ? p.measure(raw, ANS, ansW) : ["—"], raw ? c.ink : c.muted));
      return;
    }
    // A long answer: the question across the full width, then the answer under it; it may run on to the next page.
    const ans = raw ? p.measure(raw, ANS, WIDTH - PAD * 2) : ["—"];
    const chunks: string[][] = [];
    for (let k = 0; k < ans.length; k += 8) chunks.push(ans.slice(k, k + 8));
    const answerRow = (ls: string[], first: boolean, last: boolean): Line => {
      const h = ls.length * LH + (first ? PAD : 0) + (last ? PAD : 0);
      return row(h, (g, y) => {
        g.fillStyle = "#fff";
        g.fillRect(LEFT, y, WIDTH, h);
        g.strokeStyle = c.line;
        g.lineWidth = BORDER;
        g.beginPath();
        g.moveTo(LEFT, y); g.lineTo(LEFT, y + h);
        g.moveTo(LEFT + WIDTH, y); g.lineTo(LEFT + WIDTH, y + h);
        if (last) { g.moveTo(LEFT, y + h); g.lineTo(LEFT + WIDTH, y + h); }
        g.stroke();
        text(g, ls, ANS, raw ? c.ink : c.muted, LEFT + PAD, y - (first ? 0 : PAD));
      });
    };
    const q = p.fullRow(label, 0, () => {});
    groups.push({ gap: 0, keep: true, lines: [q.lines[0], answerRow(chunks[0], true, chunks.length === 1)] });
    chunks.slice(1).forEach((ch, k) => groups.push({ gap: 0, lines: [answerRow(ch, false, k === chunks.length - 2)] }));
  });
  const name = (s.answers.find((x) => /name|పేరు/i.test(x.label) && typeof x.value === "string" && x.value)?.value as string) || "";
  const note = paper
    ? `Signed on the paper form${s.enteredBy ? ` · entered by ${s.enteredBy}` : ""} on ${when(s.consentAt)}`
    : `Agreed online on ${when(s.consentAt)}`;
  groups.push(...p.declaration({ note, name, text: s.declaration, who: s.skillsForm ? "Name" : undefined }), ...(s.skillsForm ? [] : p.officeUse()));
  return groups;
}

/** Room to write each kind of answer by hand. */
function blankFlow(ctx: CanvasRenderingContext2D, form: Pick<AppForm, "title" | "description" | "fields">, w: BlankWords): Group[] {
  const p = parts(ctx);
  const groups: Group[] = [p.titleBand(form.title, w.kicker), p.metaBoxes(w.meta.map((k) => [k, ""]))];
  const intro = [form.description?.trim(), w.intro]
    .filter(Boolean)
    .join("\n\n");
  const introLines = p.measure(intro, `400 36px ${SANS}`, WIDTH);
  groups.push({ gap: 40, lines: introLines.map((t) => ({ text: "", font: ANS, lh: 52, paint: (g, y) => { g.font = `400 36px ${SANS}`; g.fillStyle = c.muted; g.fillText(t, LEFT, y + 38); } })) });
  groups.push(p.section(w.details));
  form.fields.forEach((f: FormField, i) => {
    const label = `${i + 1}. ${f.label}${f.required ? " *" : ""}`;
    const hint = f.type === "checkboxes" ? ` (${w.tickAll})` : f.type === "radio" || f.type === "select" ? ` (${w.tickOne})` : "";
    if (f.options?.length && (f.type === "radio" || f.type === "select" || f.type === "checkboxes")) {
      const opts = f.options;
      const perRow = opts.every((o) => o.length <= 22) ? 3 : 2;
      const colW = (WIDTH - PAD * 2) / perRow;
      const optLines = opts.map((o) => p.measure(o, `400 38px ${SANS}`, colW - 90));
      const rows: number[][] = [];
      for (let k = 0; k < opts.length; k += perRow) rows.push(opts.slice(k, k + perRow).map((_, j) => k + j));
      const rowHs = rows.map((r) => Math.max(...r.map((k) => optLines[k].length)) * 52 + 30);
      const bodyH = rowHs.reduce((a, b) => a + b, 0) + PAD * 2;
      groups.push(p.fullRow(label + hint, bodyH, (g, y) => {
        let yy = y + PAD;
        rows.forEach((r, ri) => {
          r.forEach((k, j) => {
            const x = LEFT + PAD + j * colW;
            tick(g, x, yy + 6, 44, false);
            text(g, optLines[k], `400 38px ${SANS}`, c.ink, x + 70, yy - PAD - 4, 52);
          });
          yy += rowHs[ri];
        });
      }));
      return;
    }
    if (f.type === "textarea") {
      const n = 6;
      groups.push(p.fullRow(label, n * 84 + PAD, (g, y) => {
        for (let k = 1; k <= n; k++) rule(g, LEFT + PAD, LEFT + WIDTH - PAD, y + k * 84);
      }));
      return;
    }
    const sample = f.type === "date" ? ["DD / MM / YYYY"] : f.type === "phone" ? ["+91"] : [];
    groups.push(p.pairRow(label, sample, c.line, 128));
  });
  groups.push(...p.declaration(null, w), ...(w.officeUse ? p.officeUse() : []));
  return groups;
}

async function draw(groups: (ctx: CanvasRenderingContext2D) => Group[], details: LetterheadDetails, scale: number, refNo?: string) {
  await ensureFonts();
  const mark = await loadImage("/brand/mark.png");
  const measure = document.createElement("canvas").getContext("2d")!;
  const pages = paginate(groups(measure));
  return pages.map((placed, i) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(A4.w * scale);
    canvas.height = Math.round(A4.h * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    frame(ctx, mark, details, i + 1, pages.length, refNo, { statusLine: false, websiteLine: false });
    for (const { line, y } of placed) line.paint?.(ctx, y);
    return canvas;
  });
}

/** Draws a received application. Returns one canvas per page. scale 1 = 300 dots per inch. */
export function renderApplication(s: AppSubmission, details: LetterheadDetails, scale = 1) {
  return draw((ctx) => applicationFlow(ctx, s), details, scale, s.refNo);
}

/** Draws the empty paper form, to print and fill in by hand. */
export function renderBlankForm(form: Pick<AppForm, "title" | "description" | "fields">, details: LetterheadDetails, scale = 1, words = applicationWords) {
  return draw((ctx) => blankFlow(ctx, form, words), details, scale);
}
