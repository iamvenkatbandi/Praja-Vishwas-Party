/* Marigold garlands and petals for the greetings, drawn on the canvas so that they are sharp at every size. */

type Ctx = CanvasRenderingContext2D;

/** Always the same row of numbers from 0 to 1 for the same seed, so that a picture looks the same each time it is drawn. */
export function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SIZE = 220; // of the ready-made flowers
const flowers = new Map<string, HTMLCanvasElement>();

function flower(hue: number, variant: number) {
  const key = `${hue}:${variant}`;
  const hit = flowers.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = cv.height = SIZE;
  const ctx = cv.getContext("2d")!;
  const rnd = seeded(hue * 31 + variant * 977);
  const R = SIZE * 0.46;
  ctx.translate(SIZE / 2, SIZE / 2);
  ctx.fillStyle = `hsl(${hue - 10} 95% 32%)`;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.82, 0, Math.PI * 2);
  ctx.fill();
  const rings = 8;
  for (let ring = 0; ring < rings; ring++) {
    const k = 1 - ring / rings; // 1 on the outside
    const n = Math.round(6 + 17 * k);
    const turn = rnd() * Math.PI;
    for (let i = 0; i < n; i++) {
      const at = turn + (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.22;
      const far = R * 0.76 * k * (0.93 + rnd() * 0.12);
      const long = R * (0.17 + 0.08 * k);
      const wide = long * (0.72 + rnd() * 0.25);
      ctx.save();
      ctx.rotate(at);
      ctx.translate(far, 0);
      ctx.rotate((rnd() - 0.5) * 0.5);
      // Dark at the foot of the petal, light at its frilled edge; the light comes from above on the left.
      const lit = 6 * Math.cos(at + Math.PI * 0.75);
      const g = ctx.createLinearGradient(-long, 0, long, 0);
      g.addColorStop(0, `hsl(${hue - 12} 96% ${30 + lit}%)`);
      g.addColorStop(0.55, `hsl(${hue - 2} 98% ${47 + lit + rnd() * 4}%)`);
      g.addColorStop(1, `hsl(${hue + 6} 100% ${59 + lit + rnd() * 5}%)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-long, 0);
      ctx.bezierCurveTo(-long * 0.4, -wide * 1.1, long * 0.5, -wide * 1.15, long * 0.9, -wide * 0.55);
      ctx.quadraticCurveTo(long * 0.78, -wide * 0.25, long * 1.04, 0);
      ctx.quadraticCurveTo(long * 0.78, wide * 0.25, long * 0.9, wide * 0.55);
      ctx.bezierCurveTo(long * 0.5, wide * 1.15, -long * 0.4, wide * 1.1, -long, 0);
      ctx.fill();
      ctx.restore();
    }
  }
  flowers.set(key, cv);
  return cv;
}

const ORANGE = 28;
const YELLOW = 44;

export function marigold(ctx: Ctx, x: number, y: number, size: number, kind: "orange" | "yellow", variant = 0) {
  ctx.save();
  ctx.shadowColor = "rgba(3,22,23,.45)";
  ctx.shadowBlur = size * 0.16;
  ctx.shadowOffsetY = size * 0.08;
  ctx.translate(x, y);
  ctx.rotate(variant * 1.3);
  ctx.drawImage(flower(kind === "orange" ? ORANGE : YELLOW, variant % 4), -size / 2, -size / 2, size, size);
  ctx.restore();
}

/** A mango leaf that hangs from x, y. */
export function leaf(ctx: Ctx, x: number, y: number, long: number, turn = 0) {
  const w = long * 0.17;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.shadowColor = "rgba(3,22,23,.4)";
  ctx.shadowBlur = long * 0.08;
  ctx.shadowOffsetY = long * 0.04;
  const g = ctx.createLinearGradient(-w, 0, w, 0);
  g.addColorStop(0, "#2f7d32");
  g.addColorStop(0.49, "#4fa03c");
  g.addColorStop(0.51, "#236b2b");
  g.addColorStop(1, "#1a5524");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-w * 1.5, long * 0.25, -w * 1.1, long * 0.7, 0, long);
  ctx.bezierCurveTo(w * 1.1, long * 0.7, w * 1.5, long * 0.25, 0, 0);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(214,236,170,.55)";
  ctx.lineWidth = Math.max(1, long * 0.012);
  ctx.beginPath();
  ctx.moveTo(0, long * 0.03);
  ctx.lineTo(0, long * 0.94);
  ctx.stroke();
  ctx.restore();
}

/** A doorway garland across the top: hanging bows of flowers, with mango leaves and a short string where they meet. */
export function garland(ctx: Ctx, width: number, bows: number, size: number, sag: number) {
  const span = width / bows;
  const step = size * 0.62;
  for (let b = 0; b <= bows; b++) for (const t of [-0.42, 0.42, 0]) leaf(ctx, b * span, size * 0.1, size * 2.5, t);
  for (let b = 0; b < bows; b++) {
    const length = span + (8 * sag * sag) / (3 * span);
    const n = Math.max(3, Math.round(length / step));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      marigold(ctx, (b + t) * span, size * 0.12 + 4 * sag * t * (1 - t), size, (i + b) % 2 ? "yellow" : "orange", i + b);
    }
  }
  for (let b = 0; b <= bows; b++) {
    const edge = b === 0 || b === bows;
    const n = edge ? 5 : 2;
    for (let i = 0; i < n; i++) marigold(ctx, b * span, size * 0.2 + i * step * 1.08, size * (1 - i * 0.05), i % 2 ? "yellow" : "orange", i + b);
  }
}

/** Loose petals, thrown over the part of the picture that `where` accepts. */
export function petals(ctx: Ctx, w: number, h: number, count: number, seed: number, where: (x: number, y: number) => boolean) {
  const rnd = seeded(seed);
  for (let i = 0, tries = 0; i < count && tries < count * 40; tries++) {
    const [x, y, turn, size, tone] = [rnd() * w, rnd() * h, rnd() * Math.PI * 2, 12 + rnd() * 17, rnd()];
    if (!where(x, y)) continue;
    i++;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(1, 0.45 + tone * 0.4);
    const g = ctx.createLinearGradient(-size, 0, size, 0);
    g.addColorStop(0, tone > 0.5 ? "#c25c06" : "#d98a00");
    g.addColorStop(1, tone > 0.5 ? "#ff9d2e" : "#ffd04a");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-size, 0);
    ctx.bezierCurveTo(-size * 0.3, -size * 0.8, size * 0.8, -size * 0.75, size, 0);
    ctx.bezierCurveTo(size * 0.8, size * 0.75, -size * 0.3, size * 0.8, -size, 0);
    ctx.fill();
    ctx.restore();
  }
}
