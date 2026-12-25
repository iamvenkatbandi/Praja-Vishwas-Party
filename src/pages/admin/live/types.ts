/* What Live Manager keeps: scenes, the things in them, and the sound settings. Positions are on a 1920 x 1080 picture. */

export const W = 1920;
export const H = 1080;
export interface Box { x: number; y: number; w: number; h: number }
export type Fit = "contain" | "cover";
export const palette = { teal: "#073c3f", gold: "#e8a824", white: "#ffffff", black: "#000000" } as const;
export type Color = keyof typeof palette;

interface Base { id: string; name: string; box: Box; hidden?: boolean }
/** `media` names the camera, shared screen or file. Sources with the same `media` show the same thing. */
interface Media extends Base { media: string; fit: Fit }
export type Source =
  | (Media & { kind: "camera"; deviceId: string; mirror?: boolean })
  | (Media & { kind: "screen" })
  | (Media & { kind: "image"; url?: string })
  | (Media & { kind: "slides"; pages: string[]; at: number })
  | (Media & { kind: "video"; loop?: boolean })
  | (Base & { kind: "text"; text: string; size: number; align: "left" | "center" | "right"; color: Color; back: Color | "none" })
  | (Base & { kind: "strip"; title: string; sub: string })
  | (Base & { kind: "color"; color: Color });
export type Kind = Source["kind"];
export type SourceOf<K extends Kind> = Extract<Source, { kind: K }>;

/** The first source is at the back. */
export interface Scene { id: string; name: string; sources: Source[] }
export interface Mic { id: string; name: string; deviceId: string }
export interface Level { gain: number; muted?: boolean; /** Also play it on this computer while it is live. */ hear?: boolean }
export interface Show { scenes: Scene[]; mics: Mic[]; levels: Record<string, Level> }

export const newId = () => crypto.randomUUID();
export const full = (): Box => ({ x: 0, y: 0, w: W, h: H });
export const hasSound = (s: Source): s is SourceOf<"screen" | "video"> => s.kind === "screen" || s.kind === "video";
export const levelOf = (show: Show, id: string): Level => show.levels[id] ?? { gain: 1 };

/** The files a scene list needs, by their key in the browser's storage. */
export const filesOf = (scenes: Scene[]) =>
  new Set(scenes.flatMap((s) => s.sources).flatMap((s) => (s.kind === "slides" ? s.pages : s.kind === "video" || (s.kind === "image" && !s.url) ? [s.media] : [])));

/** What somebody sees the first time: a waiting picture, and a camera with a name strip. */
export function firstShow(): Show {
  return {
    scenes: [
      {
        id: newId(),
        name: "Starting soon",
        sources: [
          { id: newId(), kind: "color", name: "Background", color: "teal", box: full() },
          { id: newId(), kind: "image", name: "Party mark", media: "brand-mark", url: "/brand/mark.png", fit: "contain", box: { x: 760, y: 190, w: 400, h: 400 } },
          { id: newId(), kind: "text", name: "Words", text: "త్వరలో ప్రత్యక్ష ప్రసారం\nLive starts soon", size: 84, align: "center", color: "white", back: "none", box: { x: 210, y: 640, w: 1500, h: 280 } },
        ],
      },
      {
        id: newId(),
        name: "Camera",
        sources: [
          { id: newId(), kind: "camera", name: "Camera", media: "camera:", deviceId: "", fit: "cover", box: full() },
          { id: newId(), kind: "strip", name: "Name strip", title: "Name", sub: "Post", hidden: true, box: { x: 90, y: 830, w: 900, h: 160 } },
        ],
      },
    ],
    mics: [],
    levels: {},
  };
}
