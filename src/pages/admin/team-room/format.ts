import type { Staff } from "@server/chat";

export const QUICK = ["👍", "❤️", "😂", "🎉", "👀", "✅", "🙏", "🔥"];
export const EMOJI = [
  "👍", "👎", "❤️", "😂", "🎉", "👀", "✅", "🙏", "🔥", "💯", "👏", "🙌", "😊", "😄", "😍", "🤔", "😮", "😢", "😡", "🤝",
  "💪", "🚀", "⭐", "📌", "📣", "📅", "📍", "🗳️", "🇮🇳", "🌾", "💧", "⚡", "🏥", "🏫", "📝", "❗", "❓", "⏳", "☕", "👋",
];
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_FILES = 10;

const TZ = "Asia/Kolkata";
export const initials = (n: string) => n.split(/\s+/).map((p) => p[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";
export const hue = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
export const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: TZ });
export const fullTime = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: TZ });
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
export function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (dayKey(d) === dayKey(today)) return "Today";
  if (dayKey(d) === dayKey(new Date(today.getTime() - 86400e3))) return "Yesterday";
  return d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", ...(d.getFullYear() === today.getFullYear() ? {} : { year: "numeric" }), timeZone: TZ });
}
export const sameDay = (a: string, b: string) => dayKey(new Date(a)) === dayKey(new Date(b));
export function fileSize(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

export const nameOf = (byId: Map<string, Staff>, id: string | null | undefined, fallback = "Former team member") => (id && byId.get(id)?.name) || fallback;

const TOKEN = /<@([0-9a-f-]{36})>/g;
/** '<@id>' → '@Name' for editing and previews. */
export const toEditable = (body: string, byId: Map<string, Staff>) => body.replace(TOKEN, (_, id: string) => `@${nameOf(byId, id, "someone")}`);
export const toPlain = (body: string, byId: Map<string, Staff>) => toEditable(body, byId).replace(/[*_~`]/g, "");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** '@Name' → '<@id>' for every team member typed in the text (longest names first). */
export function fromEditable(text: string, staff: Staff[]) {
  let out = text;
  [...staff].sort((a, b) => b.name.length - a.name.length).forEach((s) => {
    out = out.replace(new RegExp(`(^|[^\\w@])@${esc(s.name)}(?![\\w])`, "gi"), `$1<@${s.id}>`);
  });
  return out;
}
