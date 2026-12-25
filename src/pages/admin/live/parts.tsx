import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { cx } from "../ui";
import type { Engine } from "./engine";
import type { Source } from "./types";

export const small = "!min-h-8 !px-2.5 !py-1 !text-[13px]";

/** A square button with only an icon. */
export function IconButton({ label, onClick, disabled, on, children }: { label: string; onClick: () => void; disabled?: boolean; on?: boolean; children: ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={on} disabled={disabled} onClick={onClick} className={cx("grid h-8 w-8 shrink-0 place-items-center rounded-md transition-colors disabled:opacity-35", on ? "bg-teal-100 text-teal-900" : "text-muted hover:bg-teal-50 hover:text-ink")}>
      {children}
    </button>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-[13px] font-medium text-ink">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}

/** Next and back for slides, play and pause for a video. They act on the live picture at once when the source is in it. */
export function MediaControls({ source: s, engine, onSlide }: { source: Source; engine: Engine; onSlide: (media: string, at: number) => void }) {
  if (s.kind === "slides")
    return (
      <span className="flex items-center gap-1">
        <IconButton label="Slide before" disabled={s.at === 0} onClick={() => onSlide(s.media, s.at - 1)}><ChevronLeft className="h-4 w-4" /></IconButton>
        <span className="min-w-12 text-center text-[13px] tabular-nums text-ink">{s.at + 1} / {s.pages.length}</span>
        <IconButton label="Next slide" disabled={s.at === s.pages.length - 1} onClick={() => onSlide(s.media, s.at + 1)}><ChevronRight className="h-4 w-4" /></IconButton>
      </span>
    );
  if (s.kind === "video") {
    const v = engine.videoOf(s.media);
    const paused = !v || v.paused;
    return (
      <span className="flex items-center gap-1">
        <IconButton label={paused ? "Play" : "Pause"} disabled={!v} onClick={() => { engine.wake(); if (v) void (paused ? v.play().catch(() => {}) : v.pause()); }}>
          {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
        </IconButton>
        <IconButton label="Back to the start" disabled={!v} onClick={() => engine.rewind(s.media)}><RotateCcw className="h-4 w-4" /></IconButton>
      </span>
    );
  }
  return null;
}
