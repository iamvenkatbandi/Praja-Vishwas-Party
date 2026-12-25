import { useRef } from "react";
import { cx } from "../ui";
import type { Engine } from "./engine";
import { H, W, type Box, type Scene } from "./types";

const corners = ["nw", "ne", "sw", "se"] as const;
const pct = (n: number, of: number) => `${(n / of) * 100}%`;
const MIN = 60;
/** Sticks to the edges and the middle of the picture when close to them. */
const snap = (at: number, size: number, whole: number) => [0, (whole - size) / 2, whole - size].find((x) => Math.abs(at - x) < 16) ?? at;

/** The preview picture. The chosen source has a frame: drag it to move it, drag a corner to change its size. */
export default function Preview({ engine, scene, selected, onSelect, onBox }: { engine: Engine; scene: Scene; selected: string; onSelect: (id: string) => void; onBox: (id: string, box: Box) => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const s = scene.sources.find((x) => x.id === selected && !x.hidden);

  const drag = (e: React.PointerEvent, id: string, from: Box, corner?: (typeof corners)[number]) => {
    e.preventDefault();
    const k = W / frame.current!.clientWidth;
    const [x0, y0] = [e.clientX, e.clientY];
    const ratio = from.w / from.h;
    const move = (m: PointerEvent) => {
      const [dx, dy] = [(m.clientX - x0) * k, (m.clientY - y0) * k];
      if (Math.abs(dx) + Math.abs(dy) < 3) return;
      if (!corner) return onBox(id, { ...from, x: Math.round(snap(from.x + dx, from.w, W)), y: Math.round(snap(from.y + dy, from.h, H)) });
      let w = Math.max(MIN, from.w + (corner.includes("e") ? dx : -dx));
      let h = Math.max(MIN, from.h + (corner.includes("s") ? dy : -dy));
      if (m.shiftKey) [w, h] = w / h > ratio ? [w, w / ratio] : [h * ratio, h];
      onBox(id, {
        w: Math.round(w),
        h: Math.round(h),
        x: Math.round(corner.includes("w") ? from.x + from.w - w : from.x),
        y: Math.round(corner.includes("n") ? from.y + from.h - h : from.y),
      });
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  const down = (e: React.PointerEvent) => {
    const r = frame.current!.getBoundingClientRect();
    const [x, y] = [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
    const hit = [...scene.sources].reverse().find((o) => !o.hidden && x >= o.box.x && x <= o.box.x + o.box.w && y >= o.box.y && y <= o.box.y + o.box.h);
    onSelect(hit?.id ?? "");
    if (hit) drag(e, hit.id, hit.box);
  };

  return (
    <div ref={frame} onPointerDown={down} className="relative aspect-video touch-none overflow-hidden rounded-md bg-black">
      <canvas ref={(c) => engine.attach("preview", c)} width={960} height={540} className="h-full w-full" aria-label={`Preview of ${scene.name}`} role="img" />
      {s && (
        <div className="absolute cursor-move border-2 border-gold-500" style={{ left: pct(s.box.x, W), top: pct(s.box.y, H), width: pct(s.box.w, W), height: pct(s.box.h, H) }}>
          {corners.map((c) => (
            <span
              key={c}
              onPointerDown={(e) => {
                e.stopPropagation();
                drag(e, s.id, s.box, c);
              }}
              className={cx("absolute h-3.5 w-3.5 rounded-sm border border-teal-900 bg-gold-500", c.includes("n") ? "top-0" : "bottom-0", c.includes("w") ? "left-0" : "right-0", c === "nw" || c === "se" ? "cursor-nwse-resize" : "cursor-nesw-resize")}
            />
          ))}
        </div>
      )}
    </div>
  );
}
