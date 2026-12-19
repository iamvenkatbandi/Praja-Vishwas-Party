import type { AppSubmission, LetterheadDetails } from "@/lib/types";
import { SANS, SERIF, colors as c, ensureFonts, loadImage, wrap } from "./canvas";
import { A4, LEFT, WIDTH, frame, paginate, type Group, type Line } from "./letterhead";

/*
 * An application sent through a control-room form, laid out as a printed application form on the
 * party letterhead (A4, 300 dpi): a title band, the application number and date in boxes, the
 * answers in a bordered two-column table, the declaration with a ticked box, and a box for office use.
 * Drawn on canvas like the letters, so Telugu answers are shaped correctly in the PDF.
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

function flow(ctx: CanvasRenderingContext2D, s: AppSubmission): Group[] {
  const groups: Group[] = [];
  const measure = (t: string, font: string, w: number) => {
    ctx.font = font;
    return wrap(ctx, t, w);
  };

  // Title band.
  const titleLines = measure(s.formTitle, `700 58px ${SERIF}`, WIDTH - 120);
  const bandH = 90 + titleLines.length * 76 + 50;
  groups.push({
    gap: 0,
    lines: [{
      text: "", font: ANS, lh: bandH,
      paint: (g, y) => {
        g.fillStyle = c.teal800;
        g.fillRect(LEFT, y, WIDTH, bandH);
        g.fillStyle = c.gold500;
        g.fillRect(LEFT, y + bandH - 10, WIDTH, 10);
        g.textAlign = "center";
        g.font = `600 34px ${SANS}`;
        g.fillStyle = c.gold400;
        g.letterSpacing = "8px";
        g.fillText("APPLICATION FORM", A4.w / 2, y + 70);
        g.letterSpacing = "0px";
        g.font = `700 58px ${SERIF}`;
        g.fillStyle = "#fff";
        titleLines.forEach((l, i) => g.fillText(l, A4.w / 2, y + 140 + i * 76));
        g.textAlign = "left";
      },
    }],
  });

  // Application number, date received and how it came in, in three boxes.
  const meta = [["Application No.", s.refNo], ["Date received", when(s.createdAt)], ["Received through", "Party website"]];
  groups.push({
    gap: 40,
    lines: [{
      text: "", font: ANS, lh: 150,
      paint: (g, y) => {
        const w = WIDTH / 3;
        meta.forEach(([k, v], i) => {
          const x = LEFT + i * w;
          box(g, x, y, w, 150, i === 0 ? c.gold100 : "#fff");
          g.font = `600 28px ${SANS}`;
          g.fillStyle = c.muted;
          g.letterSpacing = "2px";
          g.fillText(k.toUpperCase(), x + PAD, y + 52);
          g.letterSpacing = "0px";
          g.font = i === 0 ? `700 46px ${SANS}` : `600 38px ${SANS}`;
          g.fillStyle = c.ink;
          g.fillText(v, x + PAD, y + 112);
        });
      },
    }],
  });

  const section = (title: string, gap = 60): Group => ({
    gap,
    keep: true,
    lines: [{
      text: "", font: ANS, lh: 84,
      paint: (g, y) => {
        g.font = `700 40px ${SERIF}`;
        g.fillStyle = c.teal900;
        g.fillText(title, LEFT, y + 50);
        g.fillStyle = c.gold500;
        g.fillRect(LEFT, y + 70, 160, 6);
      },
    }],
  });

  // The answers.
  groups.push(section("Applicant's details"));
  const ansW = WIDTH - LABEL_W - PAD * 2;
  s.answers.forEach((a, i) => {
    const label = measure(`${i + 1}. ${a.label}`, LBL, LABEL_W - PAD * 2);
    const raw = fmtAnswer(a);
    const long = a.type === "textarea" || measure(raw, ANS, ansW).length > 3;
    if (!long) {
      const ans = raw ? measure(raw, ANS, ansW) : ["—"];
      const h = Math.max(label.length, ans.length) * LH + PAD * 2;
      groups.push({
        gap: 0,
        lines: [{
          text: "", font: ANS, lh: h,
          paint: (g, y) => {
            box(g, LEFT, y, LABEL_W, h, c.teal50);
            box(g, LEFT + LABEL_W, y, WIDTH - LABEL_W, h, "#fff");
            text(g, label, LBL, c.teal900, LEFT + PAD, y);
            text(g, ans, ANS, raw ? c.ink : c.muted, LEFT + LABEL_W + PAD, y);
          },
        }],
      });
      return;
    }
    // A long answer: the question across the full width, then the answer under it; it may run on to the next page.
    const qFull = measure(`${i + 1}. ${a.label}`, LBL, WIDTH - PAD * 2);
    const ans = raw ? measure(raw, ANS, WIDTH - PAD * 2) : ["—"];
    const qh = qFull.length * LH + PAD * 2;
    const chunks: string[][] = [];
    for (let k = 0; k < ans.length; k += 8) chunks.push(ans.slice(k, k + 8));
    const answerRow = (ls: string[], last: boolean, first: boolean): Line => {
      const h = ls.length * LH + (first ? PAD : 0) + (last ? PAD : 0);
      return {
        text: "", font: ANS, lh: h,
        paint: (g, y) => {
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
        },
      };
    };
    groups.push({
      gap: 0,
      keep: true,
      lines: [
        { text: "", font: ANS, lh: qh, paint: (g, y) => { box(g, LEFT, y, WIDTH, qh, c.teal50); text(g, qFull, LBL, c.teal900, LEFT + PAD, y); } },
        answerRow(chunks[0], chunks.length === 1, true),
      ],
    });
    chunks.slice(1).forEach((ch, k) => groups.push({ gap: 0, lines: [answerRow(ch, k === chunks.length - 2, false)] }));
  });

  // Declaration.
  const decl = measure(
    "I confirm that the details given in this application are true and complete, and I agree that Praja Vishwas Party may use them to review my application and to contact me.",
    `400 38px ${SANS}`,
    WIDTH - PAD * 2 - 110,
  );
  const dh = decl.length * 54 + PAD * 2 + 110;
  const name = (s.answers.find((x) => /name|పేరు/i.test(x.label) && typeof x.value === "string" && x.value)?.value as string) || "";
  groups.push(section("Declaration"));
  groups.push({
    gap: 0,
    keep: true,
    lines: [{
      text: "", font: ANS, lh: dh,
      paint: (g, y) => {
        box(g, LEFT, y, WIDTH, dh, "#fff");
        tick(g, LEFT + PAD + 10, y + PAD + 14, 56, true);
        text(g, decl, `400 38px ${SANS}`, c.ink, LEFT + PAD + 110, y, 54);
        const by = y + dh - 50;
        g.font = `600 32px ${SANS}`;
        g.fillStyle = c.muted;
        g.fillText(`Agreed online on ${when(s.consentAt)}`, LEFT + PAD + 110, by);
        if (name) {
          g.textAlign = "right";
          g.fillStyle = c.ink;
          g.fillText(`Applicant: ${name}`, LEFT + WIDTH - PAD, by);
          g.textAlign = "left";
        }
      },
    }],
  });

  // For office use: blank lines to fill in by hand.
  const office = ["Reviewed by", "Decision", "Remarks", "", "Signature and date"];
  const rowH = 96;
  const oh = office.length * rowH + PAD;
  groups.push(section("For office use only"));
  groups.push({
    gap: 0,
    keep: true,
    lines: [{
      text: "", font: ANS, lh: oh,
      paint: (g, y) => {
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
          g.strokeStyle = c.muted;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(LEFT + 420, ly);
          g.lineTo(LEFT + WIDTH - PAD, ly);
          g.stroke();
        });
      },
    }],
  });
  return groups;
}

/** Draws the application. Returns one canvas per page. scale 1 = 300 dots per inch. */
export async function renderApplication(s: AppSubmission, details: LetterheadDetails, scale = 1) {
  await ensureFonts();
  const mark = await loadImage("/brand/mark.png");
  const measure = document.createElement("canvas").getContext("2d")!;
  const pages = paginate(flow(measure, s));
  return pages.map((placed, i) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(A4.w * scale);
    canvas.height = Math.round(A4.h * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    frame(ctx, mark, details, i + 1, pages.length, s.refNo, { proposedLine: false, websiteLine: false });
    for (const { line, y } of placed) line.paint?.(ctx, y);
    return canvas;
  });
}
