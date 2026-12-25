import type { Room } from "livekit-client";
import type { LiveStatus } from "@server/live";

/*
 * Going live from the page. The browser sends one picture and sound to LiveKit, and LiveKit passes it on to
 * YouTube, Facebook and others, because they do not take video straight from a web page.
 */

export interface Target { name: string; server: string; key: string }
export interface Sending { id: string; status(): Promise<LiveStatus>; stop(): Promise<void> }

export class LiveError extends Error {}
const words: Record<string, string> = {
  not_configured: "Going live from this page needs the LiveKit keys in the website settings. OBS works without them.",
  quota: "LiveKit's free minutes for this month are used up. Go live through OBS, or move to a paid LiveKit plan.",
  busy: "Two lives are already running. Stop one of them first.",
  targets: "Check the server address and the stream key.",
  signed_out: "You are signed out. Sign in again in another tab, then try again.",
  forbidden: "Only the Founder can go live.",
};
async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/admin/live/${path}`, { method: body ? "POST" : "GET", cache: "no-store", credentials: "same-origin", headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const out = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new LiveError(words[out.error ?? ""] ?? "The live could not be started. Try again, or go live through OBS.");
  return out;
}

export async function goLive(output: () => MediaStream, targets: Target[], onLost: () => void): Promise<Sending> {
  const { Room, RoomEvent, Track } = await import("livekit-client");
  const { url, token, room: name } = await call<{ url: string; token: string; room: string }>("token");
  const room: Room = new Room();
  const stream = output();
  const leave = async () => {
    room.removeAllListeners();
    await room.disconnect().catch(() => {});
    stream.getTracks().forEach((t) => t.stop());
  };
  try {
    await room.connect(url, token, { autoSubscribe: false });
    const [picture, sound] = [stream.getVideoTracks()[0], stream.getAudioTracks()[0]];
    await room.localParticipant.publishTrack(picture, {
      source: Track.Source.Camera, videoCodec: "h264", simulcast: false, degradationPreference: "maintain-resolution", videoEncoding: { maxBitrate: 3_500_000, maxFramerate: 30 },
    });
    await room.localParticipant.publishTrack(sound, { source: Track.Source.Microphone, dtx: false, red: true, audioPreset: { maxBitrate: 128_000 } });
    const { id } = await call<{ id: string }>("start", { room: name, targets });
    room.on(RoomEvent.Disconnected, () => {
      void leave();
      onLost();
    });
    return {
      id,
      status: () => call<LiveStatus>(`status?id=${encodeURIComponent(id)}`),
      stop: async () => {
        // Leaving the room also ends the live, so it stops even when the request fails.
        await call("stop", { id }).catch(() => {});
        await leave();
      },
    };
  } catch (e) {
    console.error("go live", e);
    await leave();
    throw e instanceof LiveError ? e : new LiveError("Could not connect to LiveKit. Check the internet connection and try again.");
  }
}
